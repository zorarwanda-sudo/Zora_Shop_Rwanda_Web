import { NextResponse } from 'next/server';
import {
  getOrders,
  getOrderByNumber,
  updateOrderStatus,
  assignOrderRider,
  softDeleteOrder,
  restoreOrder,
  permanentDeleteOrder
} from '@backend/db';
import { getSessionUser } from '@backend/sessions';
import type { OrderStatus } from '@/types';

const orderStatuses: readonly OrderStatus[] = ['Pending', 'Processing', 'Shipped', 'Delivery Requested', 'Delivered', 'Cancelled'];

function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && orderStatuses.some(status => status === value);
}

async function updateOrder(request: Request, orderId: number, body?: Record<string, unknown>) {
  const user = await getSessionUser(request);
  if (!user) {
    return NextResponse.json({ status: 'error', message: 'Sign in to update orders.' }, { status: 401 });
  }
  const payload = body ?? await request.json();

  if (user.role === 'rider') {
    const assignedOrders = await getOrders({ riderId: user.id });
    const assignedOrder = assignedOrders.find(order => order.id === orderId);
    if (!assignedOrder) {
      return NextResponse.json({ status: 'error', message: 'This order is not assigned to you.' }, { status: 403 });
    }
    if (assignedOrder.status === 'Delivered' || !isOrderStatus(payload.status) || !['Shipped', 'Delivered'].includes(payload.status)) {
      return NextResponse.json({ status: 'error', message: 'Riders can only mark orders as shipped or delivered.' }, { status: 400 });
    }
    const updated = await updateOrderStatus(orderId, payload.status);
    return NextResponse.json({ status: 'success', order: updated });
  }

  if (!['admin', 'store_manager'].includes(user.role)) {
    return NextResponse.json({ status: 'error', message: 'You are not allowed to update orders.' }, { status: 403 });
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'rider_id')) {
    const riderId = payload.rider_id === null ? null : Number(payload.rider_id);
    if (riderId !== null && (!Number.isSafeInteger(riderId) || riderId <= 0)) {
      return NextResponse.json({ status: 'error', message: 'A valid rider is required.' }, { status: 400 });
    }
    const updated = await assignOrderRider(orderId, riderId);
    return NextResponse.json({ status: 'success', order: updated });
  }

  if (isOrderStatus(payload.status)) {
    const updated = await updateOrderStatus(orderId, payload.status, typeof payload.order_notes === 'string' ? payload.order_notes : undefined);
    return NextResponse.json({ status: 'success', order: updated });
  }

  return NextResponse.json({ status: 'error', message: 'No valid action specified.' }, { status: 400 });
}

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const order = await getOrderByNumber(params.id);
    if (!order) {
      return NextResponse.json({ status: 'error', message: 'Order not found' }, { status: 404 });
    }
    return NextResponse.json({ status: 'success', order });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function PUT(request: Request, { params }: { params: { id: string } }) {
  try {
    const orderId = Number(params.id);
    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      return NextResponse.json({ status: 'error', message: 'A valid order is required.' }, { status: 400 });
    }
    const user = await getSessionUser(request);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return NextResponse.json({ status: 'error', message: 'You are not allowed to update orders.' }, { status: user ? 403 : 401 });
    }
    const body = await request.json();
    if (body.action === 'restore') {
      await restoreOrder(orderId);
      return NextResponse.json({ status: 'success', message: 'Order restored from trash' });
    }
    return await updateOrder(request, orderId, body);
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function PATCH(request: Request, { params }: { params: { id: string } }) {
  try {
    const orderId = Number(params.id);
    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      return NextResponse.json({ status: 'error', message: 'A valid order is required.' }, { status: 400 });
    }
    return await updateOrder(request, orderId);
  } catch (error) {
    console.error('Order update failed:', error);
    return NextResponse.json({ status: 'error', message: 'Unable to update the order.' }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const user = await getSessionUser(request);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return NextResponse.json({ status: 'error', message: 'You are not allowed to delete orders.' }, { status: user ? 403 : 401 });
    }
    const { searchParams } = new URL(request.url);
    const isPermanent = searchParams.get('permanent') === 'true';
    const orderId = Number(params.id);
    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      return NextResponse.json({ status: 'error', message: 'A valid order is required.' }, { status: 400 });
    }

    if (isPermanent) {
      await permanentDeleteOrder(orderId);
      return NextResponse.json({ status: 'success', message: 'Order permanently deleted' });
    } else {
      await softDeleteOrder(orderId);
      return NextResponse.json({ status: 'success', message: 'Order moved to trash' });
    }
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
