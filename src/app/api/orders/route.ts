import { NextResponse } from 'next/server';
import { getOrders, createOrder } from '@/lib/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const status = searchParams.get('status') || undefined;
    const isTrash = searchParams.get('isTrash') === 'true';
    const userId = searchParams.get('userId') ? Number(searchParams.get('userId')) : undefined;
    const riderId = searchParams.get('riderId') ? Number(searchParams.get('riderId')) : undefined;
    const search = searchParams.get('search') || undefined;

    const orders = await getOrders({ status, isTrash, userId, riderId, search });
    return NextResponse.json({ status: 'success', orders });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.customer_name || !body.customer_phone || !body.items || body.items.length === 0) {
      return NextResponse.json({ status: 'error', message: 'Incomplete order details.' }, { status: 400 });
    }
    const order = await createOrder(body);
    return NextResponse.json({ status: 'success', order });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
