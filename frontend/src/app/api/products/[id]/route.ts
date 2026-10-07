import { NextResponse } from 'next/server';
import { getProductById, saveProduct, deleteProduct } from '@backend/db';
import { getSessionUser } from '@backend/sessions';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const product = await getProductById(Number(params.id));
    if (!product || product.status === 'draft') {
      const user = await getSessionUser(request);
      if (product?.status === 'draft' && user && ['admin', 'store_manager'].includes(user.role)) {
        return NextResponse.json({ status: 'success', product });
      }
      return NextResponse.json({ status: 'error', message: 'Product not found' }, { status: 404 });
    }
    return NextResponse.json({ status: 'success', product });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const user = await getSessionUser(request);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return NextResponse.json({ status: 'error', message: 'You are not allowed to edit products.' }, { status: user ? 403 : 401 });
    }
    const body = await request.json();
    if (body.status !== undefined && !['active', 'draft'].includes(body.status)) {
      return NextResponse.json({ status: 'error', message: 'Invalid product status.' }, { status: 400 });
    }
    const updated = await saveProduct({ ...body, id: Number(params.id) });
    return NextResponse.json({ status: 'success', product: updated });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const user = await getSessionUser(request);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return NextResponse.json({ status: 'error', message: 'You are not allowed to delete products.' }, { status: user ? 403 : 401 });
    }
    const success = await deleteProduct(Number(params.id));
    if (!success) {
      return NextResponse.json({ status: 'error', message: 'Product not found' }, { status: 404 });
    }
    return NextResponse.json({ status: 'success', message: 'Product deleted' });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
