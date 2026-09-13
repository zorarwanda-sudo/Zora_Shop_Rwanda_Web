import { NextResponse } from 'next/server';
import {
  getOrderByNumber,
  updateOrderStatus,
  assignOrderRider,
  softDeleteOrder,
  restoreOrder,
  permanentDeleteOrder
} from '@/lib/db';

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
    const body = await request.json();
    const orderId = Number(params.id);

    if (body.action === 'restore') {
      await restoreOrder(orderId);
      return NextResponse.json({ status: 'success', message: 'Order restored from trash' });
    }

    if (body.action === 'assign_rider') {
      const updated = await assignOrderRider(orderId, Number(body.rider_id));
      return NextResponse.json({ status: 'success', order: updated });
    }

    if (body.status) {
      const updated = await updateOrderStatus(orderId, body.status, body.order_notes);
      return NextResponse.json({ status: 'success', order: updated });
    }

    return NextResponse.json({ status: 'error', message: 'No valid action specified' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request, { params }: { params: { id: string } }) {
  try {
    const { searchParams } = new URL(request.url);
    const isPermanent = searchParams.get('permanent') === 'true';
    const orderId = Number(params.id);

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
