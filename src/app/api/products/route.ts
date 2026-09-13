import { NextResponse } from 'next/server';
import { getProducts, saveProduct } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const categoryId = searchParams.get('categoryId') ? Number(searchParams.get('categoryId')) : undefined;
    const search = searchParams.get('search') || undefined;
    const isFeatured = searchParams.has('isFeatured') ? searchParams.get('isFeatured') === 'true' : undefined;
    const isNew = searchParams.has('isNew') ? searchParams.get('isNew') === 'true' : undefined;
    const limit = searchParams.get('limit') ? Number(searchParams.get('limit')) : undefined;
    const offset = searchParams.get('offset') ? Number(searchParams.get('offset')) : undefined;
    const sort = searchParams.get('sort') || undefined;

    const result = await getProducts({ categoryId, search, isFeatured, isNew, limit, offset, sort });
    return NextResponse.json(
      { status: 'success', ...result },
      { headers: { 'Cache-Control': 'public, s-maxage=30, stale-while-revalidate=120' } }
    );
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.name || !body.price) {
      return NextResponse.json({ status: 'error', message: 'Name and price are required.' }, { status: 400 });
    }
    const product = await saveProduct(body);
    return NextResponse.json({ status: 'success', product });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
