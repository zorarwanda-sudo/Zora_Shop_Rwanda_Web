import { Router, Request, Response } from 'express';
import { isDatabaseConfigured, query } from '../db/postgres';
import { getStoreSettings, validateCoupon } from '../db/db';
import { verifyPassword, hashPassword } from '../utils/auth';
import { createUserSession, getSessionUser } from '../utils/sessions';
import { pgLogActivity } from '../db/postgres-db';
import { sendOrderConfirmationEmail } from '../utils/mailer';

const router = Router();

function getBaseUploadUrl(req: Request): string {
  const configured = process.env.PUBLIC_API_URL || process.env.BACKEND_URL;
  if (configured) return `${configured.replace(/\/+$/, '')}/uploads/`;
  const proto = (req.headers['x-forwarded-proto'] as string) || req.protocol || 'http';
  const host = req.get('host') || `localhost:${process.env.PORT || 5000}`;
  return `${proto}://${host}/uploads/`;
}

function parseListField(raw: any): string[] {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map(v => String(v).trim()).filter(Boolean);
  const str = String(raw).trim();
  if (!str) return [];
  try {
    const decoded = JSON.parse(str);
    if (Array.isArray(decoded)) {
      return decoded
        .map(item => (item && typeof item === 'object' ? String(item.value ?? '').trim() : String(item).trim()))
        .filter(Boolean);
    }
  } catch {
    // fall through to comma split
  }
  return str.split(',').map(s => s.trim()).filter(Boolean);
}

function isDiscountActive(p: any): boolean {
  const dp = Number(p.discount_price || 0);
  if (!dp || dp <= 0) return false;
  if (!p.discount_expiry) return true;
  const exp = new Date(p.discount_expiry).getTime();
  return Number.isNaN(exp) || exp > Date.now();
}

function formatAppProduct(p: any, baseUploadUrl: string) {
  const img = p.image || 'default_product.jpg';
  const imgUrl = /^https?:\/\//i.test(img) ? img : `${baseUploadUrl}${String(img).replace(/^\/?uploads\//i, '').replace(/^\/+/, '')}`;
  return {
    id: Number(p.id),
    code: String(p.id),
    name: p.name,
    brand: p.brand || '',
    sku: p.sku || '',
    category_id: Number(p.category_id || 0),
    category_name: p.cat_name || 'General',
    price: Number(p.price || 0),
    discount_price: isDiscountActive(p) ? Number(p.discount_price) : null,
    discount_expiry: p.discount_expiry || null,
    image: img,
    image_url: imgUrl,
    stock: Number(p.stock || 0),
    rating: Number(p.rating ?? 5.0),
    description: p.description || '',
    short_description: p.short_description || '',
    is_featured: Boolean(p.is_featured),
    is_new: Boolean(p.is_new),
    sizes: parseListField(p.sizes),
    colors: parseListField(p.colors),
  };
}

const AVAILABLE_STOCK_SQL = `(
  COALESCE(p.stock, 0) > 0
  OR EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id = p.id AND COALESCE(pi.stock, 0) > 0)
  OR EXISTS (SELECT 1 FROM product_inventory inv WHERE inv.product_id = p.id AND COALESCE(inv.stock, 0) > 0)
)`;

