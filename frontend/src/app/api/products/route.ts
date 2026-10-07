import { NextResponse } from 'next/server';
import { getProducts, saveProduct } from '@backend/db';
import { getSessionUser } from '@backend/sessions';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const requestedStatus = searchParams.get('status');
    if (requestedStatus && !['active', 'draft', 'all'].includes(requestedStatus)) {
      return NextResponse.json({ status: 'error', message: 'Invalid product status.' }, { status: 400 });
    }
    if (requestedStatus && requestedStatus !== 'active') {
      const user = await getSessionUser(request);
      if (!user) {
        return NextResponse.json({ status: 'error', message: 'Sign in to view unpublished products.' }, { status: 401 });
      }
      if (!['admin', 'store_manager'].includes(user.role)) {
        return NextResponse.json({ status: 'error', message: 'You are not allowed to view unpublished products.' }, { status: 403 });
      }
    }

    const categoryId = searchParams.get('categoryId') ? Number(searchParams.get('categoryId')) : undefined;
    const search = searchParams.get('search') || undefined;
    const isFeatured = searchParams.has('isFeatured') ? searchParams.get('isFeatured') === 'true' : undefined;
    const isNew = searchParams.has('isNew') ? searchParams.get('isNew') === 'true' : undefined;
    const limit = searchParams.get('limit') ? Number(searchParams.get('limit')) : undefined;
    const offset = searchParams.get('offset') ? Number(searchParams.get('offset')) : undefined;
    const sort = searchParams.get('sort') || undefined;

    const status = requestedStatus === 'all' || requestedStatus === 'draft' ? requestedStatus : 'active';
    const result = await getProducts({ categoryId, search, isFeatured, isNew, limit, offset, sort, status });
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
    const user = await getSessionUser(request);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return NextResponse.json({ status: 'error', message: 'You are not allowed to create products.' }, { status: user ? 403 : 401 });
    }
    const body = await request.json();
    if (!body.name || !body.price) {
      return NextResponse.json({ status: 'error', message: 'Name and price are required.' }, { status: 400 });
    }
    if (body.status !== undefined && !['active', 'draft'].includes(body.status)) {
      return NextResponse.json({ status: 'error', message: 'Invalid product status.' }, { status: 400 });
    }
    const product = await saveProduct(body);
    return NextResponse.json({ status: 'success', product });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
