import { Router, Request, Response } from 'express';
import { getRiders, saveRider, deleteRider } from '../db/db';
import { getSessionUser } from '../utils/sessions';

const router = Router();

// GET /api/riders
router.get('/', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to view riders.' });
    }
    const riders = await getRiders();
    return res.json({ status: 'success', riders });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/riders
router.post('/', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to manage riders.' });
    }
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
    const rider = await saveRider({
      ...body,
      first_name: body.first_name.trim(),
      last_name: typeof body.last_name === 'string' ? body.last_name.trim() : '',
      email: body.email.trim().toLowerCase(),
      phone: typeof body.phone === 'string' ? body.phone.trim() : '',
    });
    return res.status(201).json({ status: 'success', rider });
  } catch (err: any) {
    return res.status(err?.code === '23505' ? 409 : 500).json({
      status: 'error',
      message: err?.code === '23505' ? 'An account with this email already exists.' : err.message,
    });
  }
});

// PUT /api/riders/:id
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to manage riders.' });
    }
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid rider ID.' });
    }
    const rider = await saveRider({ ...req.body, id });
    return res.json({ status: 'success', rider });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// PUT /api/riders
router.put('/', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to manage riders.' });
    }
    const body = req.body;
    if (
      !body.id ||
      typeof body.first_name !== 'string' || !body.first_name.trim() ||
      typeof body.email !== 'string' || !body.email.trim() ||
      (body.password !== undefined && typeof body.password !== 'string')
    ) {
      return res.status(400).json({ status: 'error', message: 'ID, name, and email are required' });
    }
    const rider = await saveRider({
      ...body,
      first_name: body.first_name.trim(),
      last_name: typeof body.last_name === 'string' ? body.last_name.trim() : '',
      email: body.email.trim().toLowerCase(),
      phone: typeof body.phone === 'string' ? body.phone.trim() : '',
    });
    return res.json({ status: 'success', rider });
  } catch (err: any) {
    return res.status(err?.code === '23505' ? 409 : 500).json({
      status: 'error',
      message: err?.code === '23505' ? 'An account with this email already exists.' : err.message,
    });
  }
});

// DELETE /api/riders/:id
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to manage riders.' });
    }
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid rider ID.' });
    }
    await deleteRider(id);
    return res.json({ status: 'success', message: 'Rider deleted' });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/riders
router.delete('/', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to manage riders.' });
    }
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
