import { Router, Request, Response } from 'express';
import { getCoupons, validateCoupon, saveCoupon, deleteCoupon } from '../db/db';

const router = Router();

// GET /api/coupons
router.get('/', async (req: Request, res: Response) => {
  try {
    const code = req.query.code as string | undefined;
    const subtotal = req.query.subtotal ? Number(req.query.subtotal) : 0;

    if (code) {
      const result = await validateCoupon(code, subtotal);
      return res.json(result);
    }

    const coupons = await getCoupons();
    return res.json({ status: 'success', coupons });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/coupons
router.post('/', async (req: Request, res: Response) => {
  try {
    const body = req.body;
    if (!body.code || body.discount_value === undefined) {
      return res.status(400).json({ status: 'error', message: 'Code and discount value required' });
    }
    const coupon = await saveCoupon(body);
    return res.json({ status: 'success', coupon });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/coupons
router.delete('/', async (req: Request, res: Response) => {
  try {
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
