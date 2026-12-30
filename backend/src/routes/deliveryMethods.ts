import { Router, Request, Response } from 'express';
import { isDatabaseConfigured } from '../db/postgres';
import { pgGetDeliveryMethods, pgSaveDeliveryMethod, pgDeleteDeliveryMethod } from '../db/postgres-db';
import { SEED_DELIVERY_METHODS } from '../data/seed';
import { getSessionUser } from '../utils/sessions';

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
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to manage delivery methods.' });
    }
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

// PUT /api/delivery-methods/:id
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to manage delivery methods.' });
    }
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid delivery method ID.' });
    }
    if (isDatabaseConfigured()) {
      const method = await pgSaveDeliveryMethod({ ...req.body, id });
      return res.json({ status: 'success', method });
    }
    return res.json({ status: 'success', method: { ...req.body, id } });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/delivery-methods/:id
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to manage delivery methods.' });
    }
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid delivery method ID.' });
    }
    if (isDatabaseConfigured()) {
      await pgDeleteDeliveryMethod(id);
    }
    return res.json({ status: 'success' });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/delivery-methods
router.delete('/', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to manage delivery methods.' });
    }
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