async function handleBootstrap(req: Request, res: Response) {
  const baseUploadUrl = getBaseUploadUrl(req);
  const [catRes, trendRes, newRes, allRes, dbSettings] = await Promise.all([
    query(`
      SELECT c.id, c.parent_id, c.name, c.name_en, c.name_rw, c.icon, c.image,
             COUNT(p.id)::int AS product_count
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id AND p.status = 'active'
      GROUP BY c.id
      ORDER BY product_count DESC, c.name ASC
      LIMIT 12
    `),
    query(`
      SELECT p.*, c.name AS cat_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE ${AVAILABLE_STOCK_SQL} AND p.status = 'active'
      ORDER BY p.is_featured DESC, p.rating DESC, p.id DESC
      LIMIT 8
    `),
    query(`
      SELECT p.*, c.name AS cat_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE ${AVAILABLE_STOCK_SQL} AND p.status = 'active'
      ORDER BY p.created_at DESC, p.id DESC
      LIMIT 8
    `),
    query(`
      SELECT p.*, c.name AS cat_name
      FROM products p
      LEFT JOIN categories c ON p.category_id = c.id
      WHERE ${AVAILABLE_STOCK_SQL} AND p.status = 'active'
      ORDER BY p.id ASC
      LIMIT 16
    `),
    getStoreSettings(),
  ]);

  const s: Record<string, any> = dbSettings || {};
  const phone = s.support_phone || '+250 791 746 046';
  return res.json({
    status: 'success',
    settings: {
      store_name: s.store_name || 'Zora Online Shopping',
      country: 'Rwanda',
      city: 'Kigali',
      currency: s.currency || 'RWF',
      phone,
      whatsapp: phone,
      email: s.support_email || s.contact_email || 'support@zorashop.rw',
      address: s.store_address || 'Kigali, Rwanda',
      order_status: s.store_order_status || 'enable',
      order_message: s.store_order_message || '',
      banners: [
        {
          id: 1,
          title: 'Exclusive Rwandan Fashion & Tech',
          subtitle: 'Swift doorstep delivery across Kigali & provinces',
          button_text: 'Shop Now',
          tag: 'Trending',
        },
        {
          id: 2,
          title: 'Special Deals & New Arrivals',
          subtitle: 'Save up to 40% on select accessories & gadgets',
          button_text: 'Browse Deals',
          tag: 'Sale',
        },
      ],
    },
    categories: catRes.rows.map((c: any) => ({
      id: Number(c.id),
      parent_id: c.parent_id ?? null,
      name: c.name,
      name_en: c.name_en || c.name,
      name_rw: c.name_rw || c.name,
      icon: c.icon || 'bag-handle-outline',
      image: c.image ? (/^https?:\/\//i.test(c.image) ? c.image : `${baseUploadUrl}${c.image}`) : null,
      product_count: Number(c.product_count || 0),
    })),
    trending: trendRes.rows.map(p => formatAppProduct(p, baseUploadUrl)),
    new_arrivals: newRes.rows.map(p => formatAppProduct(p, baseUploadUrl)),
    products: allRes.rows.map(p => formatAppProduct(p, baseUploadUrl)),
  });
}

async function handleCategories(req: Request, res: Response) {
  const baseUploadUrl = getBaseUploadUrl(req);
  const catRes = await query(`
    SELECT c.id, c.parent_id, c.name, c.name_en, c.name_rw, c.icon, c.image,
           COUNT(p.id)::int AS product_count
    FROM categories c
    LEFT JOIN products p ON c.id = p.category_id AND p.status = 'active'
    GROUP BY c.id
    ORDER BY product_count DESC, c.name ASC
  `);
  return res.json({
    status: 'success',
    categories: catRes.rows.map((c: any) => ({
      id: Number(c.id),
      parent_id: c.parent_id ?? null,
      name: c.name,
      name_en: c.name_en || c.name,
      name_rw: c.name_rw || c.name,
      icon: c.icon || 'bag-handle-outline',
      image: c.image ? (/^https?:\/\//i.test(c.image) ? c.image : `${baseUploadUrl}${c.image}`) : null,
      product_count: Number(c.product_count || 0),
    })),
  });
}

async function handleProducts(req: Request, res: Response) {
  const baseUploadUrl = getBaseUploadUrl(req);
  const catId = Number(req.query.category_id || req.query.categoryId || 0);
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const sort = typeof req.query.sort === 'string' ? req.query.sort : 'newest';
  const dealsOnly = req.query.deals === '1' || req.query.deals === 'true';
  const offset = Math.max(0, Number(req.query.offset) || 0);
  const limit = Math.min(50, Math.max(1, Number(req.query.limit) || 20));

  const conditions: string[] = [AVAILABLE_STOCK_SQL, `p.status = 'active'`];
  const params: any[] = [];
  let idx = 1;

  if (catId > 0) {
    conditions.push(`(p.category_id = $${idx} OR EXISTS (SELECT 1 FROM categories sc WHERE sc.id = p.category_id AND sc.parent_id = $${idx}))`);
    params.push(catId);
    idx++;
  }
  if (dealsOnly) {
    conditions.push(`p.discount_price IS NOT NULL AND p.discount_price > 0 AND (p.discount_expiry IS NULL OR p.discount_expiry > CURRENT_TIMESTAMP)`);
  }
  if (search) {
    conditions.push(`(p.name ILIKE $${idx} OR p.description ILIKE $${idx} OR p.tags ILIKE $${idx} OR p.brand ILIKE $${idx})`);
    params.push(`%${search}%`);
    idx++;
  }

  const whereSql = conditions.join(' AND ');
  let orderSql = 'p.created_at DESC, p.id DESC';
  if (sort === 'price_low' || sort === 'price_asc') orderSql = 'COALESCE(NULLIF(p.discount_price, 0), p.price) ASC';
  else if (sort === 'price_high' || sort === 'price_desc') orderSql = 'COALESCE(NULLIF(p.discount_price, 0), p.price) DESC';
  else if (sort === 'popular') orderSql = 'p.rating DESC, p.id DESC';

  const countRes = await query(`SELECT COUNT(*)::int AS total FROM products p WHERE ${whereSql}`, params);
  const total = Number(countRes.rows[0]?.total || 0);

  params.push(limit, offset);
  const prodRes = await query(
    `SELECT p.*, c.name AS cat_name
     FROM products p
     LEFT JOIN categories c ON p.category_id = c.id
     WHERE ${whereSql}
     ORDER BY ${orderSql}
     LIMIT $${idx} OFFSET $${idx + 1}`,
    params
  );

  return res.json({
    status: 'success',
    total,
    offset,
    limit,
    products: prodRes.rows.map(p => formatAppProduct(p, baseUploadUrl)),
  });
}

async function handleProductDetail(req: Request, res: Response, rawId: string) {
  const baseUploadUrl = getBaseUploadUrl(req);
  const id = Number(rawId);
  if (!Number.isSafeInteger(id) || id <= 0) {
    return res.status(404).json({ status: 'error', message: 'Product not found' });
  }
  const prodRes = await query(
    `SELECT p.*, c.name AS cat_name
     FROM products p
     LEFT JOIN categories c ON p.category_id = c.id
     WHERE p.id = $1
     LIMIT 1`,
    [id]
  );
  if (prodRes.rows.length === 0) {
    return res.status(404).json({ status: 'error', message: 'Product not found' });
  }
  const p = prodRes.rows[0];
  const product: any = formatAppProduct(p, baseUploadUrl);

  const varRes = await query(
    `SELECT id, variant_name, color_name, sizes, price, stock, image_path, is_gallery
     FROM product_images
     WHERE product_id = $1
     ORDER BY id ASC`,
    [id]
  );
  const variations: any[] = [];
  const gallery: string[] = [product.image_url];
  for (const v of varRes.rows) {
    const vImg = v.image_path || '';
    const vImgUrl = vImg ? (/^https?:\/\//i.test(vImg) ? vImg : `${baseUploadUrl}${vImg}`) : product.image_url;
    if (vImg) gallery.push(vImgUrl);
    const isGal = Boolean(v.is_gallery) || String(v.color_name || '').trim().toLowerCase() === 'gallery';
    if (!isGal) {
      variations.push({
        id: Number(v.id),
        variant_name: v.variant_name || '',
        color_name: v.color_name || '',
        sizes: parseListField(v.sizes),
        price: v.price && Number(v.price) > 0 ? Number(v.price) : product.price,
        stock: v.stock !== null && v.stock !== undefined ? Number(v.stock) : product.stock,
        image: vImg,
        image_url: vImgUrl,
      });
    }
  }
  product.variations = variations;
  product.gallery = Array.from(new Set(gallery));

  const relRes = await query(
    `SELECT p.*, c.name AS cat_name
     FROM products p
     LEFT JOIN categories c ON p.category_id = c.id
     WHERE p.id != $1 AND p.category_id = $2 AND ${AVAILABLE_STOCK_SQL} AND p.status = 'active'
     LIMIT 6`,
    [id, Number(p.category_id || 0)]
  );

  return res.json({
    status: 'success',
    product,
    related: relRes.rows.map(rp => formatAppProduct(rp, baseUploadUrl)),
  });
}

async function handleStreets(req: Request, res: Response) {
  const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
  const params: any[] = [];
  let where = '';
  if (search) {
    where = `WHERE code ILIKE $1 OR name ILIKE $1 OR sector ILIKE $1 OR district ILIKE $1`;
    params.push(`%${search}%`);
  }
  const result = await query(
    `SELECT id, code, name, district, sector, area, fee
     FROM kigali_streets
     ${where}
     ORDER BY code ASC
     LIMIT 50`,
    params
  );
  return res.json({
    status: 'success',
    streets: result.rows.map((s: any) => ({
      id: Number(s.id),
      code: s.code,
      name: s.name,
      district: s.district,
      sector: s.sector,
      area: s.area || '',
      fee: Number(s.fee || 0),
    })),
  });
}

async function handleValidateCoupon(req: Request, res: Response) {
  const code = String(req.body?.code || req.query.code || '').trim().toUpperCase();
  const subtotal = Number(req.body?.subtotal || req.query.subtotal || 0);
  if (!code) {
    return res.status(400).json({ status: 'error', message: 'Please enter coupon code' });
  }
  const result = await validateCoupon(code, subtotal, req.body?.product_subtotals || {});
  return res.json(result);
}

async function handleLogin(req: Request, res: Response) {
  const identifier = String(req.body?.email || req.body?.identifier || '').trim();
  const password = String(req.body?.password || '');
  if (!identifier || !password) {
    return res.status(400).json({ status: 'error', message: 'Please enter your email/phone and password' });
  }
  const uRes = await query(
    `SELECT id, first_name, last_name, email, phone, password, role, profile_picture, created_at
     FROM users
     WHERE LOWER(email) = LOWER($1) OR phone = $1
     LIMIT 1`,
    [identifier]
  );
  if (uRes.rows.length === 0 || !(await verifyPassword(password, uRes.rows[0].password))) {
    return res.status(401).json({ status: 'error', message: 'Invalid email or password' });
  }
  const user = uRes.rows[0];
  const token = await createUserSession(user.id);
  await pgLogActivity({
    actor_id: user.id,
    actor_name: `${user.first_name} ${user.last_name}`,
    actor_role: user.role,
    action_type: 'user_login',
    entity_type: 'user',
    entity_id: user.id,
    entity_ref: user.email,
    description: `${user.first_name} ${user.last_name} signed in via mobile app`,
    ip_address: req.ip,
  });
  return res.json({
    status: 'success',
    message: 'Logged in successfully',
    token,
    user: {
      id: Number(user.id),
      first_name: user.first_name,
      last_name: user.last_name,
      email: user.email,
      phone: user.phone || '',
      role: user.role || 'user',
      profile_picture: user.profile_picture || null,
    },
  });
}

async function handleRegister(req: Request, res: Response) {
  const firstName = String(req.body?.first_name || '').trim();
  const lastName = String(req.body?.last_name || '').trim();
  const email = String(req.body?.email || '').trim().toLowerCase();
  const phone = String(req.body?.phone || '').trim();
  const password = String(req.body?.password || '');

  if (!firstName || !email || !password) {
    return res.status(400).json({ status: 'error', message: 'First name, email and password are required' });
  }
  if (password.length < 6) {
    return res.status(400).json({ status: 'error', message: 'Password must be at least 6 characters' });
  }
  const existing = await query('SELECT id FROM users WHERE LOWER(email) = $1 LIMIT 1', [email]);
  if (existing.rows.length > 0) {
    return res.status(409).json({ status: 'error', message: 'This email is already registered. Please log in.' });
  }
  const hash = await hashPassword(password);
  const insertRes = await query(
    `INSERT INTO users (first_name, last_name, email, phone, password, role)
     VALUES ($1, $2, $3, $4, $5, 'user')
     RETURNING id, first_name, last_name, email, phone, role, profile_picture, created_at`,
    [firstName, lastName, email, phone || null, hash]
  );
  const user = insertRes.rows[0];
  const token = await createUserSession(user.id);
  return res.status(201).json({
    status: 'success',
    message: 'Account created successfully!',
    token,
    user: {
      id: Number(user.id),
      first_name: user.first_name,
      last_name: user.last_name,
      email: user.email,
      phone: user.phone || '',
      role: user.role,
    },
  });
}

async function handlePlaceOrder(req: Request, res: Response) {
  const items: any[] = Array.isArray(req.body?.items) ? req.body.items : [];
  if (items.length === 0) {
    return res.status(400).json({ status: 'error', message: 'Cart items are required' });
  }
  const sessionUser = await getSessionUser(req);
  const userId = sessionUser?.id ?? (req.body?.user_id ? Number(req.body.user_id) : null);
  const shippingName = String(req.body?.shipping_name || req.body?.customer_name || 'Guest Customer').trim();
  const shippingPhone = String(req.body?.shipping_phone || req.body?.customer_phone || '').trim();
  const shippingAddress = String(req.body?.shipping_address || 'Kigali').trim();
  const shippingCity = String(req.body?.shipping_city || 'Kigali').trim();
  const guestEmail = String(req.body?.guest_email || req.body?.customer_email || sessionUser?.email || '').trim() || null;
  const paymentMethod = String(req.body?.payment_method || 'MTN Mobile Money').trim();
  const orderNotes = String(req.body?.order_notes || 'Order placed via Zora Mobile App').trim();
  const computedTotal = items.reduce((sum, it) => sum + Number(it.price || 0) * Math.max(1, Number(it.quantity || 1)), 0);
  const deliveryFee = Math.max(0, Number(req.body?.delivery_fee ?? req.body?.shipping_fee ?? 0));
  const discountAmount = Math.max(0, Number(req.body?.discount_amount ?? 0));
  const couponCode = String(req.body?.coupon_code || '').trim() || null;
  const totalAmount = Number(req.body?.total_amount) > 0
    ? Number(req.body.total_amount)
    : Math.max(0, computedTotal - discountAmount) + deliveryFee;

  const orderNumber = `ORD-${Math.random().toString(36).slice(2, 10).toUpperCase()}`;
  await query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS subtotal NUMERIC(12,2)`);
  await query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS delivery_fee NUMERIC(12,2)`);
  await query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS discount_amount NUMERIC(12,2)`);
  await query(`ALTER TABLE orders ADD COLUMN IF NOT EXISTS coupon_code VARCHAR(80)`);
  const ordRes = await query(
    `INSERT INTO orders (user_id, order_number, guest_email, total_amount, subtotal, delivery_fee, discount_amount, coupon_code, shipping_name, shipping_phone, shipping_address, shipping_city, payment_method, status, order_notes)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'Pending', $14)
     RETURNING id, order_number, status, total_amount, created_at`,
    [userId, orderNumber, guestEmail, totalAmount, computedTotal, deliveryFee, discountAmount, couponCode, shippingName, shippingPhone, shippingAddress, shippingCity, paymentMethod, orderNotes]
  );
  const order = ordRes.rows[0];
  for (const item of items) {
    const pid = Number(item.id ?? item.product_id ?? 0);
    const qty = Math.max(1, Number(item.quantity || 1));
    const price = Number(item.price || 0);
    const size = String(item.selected_size || item.size || '');
    const color = String(item.selected_color || item.color || item.variant_name || '');
    if (pid > 0) {
      await query(
        `INSERT INTO order_items (order_id, product_id, quantity, price, size, color)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [order.id, pid, qty, price, size, color]
      );
    }
  }
  await pgLogActivity({
    actor_id: userId,
    actor_name: shippingName,
    actor_role: sessionUser?.role || 'guest',
    action_type: 'order_placed',
    entity_type: 'order',
    entity_id: order.id,
    entity_ref: order.order_number,
    description: `Order #${order.order_number} placed via mobile app (${totalAmount.toLocaleString()} RWF)`,
    ip_address: req.ip,
  });
  if (guestEmail) {
    void (async () => {
      try {
        const { pgGetOrderByNumber } = await import('../db/postgres-db');
        const fullOrder = await pgGetOrderByNumber(order.order_number);
        if (fullOrder) {
          await sendOrderConfirmationEmail({
            order_number: fullOrder.order_number,
            customer_name: fullOrder.customer_name,
            customer_email: fullOrder.customer_email || guestEmail,
            customer_phone: fullOrder.customer_phone || shippingPhone,
            status: fullOrder.status,
            total_amount: fullOrder.total_amount,
            subtotal: fullOrder.subtotal,
            delivery_fee: fullOrder.delivery_fee ?? fullOrder.shipping_fee,
            shipping_fee: fullOrder.shipping_fee,
            discount_amount: fullOrder.discount_amount,
            coupon_code: fullOrder.coupon_code,
            shipping_address: fullOrder.shipping_address,
            shipping_gate: fullOrder.shipping_gate,
            shipping_method: fullOrder.shipping_method,
            payment_method: fullOrder.payment_method,
            payment_status: fullOrder.payment_status,
            order_notes: fullOrder.order_notes,
            created_at: fullOrder.created_at,
            items: fullOrder.items,
          });
        } else {
          await sendOrderConfirmationEmail({
            order_number: order.order_number,
            customer_name: shippingName,
            customer_email: guestEmail,
            customer_phone: shippingPhone,
            status: order.status,
            total_amount: totalAmount,
            subtotal: computedTotal,
            delivery_fee: totalAmount > computedTotal ? totalAmount - computedTotal : 0,
            shipping_address: `${shippingCity}, ${shippingAddress}`,
            payment_method: paymentMethod,
            payment_status: 'Pending',
            order_notes: orderNotes,
            created_at: order.created_at,
            items: items.map(it => ({
              product_id: Number(it.id ?? it.product_id ?? 0),
              product_name: String(it.name || it.product_name || 'Product'),
              image: String(it.image || ''),
              size: String(it.selected_size || it.size || ''),
              color: String(it.selected_color || it.color || it.variant_name || ''),
              quantity: Math.max(1, Number(it.quantity || 1)),
              price: Number(it.price || 0),
            })),
          });
        }
      } catch (mailErr) {
        console.error('App order confirmation email failed:', mailErr);
      }
    })();
  }
  return res.status(201).json({
    status: 'success',
    order_id: Number(order.id),
    order_number: order.order_number,
    message: `Order placed successfully! We will contact you on ${shippingPhone}`,
  });
}

