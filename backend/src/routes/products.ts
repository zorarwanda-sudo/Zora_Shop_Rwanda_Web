import { Router, Request, Response } from 'express';
import { getProducts, getProductById, saveProduct, deleteProduct } from '../db/db';
import {
  pgGetProductColors,
  pgAddProductColor,
  pgUpdateProductColor,
  pgDeleteProductColor,
  pgSetPrimaryProductImage,
  pgSyncProductVariations,
  pgSyncOutOfStockProductStatuses,
  pgSearchSuggestions,
  pgCheckDuplicateProduct,
  pgLogActivity,
  pgAddTrashItem,
} from '../db/postgres-db';
import { getSessionUser } from '../utils/sessions';
import { query, isDatabaseConfigured } from '../db/postgres';
import { sendOffersBroadcastToCustomers, type ProductOfferEmailItem } from '../utils/mailer';
import { deleteUnreferencedUploads, extractImagesFromObject } from '../utils/uploads';

function toActiveOfferItem(product: any): ProductOfferEmailItem | null {
  if (!product) return null;
  if (product.status && product.status !== 'active') return null;
  const price = Number(product.price || 0);
  const discountPrice = Number(product.discount_price || 0);
  if (!(price > 0 && discountPrice > 0 && discountPrice < price)) return null;
  if (product.discount_expiry) {
    const exp = new Date(product.discount_expiry);
    if (!Number.isNaN(exp.getTime()) && exp.getTime() <= Date.now()) return null;
  }
  return {
    id: Number(product.id),
    name: String(product.name || ''),
    category_name: product.cat_name || product.category_name || null,
    short_description: product.short_description || null,
    description: product.description || null,
    price,
    discount_price: discountPrice,
    discount_expiry: product.discount_expiry || null,
    image: product.image || null,
    stock: product.stock !== undefined && product.stock !== null ? Number(product.stock) : null,
    brand: product.brand || null,
    sku: product.sku || null,
  };
}

function didOfferChange(previous: any | null | undefined, next: ProductOfferEmailItem | null): boolean {
  if (!next) return false;
  if (!previous) return true;
  const prevOffer = toActiveOfferItem(previous);
  if (!prevOffer) return true;
  const prevExp = prevOffer.discount_expiry ? new Date(prevOffer.discount_expiry).getTime() : 0;
  const nextExp = next.discount_expiry ? new Date(next.discount_expiry).getTime() : 0;
  return prevOffer.discount_price !== next.discount_price || prevExp !== nextExp;
}

const router = Router();

