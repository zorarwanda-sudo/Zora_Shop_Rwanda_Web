import { Router, Request, Response } from 'express';
import { query, isDatabaseConfigured } from '../db/postgres';
import { getSessionUser } from '../utils/sessions';
import { pgLogActivity } from '../db/postgres-db';
import { sendPromotionEmail, encodePublicProductId } from '../utils/mailer';

const router = Router();

let promotionsTableReady: Promise<void> | null = null;

function ensurePromotionsTables() {
  if (!promotionsTableReady) {
    promotionsTableReady = (async () => {
      await query(`
        CREATE TABLE IF NOT EXISTS promotions (
          id SERIAL PRIMARY KEY,
          title VARCHAR(200) NOT NULL,
          message TEXT NOT NULL,
          badge_text VARCHAR(80) NOT NULL DEFAULT 'EXCLUSIVE PROMOTION',
          coupon_id INTEGER REFERENCES coupons(id) ON DELETE SET NULL,
          coupon_code VARCHAR(80) NOT NULL,
          product_ids INTEGER[] NOT NULL DEFAULT '{}',
          image_product_ids INTEGER[] NOT NULL DEFAULT '{}',
          apply_all_products BOOLEAN NOT NULL DEFAULT FALSE,
          restrict_to_recipients BOOLEAN NOT NULL DEFAULT TRUE,
          target_mode VARCHAR(20) NOT NULL DEFAULT 'selected',
          recipient_user_ids INTEGER[] NOT NULL DEFAULT '{}',
          recipient_count INTEGER NOT NULL DEFAULT 0,
          sent_count INTEGER NOT NULL DEFAULT 0,
          status VARCHAR(20) NOT NULL DEFAULT 'draft',
          created_by INTEGER REFERENCES users(id) ON DELETE SET NULL,
          created_by_name VARCHAR(160),
          created_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP,
          sent_at TIMESTAMPTZ
        )
      `);
      await query(`ALTER TABLE promotions ADD COLUMN IF NOT EXISTS image_product_ids INTEGER[] NOT NULL DEFAULT '{}'`);
      await query(`ALTER TABLE promotions ADD COLUMN IF NOT EXISTS apply_all_products BOOLEAN NOT NULL DEFAULT FALSE`);
      await query(`ALTER TABLE promotions ADD COLUMN IF NOT EXISTS restrict_to_recipients BOOLEAN NOT NULL DEFAULT TRUE`);
      await query(`ALTER TABLE coupons ADD COLUMN IF NOT EXISTS allowed_emails TEXT[]`);
      await query(`
        CREATE TABLE IF NOT EXISTS promotion_recipients (
          id SERIAL PRIMARY KEY,
          promotion_id INTEGER NOT NULL REFERENCES promotions(id) ON DELETE CASCADE,
          user_id INTEGER REFERENCES users(id) ON DELETE SET NULL,
          email VARCHAR(255) NOT NULL,
          full_name VARCHAR(160),
          email_sent BOOLEAN NOT NULL DEFAULT FALSE,
          sent_at TIMESTAMPTZ NOT NULL DEFAULT CURRENT_TIMESTAMP
        )
      `);
    })().catch(err => {
      promotionsTableReady = null;
      throw err;
    });
  }
  return promotionsTableReady;
}

async function requireAdmin(req: Request, res: Response) {
  const user = await getSessionUser(req);
  if (!user || !['admin', 'store_manager'].includes(user.role)) {
    res.status(user ? 403 : 401).json({
      status: 'error',
      message: 'Only admins and store managers can manage promotions.',
    });
    return null;
  }
  return user;
}

