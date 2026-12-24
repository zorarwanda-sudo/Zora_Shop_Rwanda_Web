import { Router, Request, Response } from 'express';
import { query } from '../db/postgres';
import { getSessionUser } from '../utils/sessions';

const router = Router();

// GET /api/wishlist
router.get('/', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Sign in to view your wishlist.' });
    }

    const result = await query<{ product_id: number }>(
      'SELECT product_id FROM wishlist WHERE user_id = $1 ORDER BY created_at DESC, id DESC',
      [user.id]
    );
    return res.json({ status: 'success', productIds: result.rows.map(row => row.product_id) });
  } catch (error) {
    console.error('Wishlist lookup failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to load your wishlist.' });
  }
});

// POST /api/wishlist
router.post('/', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Sign in to update your wishlist.' });
    }

    const { product_id, is_wishlisted } = req.body;
    const productId = Number(product_id);
    if (!Number.isSafeInteger(productId) || productId <= 0) {
      return res.status(400).json({ status: 'error', message: 'A valid product is required.' });
    }
    if (typeof is_wishlisted !== 'boolean') {
      return res.status(400).json({ status: 'error', message: 'Wishlist state is required.' });
    }

    if (is_wishlisted) {
      await query(
        'INSERT INTO wishlist (user_id, product_id) VALUES ($1, $2) ON CONFLICT (user_id, product_id) DO NOTHING',
        [user.id, productId]
      );
    } else {
      await query('DELETE FROM wishlist WHERE user_id = $1 AND product_id = $2', [user.id, productId]);
    }

    return res.json({ status: 'success', isWishlisted: is_wishlisted });
  } catch (error: any) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23503') {
      return res.status(404).json({ status: 'error', message: 'That product is no longer available.' });
    }
    console.error('Wishlist update failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to update your wishlist.' });
  }
});

export default router;
