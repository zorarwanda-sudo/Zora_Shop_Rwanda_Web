import { NextResponse } from 'next/server';
import { RWANDA_LOCATIONS } from '@/lib/data/rwandaLocations';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const provinceId = searchParams.get('province');
    const districtId = searchParams.get('district');

    if (!provinceId) {
      // Return provinces list
      const provinces = RWANDA_LOCATIONS.map(p => ({ id: p.id, name: p.name }));
      return NextResponse.json({ status: 'success', data: provinces });
    }

    const province = RWANDA_LOCATIONS.find(p => p.id === provinceId);
    if (!province) {
      return NextResponse.json({ status: 'error', message: 'Province not found' }, { status: 404 });
    }

    if (!districtId) {
      // Return districts for province
      const districts = province.districts?.map(d => ({ id: d.id, name: d.name })) || [];
      return NextResponse.json({ status: 'success', data: districts });
    }

    const district = province.districts?.find(d => d.id === districtId);
    if (!district) {
      return NextResponse.json({ status: 'error', message: 'District not found' }, { status: 404 });
    }

    // Return sectors
    return NextResponse.json({ status: 'success', data: district.sectors || [] });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