async function dispatchPromotion(
  promotionId: number,
  overrideRecipientIds?: number[]
): Promise<{ totalRecipients: number; sentCount: number; notifiedCount: number }> {
  const promoRes = await query(
    `SELECT pr.*,
            c.code AS live_coupon_code,
            c.discount_type,
            c.discount_value::float AS discount_value,
            0::float AS min_spend,
            c.expiry_date,
            c.product_id AS coupon_product_id,
            cp.name AS coupon_product_name
     FROM promotions pr
     LEFT JOIN coupons c ON c.id = pr.coupon_id
     LEFT JOIN products cp ON cp.id = c.product_id
     WHERE pr.id = $1`,
    [promotionId]
  );

  const promo = promoRes.rows[0];
  if (!promo) {
    throw new Error('Promotion not found.');
  }

  const couponCode = String(promo.live_coupon_code || promo.coupon_code || '').trim().toUpperCase();
  if (!couponCode) {
    throw new Error('This promotion is missing a connected coupon.');
  }

  const applyAllProducts = Boolean(promo.apply_all_products);
  // Gather featured products only when NOT set to "All Products"
  const productIdSet = new Set<number>();
  if (!applyAllProducts) {
    if (Array.isArray(promo.product_ids)) {
      for (const id of promo.product_ids) {
        const n = Number(id);
        if (Number.isSafeInteger(n) && n > 0) productIdSet.add(n);
      }
    }
    if (promo.coupon_product_id) {
      productIdSet.add(Number(promo.coupon_product_id));
    }
  }
  const productIds = Array.from(productIdSet);
  const imageProductIds: number[] = !applyAllProducts && Array.isArray(promo.image_product_ids)
    ? promo.image_product_ids.map(Number).filter((n: number) => Number.isSafeInteger(n) && n > 0).slice(0, 2)
    : [];

  let featuredProducts: any[] = [];
  if (productIds.length > 0) {
    const prodRes = await query(
      `SELECT p.id, p.name, p.short_description, p.description, p.price::float AS price,
              p.discount_price::float AS discount_price, p.discount_expiry, p.image, p.stock,
              c.name AS cat_name
       FROM products p
       LEFT JOIN categories c ON c.id = p.category_id
       WHERE p.id = ANY($1::int[])`,
      [productIds]
    );
    featuredProducts = prodRes.rows;
  }

  // Determine recipients
  const useIds = Array.isArray(overrideRecipientIds) && overrideRecipientIds.length > 0
    ? overrideRecipientIds.map(Number).filter(n => Number.isSafeInteger(n) && n > 0)
    : Array.isArray(promo.recipient_user_ids)
      ? promo.recipient_user_ids.map(Number).filter((n: number) => Number.isSafeInteger(n) && n > 0)
      : [];

  let recipientsRes;
  if (promo.target_mode === 'all' && (!overrideRecipientIds || overrideRecipientIds.length === 0)) {
    recipientsRes = await query(
      `SELECT id, email, TRIM(COALESCE(first_name, '') || ' ' || COALESCE(last_name, '')) AS full_name
       FROM users
       WHERE role = 'user' AND email IS NOT NULL AND TRIM(email) <> ''
       ORDER BY id ASC`
    );
  } else if (useIds.length > 0) {
    recipientsRes = await query(
      `SELECT id, email, TRIM(COALESCE(first_name, '') || ' ' || COALESCE(last_name, '')) AS full_name
       FROM users
       WHERE id = ANY($1::int[]) AND email IS NOT NULL AND TRIM(email) <> ''
       ORDER BY id ASC`,
      [useIds]
    );
  } else {
    throw new Error('Select at least one customer to send this promotion.');
  }

  const recipients = recipientsRes.rows
    .map((r: any) => ({
      id: Number(r.id),
      email: String(r.email || '').trim().toLowerCase(),
      full_name: String(r.full_name || '').trim() || 'Valued Customer',
    }))
    .filter((r: { email: string }) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(r.email));

  if (recipients.length === 0) {
    throw new Error('No valid customer email addresses found for the selected recipients.');
  }

  const isRestrictedToSelected = (promo.target_mode === 'selected') || (Array.isArray(overrideRecipientIds) && overrideRecipientIds.length > 0);
  const allowedEmailsList = recipients.map((r: { email: string }) => r.email.trim().toLowerCase());

  // Lock the connected coupon to ONLY the selected email addresses when sent to selected customers.
  // Clear restriction if sent to ALL customers.
  if (promo.coupon_id) {
    await query(
      `UPDATE coupons SET allowed_emails = $1 WHERE id = $2`,
      [isRestrictedToSelected ? allowedEmailsList : null, promo.coupon_id]
    );
  }

  // Clear previous delivery rows for clean resend tracking
  await query('DELETE FROM promotion_recipients WHERE promotion_id = $1', [promotionId]);

  const encodedProductId = !applyAllProducts && promo.coupon_product_id ? encodePublicProductId(promo.coupon_product_id) : '';
  const notificationLink = encodedProductId
    ? `/product/${encodedProductId}?coupon=${encodeURIComponent(couponCode)}`
    : `/shop?coupon=${encodeURIComponent(couponCode)}`;
  const isPct = String(promo.discount_type || '').toLowerCase() === 'percentage';
  const discountSummary = isPct
    ? `${Number(promo.discount_value || 0)}% OFF`
    : `${Math.round(Number(promo.discount_value || 0)).toLocaleString('en-US')} RWF OFF`;
  const notifMessage = `${promo.title} — Use coupon ${couponCode} (${discountSummary})${applyAllProducts ? ' on all products' : ''}!`;

  let sentCount = 0;
  let notifiedCount = 0;
  const BATCH_SIZE = 3;

  for (let i = 0; i < recipients.length; i += BATCH_SIZE) {
    const batch = recipients.slice(i, i + BATCH_SIZE);
    const results = await Promise.all(
      batch.map(async rec => {
        const emailOk = await sendPromotionEmail({
          to: rec.email,
          recipientName: rec.full_name,
          title: promo.title,
          message: promo.message,
          badge_text: promo.badge_text,
          apply_all_products: applyAllProducts,
          image_product_ids: imageProductIds,
          locked_to_email: isRestrictedToSelected ? rec.email : null,
          coupon: {
            id: promo.coupon_id,
            code: couponCode,
            discount_type: promo.discount_type || 'percentage',
            discount_value: Number(promo.discount_value || 0),
            min_spend: promo.min_spend ? Number(promo.min_spend) : 0,
            expiry_date: promo.expiry_date || null,
            product_id: applyAllProducts ? null : (promo.coupon_product_id || null),
            product_name: applyAllProducts ? null : (promo.coupon_product_name || null),
          },
          products: featuredProducts,
        });

        await query(
          `INSERT INTO promotion_recipients (promotion_id, user_id, email, full_name, email_sent, sent_at)
           VALUES ($1, $2, $3, $4, $5, NOW())`,
          [promotionId, rec.id, rec.email, rec.full_name, emailOk]
        );

        let notifOk = false;
        try {
          await query(
            `INSERT INTO user_notifications (user_id, message, link, is_read, expires_at)
             VALUES ($1, $2, $3, FALSE, $4)`,
            [
              rec.id,
              notifMessage.slice(0, 250),
              notificationLink,
              promo.expiry_date || null,
            ]
          );
          notifOk = true;
        } catch (notifErr) {
          console.error('Promotion notification insert failed:', notifErr);
        }

        return { emailOk, notifOk };
      })
    );
    sentCount += results.filter(r => r.emailOk).length;
    notifiedCount += results.filter(r => r.notifOk).length;
  }

  await query(
    `UPDATE promotions
     SET status = 'sent',
         target_mode = CASE WHEN $2::int[] IS NOT NULL AND array_length($2::int[], 1) > 0 THEN 'selected' ELSE target_mode END,
         recipient_user_ids = CASE WHEN $2::int[] IS NOT NULL AND array_length($2::int[], 1) > 0 THEN $2::int[] ELSE recipient_user_ids END,
         recipient_count = $3,
         sent_count = $4,
         sent_at = NOW()
     WHERE id = $1`,
    [
      promotionId,
      Array.isArray(overrideRecipientIds) && overrideRecipientIds.length > 0 ? useIds : null,
      recipients.length,
      sentCount,
    ]
  );

  return { totalRecipients: recipients.length, sentCount, notifiedCount };
}

