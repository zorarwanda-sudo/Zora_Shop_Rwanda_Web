import { NextResponse } from 'next/server';
import { getOrders, createOrder } from '@backend/db';
import { getSessionUser } from '@backend/sessions';

export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({ status: 'error', message: 'Sign in to view orders.' }, { status: 401 });
    }

    const { searchParams } = new URL(request.url);
    if (user.role === 'user') {
      const orders = await getOrders({ userId: user.id });
      return NextResponse.json({ status: 'success', orders });
    }
    if (user.role === 'rider') {
      const orders = await getOrders({ riderId: user.id });
      return NextResponse.json({ status: 'success', orders });
    }
    if (!['admin', 'store_manager'].includes(user.role)) {
      return NextResponse.json({ status: 'error', message: 'You are not allowed to view orders.' }, { status: 403 });
    }

    const status = searchParams.get('status') || undefined;
    const isTrash = searchParams.get('isTrash') === 'true';
    const userId = searchParams.get('userId') ? Number(searchParams.get('userId')) : undefined;
    const riderId = searchParams.get('riderId') ? Number(searchParams.get('riderId')) : undefined;
    const search = searchParams.get('search') || undefined;

    const orders = await getOrders({ status, isTrash, userId, riderId, search });
    return NextResponse.json({ status: 'success', orders });
  } catch (error) {
    console.error('Order list lookup failed:', error);
    return NextResponse.json({ status: 'error', message: 'Unable to load orders.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.customer_name || !body.customer_phone || !body.items || body.items.length === 0) {
      return NextResponse.json({ status: 'error', message: 'Incomplete order details.' }, { status: 400 });
    }
    const user = await getSessionUser(request);
    const order = await createOrder({ ...body, user_id: user?.id ?? null });
    return NextResponse.json({ status: 'success', order });
  } catch (error) {
    console.error('Order creation failed:', error);
    return NextResponse.json({ status: 'error', message: 'Unable to place your order.' }, { status: 500 });
  }
}
