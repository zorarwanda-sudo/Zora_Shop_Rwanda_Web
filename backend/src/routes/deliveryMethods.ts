import { Router, Request, Response } from 'express';
import { isDatabaseConfigured } from '../db/postgres';
import { pgGetDeliveryMethods, pgSaveDeliveryMethod, pgDeleteDeliveryMethod } from '../db/postgres-db';
import { SEED_DELIVERY_METHODS } from '../data/seed';

const router = Router();

// GET /api/delivery-methods
router.get('/', async (req: Request, res: Response) => {
  try {
    if (isDatabaseConfigured()) {
      const methods = await pgGetDeliveryMethods();
      return res.json({ status: 'success', methods });
    }
    return res.json({ status: 'success', methods: SEED_DELIVERY_METHODS });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/delivery-methods
router.post('/', async (req: Request, res: Response) => {
  try {
    const body = req.body;
    if (!body.name || body.price === undefined) {
      return res.status(400).json({ status: 'error', message: 'Name and price are required.' });
    }
    if (isDatabaseConfigured()) {
      const method = await pgSaveDeliveryMethod(body);
      return res.json({ status: 'success', method });
    }
    return res.json({ status: 'success', method: body });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/delivery-methods
router.delete('/', async (req: Request, res: Response) => {
  try {
    const id = Number(req.query.id);
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'ID is required.' });
    }
    if (isDatabaseConfigured()) {
      await pgDeleteDeliveryMethod(id);
    }
    return res.json({ status: 'success' });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

export default router;
