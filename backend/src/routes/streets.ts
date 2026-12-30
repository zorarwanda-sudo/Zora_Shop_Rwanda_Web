import { Router, Request, Response } from 'express';
import { isDatabaseConfigured, query } from '../db/postgres';

const router = Router();

// GET /api/streets?search=...&limit=...&district=...
router.get('/', async (req: Request, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.json({ status: 'success', streets: [] });
    }
    const search = typeof req.query.search === 'string' ? req.query.search.trim() : '';
    const district = typeof req.query.district === 'string' ? req.query.district.trim() : '';
    const limit = Math.min(200, Math.max(1, Number(req.query.limit) || 50));

    const conditions: string[] = [];
    const params: any[] = [];
    let idx = 1;

    if (search) {
      conditions.push(`(code ILIKE $${idx} OR name ILIKE $${idx} OR sector ILIKE $${idx} OR district ILIKE $${idx} OR area ILIKE $${idx})`);
      params.push(`%${search}%`);
      idx++;
    }
    if (district) {
      conditions.push(`district ILIKE $${idx}`);
      params.push(district);
      idx++;
    }

    const where = conditions.length ? `WHERE ${conditions.join(' AND ')}` : '';
    params.push(limit);

    const result = await query(
      `SELECT id, code, name, district, district_id, sector, sector_id, area, fee
       FROM kigali_streets
       ${where}
       ORDER BY code ASC
       LIMIT $${idx}`,
      params
    );

    const streets = result.rows.map((s: any) => ({
      id: Number(s.id),
      code: s.code,
      name: s.name,
      district: s.district,
      district_id: s.district_id ?? null,
      sector: s.sector,
      sector_id: s.sector_id ?? null,
      area: s.area || '',
      fee: Number(s.fee || 0),
    }));

    return res.json({ status: 'success', count: streets.length, streets });
  } catch (err: any) {
    console.error('Streets lookup failed:', err);
    return res.status(500).json({ status: 'error', message: 'Unable to load streets.' });
  }
});

export default router;
