import { NextResponse } from 'next/server';
import { getAdminStats } from '@backend/db';
import { withCache } from '@backend/cache';

export async function GET() {
  try {
    const stats = await withCache('admin_stats', 15, () => getAdminStats());
    return NextResponse.json(
      { status: 'success', stats },
      { headers: { 'Cache-Control': 'public, s-maxage=15, stale-while-revalidate=30' } }
    );
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
