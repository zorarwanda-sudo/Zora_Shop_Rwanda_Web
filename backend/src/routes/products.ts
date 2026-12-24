import { Router, Request, Response } from 'express';
import { getProducts, getProductById, saveProduct, deleteProduct } from '../db/db';
import {
  pgGetProductColors,
  pgAddProductColor,
  pgUpdateProductColor,
  pgDeleteProductColor,
  pgSetPrimaryProductImage,
  pgSearchSuggestions,
  pgCheckDuplicateProduct,
  pgLogActivity,
  pgAddTrashItem,
} from '../db/postgres-db';
import { getSessionUser } from '../utils/sessions';
import { query, isDatabaseConfigured } from '../db/postgres';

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

    const status = requestedStatus === 'all' || requestedStatus === 'draft' ? requestedStatus : 'active';
    const result = await getProducts({ categoryId, categoryIds, search, isFeatured, isNew, limit, offset, sort, status, availableOnly });

    res.setHeader('Cache-Control', 'public, s-maxage=30, stale-while-revalidate=120');
    return res.json({ status: 'success', ...result });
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
    if (!product || product.status === 'draft') {
      const user = await getSessionUser(req);
      if (product?.status === 'draft' && user && ['admin', 'store_manager'].includes(user.role)) {
        return res.json({ status: 'success', product });
      }
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }
    return res.json({ status: 'success', product });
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
    if (body.status !== undefined && !['active', 'draft'].includes(body.status)) {
      return res.status(400).json({ status: 'error', message: 'Invalid product status.' });
    }

    const updated = await saveProduct({ ...body, id: Number(req.params.id) });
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

    const existing = await getProductById(Number(req.params.id));
    const success = await deleteProduct(Number(req.params.id));
    if (!success) {
      return res.status(404).json({ status: 'error', message: 'Product not found.' });
    }
    if (isDatabaseConfigured() && existing) {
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
        description: `Deleted product "${existing.name}"`,
        ip_address: req.ip,
      });
    }
    return res.json({ status: 'success', message: 'Product deleted.' });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

export default router;
