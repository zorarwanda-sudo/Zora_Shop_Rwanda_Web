import { Router, Request, Response } from 'express';
import { getRiders, saveRider, deleteRider } from '../db/db';

const router = Router();

// GET /api/riders
router.get('/', async (req: Request, res: Response) => {
  try {
    const riders = await getRiders();
    return res.json({ status: 'success', riders });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/riders
router.post('/', async (req: Request, res: Response) => {
  try {
    const body = req.body;
    if (
      typeof body.first_name !== 'string' || !body.first_name.trim() ||
      typeof body.email !== 'string' || !body.email.trim() ||
      typeof body.password !== 'string' || !body.password
    ) {
      return res.status(400).json({
        status: 'error',
        message: 'Name, email, and password are required.',
      });
    }
    const rider = await saveRider(body);
    return res.status(201).json({ status: 'success', rider });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// PUT /api/riders
router.put('/', async (req: Request, res: Response) => {
  try {
    const body = req.body;
    if (
      !body.id ||
      typeof body.first_name !== 'string' || !body.first_name.trim() ||
      typeof body.email !== 'string' || !body.email.trim() ||
      (body.password !== undefined && typeof body.password !== 'string')
    ) {
      return res.status(400).json({ status: 'error', message: 'ID, name, and email are required' });
    }
    const rider = await saveRider(body);
    return res.json({ status: 'success', rider });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/riders
router.delete('/', async (req: Request, res: Response) => {
  try {
    const id = req.query.id as string | undefined;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Rider ID required' });
    }
    await deleteRider(Number(id));
    return res.json({ status: 'success', message: 'Rider deleted' });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

export default router;