async function handleTrackOrder(req: Request, res: Response) {
  const baseUploadUrl = getBaseUploadUrl(req);
  const q = String(req.query.query || req.query.order_number || '').trim();
  if (!q) {
    return res.status(400).json({ status: 'error', message: 'Order number or phone is required' });
  }
  const oRes = await query(
    `SELECT * FROM orders
     WHERE deleted_at IS NULL AND (LOWER(order_number) = LOWER($1) OR shipping_phone = $1)
     ORDER BY id DESC
     LIMIT 1`,
    [q]
  );
  if (oRes.rows.length === 0) {
    return res.status(404).json({ status: 'error', message: 'No order found with the provided details' });
  }
  const ord = oRes.rows[0];
  const itemsRes = await query(
    `SELECT oi.*, p.name AS product_name, p.image
     FROM order_items oi
     LEFT JOIN products p ON oi.product_id = p.id
     WHERE oi.order_id = $1`,
    [ord.id]
  );
  return res.json({
    status: 'success',
    order: {
      id: Number(ord.id),
      order_number: ord.order_number,
      status: ord.status,
      total_amount: Number(ord.total_amount || 0),
      shipping_name: ord.shipping_name,
      shipping_phone: ord.shipping_phone,
      shipping_address: ord.shipping_address,
      payment_method: ord.payment_method,
      created_at: ord.created_at,
      items: itemsRes.rows.map((it: any) => ({
        name: it.product_name || 'Product',
        quantity: Number(it.quantity || 1),
        price: Number(it.price || 0),
        size: it.size || '',
        color: it.color || '',
        image_url: `${baseUploadUrl}${it.image || 'default_product.jpg'}`,
      })),
    },
  });
}

