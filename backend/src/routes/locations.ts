import { Router, Request, Response } from 'express';
import { RWANDA_LOCATIONS } from '../data/rwandaLocations';

const router = Router();

// GET /api/locations
router.get('/', (req: Request, res: Response) => {
  try {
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
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

export default router;
