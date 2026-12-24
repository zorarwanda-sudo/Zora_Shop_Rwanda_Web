import { Router, Request, Response } from 'express';
import { getCategories, saveCategory, deleteCategory } from '../db/db';
import { getSessionUser } from '../utils/sessions';

const router = Router();

// GET /api/categories
router.get('/', async (req: Request, res: Response) => {
  try {
    const categories = await getCategories();
    res.setHeader('Cache-Control', 'public, s-maxage=60, stale-while-revalidate=180');
    return res.json({ status: 'success', categories });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/categories
router.post('/', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager', 'data_entry'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to manage categories.' });
    }
    const body = req.body;
    if (!body.name) {
      return res.status(400).json({ status: 'error', message: 'Category name is required' });
    }
    const cat = await saveCategory(body);
    return res.json({ status: 'success', category: cat });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/categories
router.delete('/', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager', 'data_entry'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to manage categories.' });
    }
    const id = req.query.id as string | undefined;
    if (!id) {
      return res.status(400).json({ status: 'error', message: 'Category ID is required' });
    }
    await deleteCategory(Number(id));
    return res.json({ status: 'success', message: 'Category deleted' });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

export default router;