// GET /api/promotions
router.get('/', async (req: Request, res: Response) => {
  try {
    const user = await requireAdmin(req, res);
    if (!user) return;
    if (!isDatabaseConfigured()) {
      return res.json({ status: 'success', promotions: [] });
    }
    await ensurePromotionsTables();

    const result = await query(`
      SELECT pr.*,
             c.code AS live_coupon_code,
             c.discount_type,
             c.discount_value::float AS discount_value,
             0::float AS min_spend,
             c.expiry_date,
             c.is_active AS coupon_is_active,
             c.product_id AS coupon_product_id,
             cp.name AS coupon_product_name
      FROM promotions pr
      LEFT JOIN coupons c ON c.id = pr.coupon_id
      LEFT JOIN products cp ON cp.id = c.product_id
      ORDER BY pr.created_at DESC, pr.id DESC
    `);

    return res.json({ status: 'success', promotions: result.rows });
  } catch (err: any) {
    console.error('Promotions list failed:', err);
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/promotions/:id
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const user = await requireAdmin(req, res);
    if (!user) return;
    await ensurePromotionsTables();

    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid promotion ID.' });
    }

    const promoRes = await query(
      `SELECT pr.*,
              c.code AS live_coupon_code,
              c.discount_type,
              c.discount_value::float AS discount_value,
              0::float AS min_spend,
              c.expiry_date,
              c.is_active AS coupon_is_active,
              c.product_id AS coupon_product_id,
              cp.name AS coupon_product_name
       FROM promotions pr
       LEFT JOIN coupons c ON c.id = pr.coupon_id
       LEFT JOIN products cp ON cp.id = c.product_id
       WHERE pr.id = $1`,
      [id]
    );
    if (!promoRes.rows[0]) {
      return res.status(404).json({ status: 'error', message: 'Promotion not found.' });
    }

    const recipientsRes = await query(
      `SELECT id, user_id, email, full_name, email_sent, sent_at
       FROM promotion_recipients
       WHERE promotion_id = $1
       ORDER BY id ASC`,
      [id]
    );

    return res.json({
      status: 'success',
      promotion: promoRes.rows[0],
      recipients: recipientsRes.rows,
    });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/promotions
router.post('/', async (req: Request, res: Response) => {
  try {
    const user = await requireAdmin(req, res);
    if (!user) return;
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Database is not configured.' });
    }
    await ensurePromotionsTables();

    const title = String(req.body?.title || '').trim();
    const message = String(req.body?.message || '').trim();
    const badgeText = String(req.body?.badge_text || 'EXCLUSIVE PROMOTION').trim().slice(0, 80);
    const couponId = Number(req.body?.coupon_id);
    const targetMode = req.body?.target_mode === 'all' ? 'all' : 'selected';
    const recipientUserIds: number[] = Array.isArray(req.body?.recipient_user_ids)
      ? Array.from(new Set<number>(req.body.recipient_user_ids.map(Number).filter((n: number) => Number.isSafeInteger(n) && n > 0)))
      : [];
    const applyAllProducts = Boolean(req.body?.apply_all_products);
    const productIds: number[] = applyAllProducts
      ? []
      : Array.isArray(req.body?.product_ids)
        ? Array.from(new Set<number>(req.body.product_ids.map(Number).filter((n: number) => Number.isSafeInteger(n) && n > 0)))
        : [];
    const imageProductIds: number[] = applyAllProducts
      ? []
      : Array.isArray(req.body?.image_product_ids)
        ? Array.from(new Set<number>(req.body.image_product_ids.map(Number).filter((n: number) => Number.isSafeInteger(n) && n > 0 && productIds.includes(n)))).slice(0, 2)
        : productIds.slice(0, 2);
    const restrictToRecipients = targetMode === 'selected';
    const sendNow = Boolean(req.body?.send_now);

    if (!title || title.length < 2) {
      return res.status(400).json({ status: 'error', message: 'Promotion title is required.' });
    }
    if (!message || message.length < 5) {
      return res.status(400).json({ status: 'error', message: 'Promotion message is required.' });
    }
    if (!Number.isSafeInteger(couponId) || couponId <= 0) {
      return res.status(400).json({ status: 'error', message: 'Please connect this promotion to a coupon.' });
    }
    if (targetMode === 'selected' && recipientUserIds.length === 0) {
      return res.status(400).json({ status: 'error', message: 'Select at least one customer for this promotion.' });
    }

    const couponRes = await query('SELECT * FROM coupons WHERE id = $1', [couponId]);
    const coupon = couponRes.rows[0];
    if (!coupon) {
      return res.status(404).json({ status: 'error', message: 'Selected coupon was not found.' });
    }

    // Automatically link coupon's product only when NOT in "All Products" mode
    if (!applyAllProducts && coupon.product_id && !productIds.includes(Number(coupon.product_id))) {
      productIds.unshift(Number(coupon.product_id));
    }

    const createdByName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Admin';
    const insertRes = await query(
      `INSERT INTO promotions (
         title, message, badge_text, coupon_id, coupon_code, product_ids, image_product_ids,
         apply_all_products, restrict_to_recipients,
         target_mode, recipient_user_ids, recipient_count, status, created_by, created_by_name
       )
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, 'draft', $13, $14)
       RETURNING *`,
      [
        title,
        message,
        badgeText || 'EXCLUSIVE PROMOTION',
        coupon.id,
        String(coupon.code).toUpperCase(),
        productIds,
        imageProductIds,
        applyAllProducts,
        restrictToRecipients,
        targetMode,
        recipientUserIds,
        targetMode === 'selected' ? recipientUserIds.length : 0,
        user.id,
        createdByName,
      ]
    );

    const created = insertRes.rows[0];
    let sendSummary: { totalRecipients: number; sentCount: number; notifiedCount: number } | null = null;

    if (sendNow) {
      sendSummary = await dispatchPromotion(created.id);
    }

    await pgLogActivity({
      actor_id: user.id,
      actor_name: createdByName,
      actor_role: user.role,
      action_type: sendNow ? 'send_promotion' : 'create_promotion',
      entity_type: 'promotion',
      entity_id: created.id,
      entity_ref: String(coupon.code).toUpperCase(),
      description: sendNow && sendSummary
        ? `Sent promotion "${title}" (coupon ${coupon.code}) to ${sendSummary.sentCount}/${sendSummary.totalRecipients} customer(s)`
        : `Created draft promotion "${title}" connected to coupon ${coupon.code}`,
      ip_address: req.ip,
    });

    const refreshed = await query(
      `SELECT pr.*, c.discount_type, c.discount_value::float AS discount_value, 0::float AS min_spend, c.expiry_date, c.is_active AS coupon_is_active
       FROM promotions pr LEFT JOIN coupons c ON c.id = pr.coupon_id WHERE pr.id = $1`,
      [created.id]
    );

    return res.status(201).json({
      status: 'success',
      promotion: refreshed.rows[0],
      delivery: sendSummary,
      message: sendNow && sendSummary
        ? `Promotion sent! ${sendSummary.sentCount}/${sendSummary.totalRecipients} email(s) delivered and ${sendSummary.notifiedCount} in-app notification(s) created.`
        : 'Promotion saved as draft.',
    });
  } catch (err: any) {
    console.error('Create promotion failed:', err);
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/promotions/:id/send
router.post('/:id/send', async (req: Request, res: Response) => {
  try {
    const user = await requireAdmin(req, res);
    if (!user) return;
    await ensurePromotionsTables();

    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid promotion ID.' });
    }

    const overrideIds = Array.isArray(req.body?.recipient_user_ids)
      ? req.body.recipient_user_ids.map(Number).filter((n: number) => Number.isSafeInteger(n) && n > 0)
      : undefined;

    const summary = await dispatchPromotion(id, overrideIds);

    await pgLogActivity({
      actor_id: user.id,
      actor_name: `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Admin',
      actor_role: user.role,
      action_type: 'send_promotion',
      entity_type: 'promotion',
      entity_id: id,
      description: `Sent promotion #${id} to ${summary.sentCount}/${summary.totalRecipients} customer(s)`,
      ip_address: req.ip,
    });

    return res.json({
      status: 'success',
      delivery: summary,
      message: `Promotion sent! ${summary.sentCount}/${summary.totalRecipients} email(s) delivered and ${summary.notifiedCount} in-app notification(s) created.`,
    });
  } catch (err: any) {
    console.error('Send promotion failed:', err);
    return res.status(400).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/promotions/:id
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const user = await requireAdmin(req, res);
    if (!user) return;
    await ensurePromotionsTables();

    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid promotion ID.' });
    }

    const deleted = await query('DELETE FROM promotions WHERE id = $1 RETURNING id, title, coupon_code', [id]);
    if (!deleted.rows[0]) {
      return res.status(404).json({ status: 'error', message: 'Promotion not found.' });
    }

    await pgLogActivity({
      actor_id: user.id,
      actor_name: `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'Admin',
      actor_role: user.role,
      action_type: 'delete_promotion',
      entity_type: 'promotion',
      entity_id: id,
      entity_ref: deleted.rows[0].coupon_code,
      description: `Deleted promotion "${deleted.rows[0].title}"`,
      ip_address: req.ip,
    });

    return res.json({ status: 'success', message: 'Promotion deleted.' });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

export default router;
