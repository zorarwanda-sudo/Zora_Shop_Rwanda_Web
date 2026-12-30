import { Router, Request, Response } from 'express';
import { isDatabaseConfigured, query } from '../db/postgres';

const router = Router();

// GET /api/pages — list all public CMS pages
router.get('/', async (_req: Request, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.json({ status: 'success', pages: [] });
    }
    const result = await query(
      `SELECT id, title, subtitle, slug, content, banner_image, created_at, updated_at
       FROM pages
       ORDER BY id ASC`
    );
    return res.json({ status: 'success', pages: result.rows });
  } catch (err: any) {
    console.error('Pages lookup failed:', err);
    return res.status(500).json({ status: 'error', message: 'Unable to load pages.' });
  }
});

// GET /api/pages/:slug — fetch single public CMS page by slug
router.get('/:slug', async (req: Request, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.status(404).json({ status: 'error', message: 'Page not found.' });
    }
    const slug = String(req.params.slug || '').trim().toLowerCase();
    const result = await query(
      `SELECT id, title, subtitle, slug, content, banner_image, created_at, updated_at
       FROM pages
       WHERE LOWER(slug) = $1
       LIMIT 1`,
      [slug]
    );
    if (result.rows.length === 0) {
      return res.status(404).json({ status: 'error', message: 'Page not found.' });
    }
    return res.json({ status: 'success', page: result.rows[0] });
  } catch (err: any) {
    console.error('Page lookup failed:', err);
    return res.status(500).json({ status: 'error', message: 'Unable to load page.' });
  }
});

export default router;
