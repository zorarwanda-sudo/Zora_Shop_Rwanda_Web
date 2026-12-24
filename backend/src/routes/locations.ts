import { Router, Request, Response } from 'express';
import { RWANDA_LOCATIONS } from '../data/rwandaLocations';
import { isDatabaseConfigured, query } from '../db/postgres';

const router = Router();
const LOCATION_TYPES = ['province', 'district', 'sector', 'cell', 'village'] as const;
type LocationType = typeof LOCATION_TYPES[number];

// GET /api/locations
router.get('/', async (req: Request, res: Response) => {
  try {
    const type = typeof req.query.type === 'string' ? req.query.type : undefined;
    if (type) {
      if (!LOCATION_TYPES.includes(type as LocationType)) {
        return res.status(400).json({ status: 'error', message: 'Invalid location type.' });
      }
      if (!isDatabaseConfigured()) {
        return res.status(503).json({ status: 'error', message: 'Delivery locations are unavailable.' });
      }

      let parentId: number | null = null;
      if (req.query.parent_id !== undefined) {
        const parsedParentId = Number(req.query.parent_id);
        if (!Number.isSafeInteger(parsedParentId) || parsedParentId <= 0) {
          return res.status(400).json({ status: 'error', message: 'Invalid parent location.' });
        }
        parentId = parsedParentId;
      }

      const result = await query<{
        id: number;
        name: string;
        type: LocationType;
        parent_id: number | null;
        delivery_fee: number | string | null;
      }>(
        `SELECT id, name, type, parent_id, delivery_fee
         FROM rwanda_locations
         WHERE type = $1 AND parent_id IS NOT DISTINCT FROM $2
         ORDER BY name ASC`,
        [type, parentId]
      );

      return res.json({
        status: 'success',
        data: result.rows.map(location => ({
          ...location,
          delivery_fee: Number(location.delivery_fee || 0),
        })),
      });
    }

    const provinceId = req.query.province as string | undefined;
    const districtId = req.query.district as string | undefined;

    if (!provinceId) {
      const provinces = RWANDA_LOCATIONS.map(p => ({ id: p.id, name: p.name }));
      return res.json({ status: 'success', data: provinces });
    }

    const province = RWANDA_LOCATIONS.find(p => p.id === provinceId);
    if (!province) {
      return res.status(404).json({ status: 'error', message: 'Province not found' });
    }

    if (!districtId) {
      const districts = province.districts?.map(d => ({ id: d.id, name: d.name })) || [];
      return res.json({ status: 'success', data: districts });
    }

    const district = province.districts?.find(d => d.id === districtId);
    if (!district) {
      return res.status(404).json({ status: 'error', message: 'District not found' });
    }

    return res.json({ status: 'success', data: district.sectors || [] });
  } catch (err) {
    console.error('Location lookup failed:', err);
    return res.status(500).json({ status: 'error', message: 'Unable to load delivery locations.' });
  }
});

export default router;