// REST routes under /api/app/*
router.get('/bootstrap', async (req, res) => { try { await handleBootstrap(req, res); } catch (e: any) { res.status(500).json({ status: 'error', message: e.message }); } });
router.get('/home', async (req, res) => { try { await handleBootstrap(req, res); } catch (e: any) { res.status(500).json({ status: 'error', message: e.message }); } });
router.get('/categories', async (req, res) => { try { await handleCategories(req, res); } catch (e: any) { res.status(500).json({ status: 'error', message: e.message }); } });
router.get('/products', async (req, res) => { try { await handleProducts(req, res); } catch (e: any) { res.status(500).json({ status: 'error', message: e.message }); } });
router.get('/products/:id', async (req, res) => { try { await handleProductDetail(req, res, req.params.id); } catch (e: any) { res.status(500).json({ status: 'error', message: e.message }); } });
router.get('/streets', async (req, res) => { try { await handleStreets(req, res); } catch (e: any) { res.status(500).json({ status: 'error', message: e.message }); } });
router.get('/validate-coupon', async (req, res) => { try { await handleValidateCoupon(req, res); } catch (e: any) { res.status(500).json({ status: 'error', message: e.message }); } });
router.post('/validate-coupon', async (req, res) => { try { await handleValidateCoupon(req, res); } catch (e: any) { res.status(500).json({ status: 'error', message: e.message }); } });
router.post('/login', async (req, res) => { try { await handleLogin(req, res); } catch (e: any) { res.status(500).json({ status: 'error', message: e.message }); } });
router.post('/register', async (req, res) => { try { await handleRegister(req, res); } catch (e: any) { res.status(500).json({ status: 'error', message: e.message }); } });
router.post('/orders', async (req, res) => { try { await handlePlaceOrder(req, res); } catch (e: any) { res.status(500).json({ status: 'error', message: e.message }); } });
router.get('/orders/track', async (req, res) => { try { await handleTrackOrder(req, res); } catch (e: any) { res.status(500).json({ status: 'error', message: e.message }); } });
router.get('/orders/my', async (req, res) => {
  try {
    const user = await getSessionUser(req);
    if (!user) return res.status(401).json({ status: 'error', message: 'Authentication required.' });
    const result = await query(
      `SELECT id, order_number, status, total_amount, payment_method, shipping_address, created_at
       FROM orders
       WHERE user_id = $1 AND deleted_at IS NULL
       ORDER BY created_at DESC`,
      [user.id]
    );
    return res.json({ status: 'success', orders: result.rows });
  } catch (e: any) {
    return res.status(500).json({ status: 'error', message: e.message });
  }
});

// Drop-in compatibility handler for legacy /api_app.php?action=...
export async function legacyApiAppHandler(req: Request, res: Response) {
  if (!isDatabaseConfigured()) {
    return res.status(503).json({ status: 'error', message: 'Database unavailable.' });
  }
  const action = String(req.query.action || req.body?.action || 'bootstrap').trim();
  try {
    switch (action) {
      case 'bootstrap':
      case 'home': return await handleBootstrap(req, res);
      case 'categories': return await handleCategories(req, res);
      case 'products': return await handleProducts(req, res);
      case 'product': return await handleProductDetail(req, res, String(req.query.id || req.query.code || ''));
      case 'streets': return await handleStreets(req, res);
      case 'validate_coupon': return await handleValidateCoupon(req, res);
      case 'login': return await handleLogin(req, res);
      case 'register': return await handleRegister(req, res);
      case 'place_order': return await handlePlaceOrder(req, res);
      case 'track_order': return await handleTrackOrder(req, res);
      default: return res.status(400).json({ status: 'error', message: `Invalid action: ${action}` });
    }
  } catch (e: any) {
    console.error('Legacy api_app handler error:', e);
    return res.status(500).json({ status: 'error', message: e.message || 'Internal error' });
  }
}

export default router;
