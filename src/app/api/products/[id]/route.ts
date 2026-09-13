import { NextResponse } from 'next/server';
import { getProductById, saveProduct, deleteProduct } from '@/lib/db';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const product = await getProductById(Number(params.id));
    if (!product) {
      return NextResponse.json({ status: 'error', message: 'Product not found' }, { status: 404 });
    }
    return NextResponse.json({ status: 'success', product });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const body = await request.json();
    const updated = await saveProduct({ ...body, id: Number(params.id) });
    return NextResponse.json({ status: 'success', product: updated });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const success = await deleteProduct(Number(params.id));
    if (!success) {
      return NextResponse.json({ status: 'error', message: 'Product not found' }, { status: 404 });
    }
    return NextResponse.json({ status: 'success', message: 'Product deleted' });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