// GET /api/products/suggestions?q=...
router.get('/suggestions', async (req: Request, res: Response) => {
  try {
    const q = typeof req.query.q === 'string' ? req.query.q : '';
    const includeDraftsRequested = req.query.includeDrafts === 'true';
    let includeDrafts = false;
    if (includeDraftsRequested) {
      const user = await getSessionUser(req);
      includeDrafts = !!user && ['admin', 'store_manager', 'data_entry'].includes(user.role);
    }
    if (!q.trim()) return res.json({ status: 'success', suggestions: [] });
    if (isDatabaseConfigured()) {
      const suggestions = await pgSearchSuggestions(q, includeDrafts);
      return res.json({ status: 'success', suggestions });
    }
    const result = await getProducts({ search: q, limit: 8, status: includeDrafts ? 'all' : 'active' });
    return res.json({ status: 'success', suggestions: result.products });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/products/deals
router.get('/deals', async (req: Request, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.json({ status: 'success', products: [] });
    }
    const limit = Math.min(100, Math.max(1, Number(req.query.limit) || 24));
    const result = await query(
      `SELECT p.*, c.name AS cat_name
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.status = 'active'
         AND p.discount_price IS NOT NULL AND p.discount_price > 0
         AND (p.discount_expiry IS NULL OR p.discount_expiry > CURRENT_TIMESTAMP)
         AND (COALESCE(p.stock, 0) > 0
              OR EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id = p.id AND COALESCE(pi.stock, 0) > 0))
       ORDER BY p.created_at DESC, p.id DESC
       LIMIT $1`,
      [limit]
    );
    return res.json({ status: 'success', products: result.rows });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/products/deals/notify (admin/store_manager: email all active offers combined into ONE message)
router.post('/deals/notify', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({
        status: 'error',
        message: 'You are not allowed to send offer emails.',
      });
    }

    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Database is not configured.' });
    }

    const requestedIds = Array.isArray(req.body?.productIds)
      ? req.body.productIds.map(Number).filter((n: number) => Number.isSafeInteger(n) && n > 0)
      : [];

    const sqlParams: any[] = [];
    let filterSql = '';
    if (requestedIds.length > 0) {
      sqlParams.push(requestedIds);
      filterSql = `AND p.id = ANY($1::int[])`;
    }

    const result = await query(
      `SELECT p.*, c.name AS cat_name
       FROM products p
       LEFT JOIN categories c ON p.category_id = c.id
       WHERE p.status = 'active'
         AND p.discount_price IS NOT NULL
         AND p.discount_price > 0
         AND p.discount_price < p.price
         AND (p.discount_expiry IS NULL OR p.discount_expiry > CURRENT_TIMESTAMP)
         AND (COALESCE(p.stock, 0) > 0
              OR EXISTS (SELECT 1 FROM product_images pi WHERE pi.product_id = p.id AND COALESCE(pi.stock, 0) > 0))
         ${filterSql}
       ORDER BY p.created_at DESC, p.id DESC`,
      sqlParams
    );

    const offers = result.rows
      .map(toActiveOfferItem)
      .filter((item): item is ProductOfferEmailItem => item !== null);

    if (offers.length === 0) {
      return res.status(400).json({
        status: 'error',
        message: 'There are no active discounted products to email right now.',
      });
    }

    const onlyEmail = typeof req.body?.email === 'string' && req.body.email.trim()
      ? req.body.email.trim()
      : undefined;

    const summary = await sendOffersBroadcastToCustomers(offers, { onlyEmail });

    await pgLogActivity({
      actor_id: user.id,
      actor_name: `${user.first_name} ${user.last_name}`.trim(),
      actor_role: user.role,
      action_type: 'send_offers_email',
      entity_type: 'product',
      entity_ref: `${offers.length} offers`,
      description: `Sent combined discount email (${offers.length} offer${offers.length === 1 ? '' : 's'}) to ${summary.sentCount}/${summary.totalRecipients} recipient${summary.totalRecipients === 1 ? '' : 's'}`,
      ip_address: req.ip,
    });

    return res.json({
      status: 'success',
      ...summary,
      message: `Sent ${offers.length} active offer${offers.length === 1 ? '' : 's'} in one email to ${summary.sentCount} of ${summary.totalRecipients} recipient${summary.totalRecipients === 1 ? '' : 's'}.`,
    });
  } catch (err: any) {
    console.error('Offers broadcast failed:', err);
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/products/check-duplicate?name=...&sku=...&excludeId=...
router.get('/check-duplicate', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager', 'data_entry'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'Not authorized.' });
    }
    const name = typeof req.query.name === 'string' ? req.query.name : '';
    const sku = typeof req.query.sku === 'string' ? req.query.sku : undefined;
    const excludeId = req.query.excludeId ? Number(req.query.excludeId) : undefined;
    if (!isDatabaseConfigured()) return res.json({ status: 'success', duplicate: false, matches: [] });
    const check = await pgCheckDuplicateProduct(name, sku, excludeId);
    return res.json({ status: 'success', ...check });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/products
router.get('/', async (req: Request, res: Response) => {
  try {
    const requestedStatus = req.query.status as string | undefined;
    if (requestedStatus && !['active', 'draft', 'all'].includes(requestedStatus)) {
      return res.status(400).json({ status: 'error', message: 'Invalid product status.' });
    }

    if (requestedStatus && requestedStatus !== 'active') {
      const user = await getSessionUser(req);
      if (!user) {
        return res.status(401).json({ status: 'error', message: 'Sign in to view unpublished products.' });
      }
      if (!['admin', 'store_manager', 'data_entry'].includes(user.role)) {
        return res.status(403).json({ status: 'error', message: 'You are not allowed to view unpublished products.' });
      }
    }

    const categoryId = req.query.categoryId ? Number(req.query.categoryId) : undefined;
    const categoryIds = typeof req.query.categoryIds === 'string'
      ? req.query.categoryIds.split(',').map(Number).filter(Number.isInteger)
      : undefined;
    const search = (req.query.search as string) || undefined;
    const isFeatured = req.query.isFeatured !== undefined ? req.query.isFeatured === 'true' : undefined;
    const isNew = req.query.isNew !== undefined ? req.query.isNew === 'true' : undefined;
    const limit = req.query.limit ? Number(req.query.limit) : undefined;
    const offset = req.query.offset ? Number(req.query.offset) : undefined;
    const sort = (req.query.sort as string) || undefined;
    const availableOnly = req.query.availableOnly === 'true';
    const rawAddedBy = req.query.addedBy ?? req.query.added_by;
    const parsedAddedBy = rawAddedBy ? Number(rawAddedBy) : undefined;
    let addedBy = parsedAddedBy && Number.isSafeInteger(parsedAddedBy) && parsedAddedBy > 0 ? parsedAddedBy : undefined;

    if (requestedStatus && requestedStatus !== 'active') {
      const sessionUser = await getSessionUser(req);
      if (sessionUser?.role === 'data_entry') {
        addedBy = sessionUser.id;
      }
    }

    const status = requestedStatus === 'all' || requestedStatus === 'draft' ? requestedStatus : 'active';
    if (isDatabaseConfigured() && status !== 'active') {
      await pgSyncOutOfStockProductStatuses().catch(() => {});
    }
    const result = await getProducts({ categoryId, categoryIds, search, isFeatured, isNew, limit, offset, sort, status, availableOnly, addedBy });

    const sessionUser = await getSessionUser(req);
    const isStaff = !!sessionUser && ['admin', 'store_manager', 'data_entry'].includes(sessionUser.role);
    const safeProducts = isStaff
      ? result.products
      : result.products.map(({ cost_price: _cp, ...rest }) => rest);

    res.setHeader('Cache-Control', isStaff ? 'private, no-store' : 'public, s-maxage=30, stale-while-revalidate=120');
    return res.json({ status: 'success', ...result, products: safeProducts });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/products
router.post('/', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager', 'data_entry'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({
        status: 'error',
        message: 'You are not allowed to create products.',
      });
    }

    const body = req.body;
    if (!body.name || body.price === undefined) {
      return res.status(400).json({ status: 'error', message: 'Name and price are required.' });
    }
    if (body.status !== undefined && !['active', 'draft'].includes(body.status)) {
      return res.status(400).json({ status: 'error', message: 'Invalid product status.' });
    }

    const product = await saveProduct({ ...body, created_by: user.id });
    if (isDatabaseConfigured()) {
      await pgLogActivity({
        actor_id: user.id,
        actor_name: `${user.first_name} ${user.last_name}`,
        actor_role: user.role,
        action_type: 'add_product',
        entity_type: 'product',
        entity_id: product.id,
        entity_ref: product.sku || String(product.id),
        description: `Created product "${product.name}"`,
        ip_address: req.ip,
      });
    }
    const newOffer = toActiveOfferItem(product);
    if (newOffer && body.notify_customers !== false) {
      void sendOffersBroadcastToCustomers([newOffer]).catch(mailErr =>
        console.error('New product offer email failed:', mailErr)
      );
    }
    return res.json({ status: 'success', product });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/products/:id/colors
router.get('/:id/colors', async (req: Request, res: Response) => {
  try {
    const colors = await pgGetProductColors(Number(req.params.id));
    return res.json({ status: 'success', colors });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/products/:id/reviews
router.get('/:id/reviews', async (req: Request, res: Response) => {
  try {
    const productId = Number(req.params.id);
    if (!Number.isSafeInteger(productId) || productId <= 0) {
      return res.status(400).json({ status: 'error', message: 'A valid product is required.' });
    }
    const result = await query(`
      SELECT r.id, r.product_id, r.rating, COALESCE(r.comment, '') AS comment, r.created_at,
             CONCAT(u.first_name, ' ', u.last_name) AS user_name
      FROM product_reviews r
      JOIN users u ON u.id = r.user_id
      WHERE r.product_id = $1
      ORDER BY r.created_at DESC
    `, [productId]);
    return res.json({ status: 'success', reviews: result.rows });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/products/:id/reviews
router.post('/:id/reviews', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Sign in to leave a review.' });
    }
    const productId = Number(req.params.id);
    const rating = Number(req.body.rating);
    const comment = typeof req.body.comment === 'string' ? req.body.comment.trim() : '';
    if (!Number.isSafeInteger(productId) || productId <= 0 || !Number.isInteger(rating) || rating < 1 || rating > 5 || comment.length > 2000) {
      return res.status(400).json({ status: 'error', message: 'Enter a rating from 1 to 5 and a valid review.' });
    }

    const exists = await query('SELECT id FROM products WHERE id = $1', [productId]);
    if (!exists.rows[0]) {
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }
    const inserted = await query(`
      INSERT INTO product_reviews (product_id, user_id, rating, comment)
      VALUES ($1, $2, $3, $4)
      RETURNING id, product_id, rating, comment, created_at
    `, [productId, user.id, rating, comment]);
    const average = await query('SELECT COALESCE(AVG(rating), 0)::numeric(3,1) AS rating FROM product_reviews WHERE product_id = $1', [productId]);
    await query('UPDATE products SET rating = $1 WHERE id = $2', [average.rows[0].rating, productId]);

    return res.status(201).json({
      status: 'success',
      review: { ...inserted.rows[0], user_name: `${user.first_name} ${user.last_name}` },
      rating: Number(average.rows[0].rating),
    });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/products/:id/colors
router.post('/:id/colors', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({
        status: 'error',
        message: 'You are not allowed to manage product colors.',
      });
    }

    const { color_name, image_path, price, variant_name, sizes, stock, is_gallery } = req.body;
    if (!color_name || !image_path) {
      return res.status(400).json({ status: 'error', message: 'Color name and image are required.' });
    }

    const created = await pgAddProductColor(
      Number(req.params.id),
      color_name,
      image_path,
      price ? Number(price) : undefined,
      { variant_name, sizes, stock: stock !== undefined && stock !== '' ? Number(stock) : null, is_gallery: !!is_gallery }
    );
    return res.json({ status: 'success', color: created });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// PUT /api/products/:id/colors/:imageId
router.put('/:id/colors/:imageId', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager', 'data_entry'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'Not authorized.' });
    }
    const updated = await pgUpdateProductColor(Number(req.params.imageId), req.body);
    if (!updated) return res.status(404).json({ status: 'error', message: 'Image/variant not found.' });
    return res.json({ status: 'success', color: updated });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/products/:id/set-primary-image
router.post('/:id/set-primary-image', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager', 'data_entry'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'Not authorized.' });
    }
    const { image_path } = req.body;
    if (!image_path) return res.status(400).json({ status: 'error', message: 'image_path is required.' });
    const updated = await pgSetPrimaryProductImage(Number(req.params.id), String(image_path));
    if (!updated) return res.status(404).json({ status: 'error', message: 'Product not found.' });
    return res.json({ status: 'success', product: updated });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/products/:id/colors
router.delete('/:id/colors', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({
        status: 'error',
        message: 'You are not allowed to manage product colors.',
      });
    }

    const imageId = req.query.imageId as string | undefined;
    if (!imageId) {
      return res.status(400).json({ status: 'error', message: 'Image ID is required.' });
    }

    const success = await pgDeleteProductColor(Number(imageId));
    return res.json({ status: 'success', deleted: success });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/products/:id
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const product = await getProductById(Number(req.params.id));
    const user = await getSessionUser(req);
    const isStaff = !!user && ['admin', 'store_manager', 'data_entry'].includes(user.role);
    if (!product || (product.status === 'draft' && !isStaff)) {
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }
    if (isStaff) {
      return res.json({ status: 'success', product });
    }
    const { cost_price: _cp, ...publicProduct } = product;
    return res.json({ status: 'success', product: publicProduct });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// PUT /api/products/:id
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({
        status: 'error',
        message: 'You are not allowed to edit products.',
      });
    }

    const body = req.body;
    const productId = Number(req.params.id);
    if (body.status !== undefined && !['active', 'draft'].includes(body.status)) {
      return res.status(400).json({ status: 'error', message: 'Invalid product status.' });
    }

    if (isDatabaseConfigured() && Array.isArray(body.variation_groups)) {
      await pgSyncProductVariations(
        productId,
        body.variation_groups,
        Array.isArray(body.deleted_variant_ids) ? body.deleted_variant_ids : []
      );
    }

    const existing = await getProductById(productId);
    const updated = await saveProduct({ ...body, id: productId });
    if (isDatabaseConfigured()) {
      await pgSyncOutOfStockProductStatuses().catch(() => {});
    }
    const nextOffer = toActiveOfferItem(updated);
    if (nextOffer && body.notify_customers !== false && didOfferChange(existing, nextOffer)) {
      void sendOffersBroadcastToCustomers([nextOffer]).catch(mailErr =>
        console.error('Updated product offer email failed:', mailErr)
      );
    }
    return res.json({ status: 'success', product: updated });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// PATCH /api/products/:id (alias for partial updates)
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to update products.' });
    }
    const productId = Number(req.params.id);
    if (!Number.isSafeInteger(productId) || productId <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid product ID.' });
    }
    const existing = await getProductById(productId);
    if (!existing) {
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }
    const updated = await saveProduct({ ...existing, ...req.body, id: productId });
    const nextOffer = toActiveOfferItem(updated);
    if (nextOffer && req.body?.notify_customers !== false && didOfferChange(existing, nextOffer)) {
      void sendOffersBroadcastToCustomers([nextOffer]).catch(mailErr =>
        console.error('Patched product offer email failed:', mailErr)
      );
    }
    return res.json({ status: 'success', product: updated });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/products/:id
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({
        status: 'error',
        message: 'You are not allowed to delete products.',
      });
    }

    const isPermanent = req.query.permanent === 'true';
    const existing = await getProductById(Number(req.params.id));
    const existingImages = existing ? extractImagesFromObject(existing) : [];
    const success = await deleteProduct(Number(req.params.id));
    if (!success) {
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }
    if (isDatabaseConfigured() && existing && !isPermanent) {
      await pgAddTrashItem({
        item_type: 'product',
        item_id: existing.id,
        item_identifier: existing.sku || `PROD-${existing.id}`,
        item_title: existing.name,
        item_summary: `${Number(existing.price).toLocaleString()} RWF · Stock ${existing.stock}`,
        payload: existing,
        deleted_by: user.id,
        deleted_by_name: `${user.first_name} ${user.last_name}`,
      });
      await pgLogActivity({
        actor_id: user.id,
        actor_name: `${user.first_name} ${user.last_name}`,
        actor_role: user.role,
        action_type: 'delete_product',
        entity_type: 'product',
        entity_id: existing.id,
        entity_ref: existing.sku || String(existing.id),
        description: `Moved product "${existing.name}" to Trash`,
        ip_address: req.ip,
      });
    } else if (existing) {
      const cleanup = await deleteUnreferencedUploads(existingImages);
      if (isDatabaseConfigured()) {
        await pgLogActivity({
          actor_id: user.id,
          actor_name: `${user.first_name} ${user.last_name}`,
          actor_role: user.role,
          action_type: 'delete_product',
          entity_type: 'product',
          entity_id: existing.id,
          entity_ref: existing.sku || String(existing.id),
          description: `Permanently deleted product "${existing.name}" (removed ${cleanup.deleted.length} image file(s))`,
          ip_address: req.ip,
        });
      }
      return res.json({ status: 'success', message: 'Product and unused images permanently deleted.', deletedImages: cleanup.deleted });
    }
    return res.json({ status: 'success', message: 'Product deleted and moved to Trash. Images will be removed permanently when deleted from Trash.' });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

export default router;
