import { Router, Request, Response } from 'express';
import { getCoupons, validateCoupon, saveCoupon, deleteCoupon } from '../db/db';
import { getSessionUser } from '../utils/sessions';

const router = Router();

// GET /api/coupons
router.get('/', async (req: Request, res: Response) => {
  try {
    const code = req.query.code as string | undefined;
    const subtotal = req.query.subtotal ? Number(req.query.subtotal) : 0;

    if (code) {
      let productSubtotals: Record<number, number> = {};
      if (typeof req.query.product_subtotals === 'string') {
        let parsed: unknown;
        try {
          parsed = JSON.parse(req.query.product_subtotals);
        } catch {
          return res.status(400).json({ status: 'error', message: 'Invalid product subtotals.' });
        }
        if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
          return res.status(400).json({ status: 'error', message: 'Invalid product subtotals.' });
        }
        for (const [id, amount] of Object.entries(parsed)) {
          const productId = Number(id);
          const productSubtotal = Number(amount);
          if (!Number.isSafeInteger(productId) || productId <= 0 || !Number.isFinite(productSubtotal) || productSubtotal < 0) {
            return res.status(400).json({ status: 'error', message: 'Invalid product subtotals.' });
          }
          productSubtotals[productId] = productSubtotal;
        }
      }
      const sessionUser = await getSessionUser(req);
      const emailParam = typeof req.query.email === 'string' && req.query.email.trim()
        ? req.query.email.trim()
        : (sessionUser?.email || '');
      const result = await validateCoupon(code, subtotal, productSubtotals, emailParam);
      return res.json(result);
    }

    const coupons = await getCoupons();
    return res.json({ status: 'success', coupons });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/coupons/validate
router.post('/validate', async (req: Request, res: Response) => {
  try {
    const code = String(req.body?.code || '').trim();
    const subtotal = Number(req.body?.subtotal || 0);
    if (!code) {
      return res.status(400).json({ status: 'error', message: 'Coupon code is required.' });
    }
    const productSubtotals = req.body?.product_subtotals && typeof req.body.product_subtotals === 'object'
      ? req.body.product_subtotals
      : {};
    const sessionUser = await getSessionUser(req);
    const emailParam = typeof req.body?.email === 'string' && req.body.email.trim()
      ? req.body.email.trim()
      : (sessionUser?.email || '');
    const result = await validateCoupon(code, subtotal, productSubtotals, emailParam);
    return res.json(result);
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/coupons
router.post('/', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to manage coupons.' });
    }
    const body = req.body;
    if (!body.code || body.discount_value === undefined) {
      return res.status(400).json({ status: 'error', message: 'Code and discount value required' });
    }
    const numericVal = Number(body.discount_value);
    if (!Number.isFinite(numericVal) || numericVal <= 0) {
      return res.status(400).json({ status: 'error', message: 'Discount value must be greater than 0.' });
    }
    if ((body.discount_type || 'percentage') === 'percentage' && numericVal > 100) {
      return res.status(400).json({ status: 'error', message: 'Percentage discount cannot exceed 100%.' });
    }
    const coupon = await saveCoupon(body);
    return res.json({ status: 'success', coupon });
  } catch (err: any) {
    return res.status(err?.code === '23505' ? 409 : 500).json({
      status: 'error',
      message: err?.code === '23505' ? 'A coupon with this code already exists.' : err.message,
    });
  }
});

// PUT /api/coupons/:id
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to manage coupons.' });
    }
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid coupon ID.' });
    }
    const coupon = await saveCoupon({ ...req.body, id });
    return res.json({ status: 'success', coupon });
  } catch (err: any) {
    return res.status(err?.code === '23505' ? 409 : 500).json({
      status: 'error',
      message: err?.code === '23505' ? 'A coupon with this code already exists.' : err.message,
    });
  }
});

// DELETE /api/coupons/:id
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to manage coupons.' });
    }
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid coupon ID.' });
    }
    await deleteCoupon(id);
    return res.json({ status: 'success', message: 'Coupon deleted' });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/coupons
router.delete('/', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to manage coupons.' });
    }
    const id = req.query.id as string | undefined;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Coupon ID required' });
    }
    await deleteCoupon(Number(id));
    return res.json({ status: 'success', message: 'Coupon deleted' });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

export default router;
