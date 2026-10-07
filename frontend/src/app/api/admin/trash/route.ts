import { NextResponse } from 'next/server';
import {
  emptyTrash,
  restoreOrder,
  permanentDeleteOrder,
  restoreAllOrders,
  bulkRestoreOrders,
  bulkPermanentDeleteOrders,
  getTrashStats,
  getOrders,
} from '@backend/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const search = searchParams.get('search') || undefined;
    const status = searchParams.get('status') || undefined;

    const [allOrders, stats] = await Promise.all([
      getOrders({ isTrash: true, search, status }),
      getTrashStats(),
    ]);

    return NextResponse.json({
      status: 'success',
      items: allOrders,
      stats,
    });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { action, id, ids } = body;

    if (!action) {
      return NextResponse.json({ status: 'error', message: 'Action is required' }, { status: 400 });
    }

    if (action === 'restore' && id) {
      const ok = await restoreOrder(Number(id));
      return NextResponse.json({ status: 'success', restored: ok });
    }

    if (action === 'permanent_delete' && id) {
      const ok = await permanentDeleteOrder(Number(id));
      return NextResponse.json({ status: 'success', deleted: ok });
    }

    if (action === 'restore_all') {
      const count = await restoreAllOrders();
      return NextResponse.json({ status: 'success', count, message: `Restored ${count} orders` });
    }

    if (action === 'bulk_restore' && Array.isArray(ids)) {
      const count = await bulkRestoreOrders(ids.map(Number));
      return NextResponse.json({ status: 'success', count, message: `Restored ${count} orders` });
    }

    if (action === 'bulk_permanent_delete' && Array.isArray(ids)) {
      const count = await bulkPermanentDeleteOrders(ids.map(Number));
      return NextResponse.json({ status: 'success', count, message: `Permanently deleted ${count} orders` });
    }

    return NextResponse.json({ status: 'error', message: 'Invalid action or parameters' }, { status: 400 });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function DELETE() {
  try {
    const deletedCount = await emptyTrash();
    return NextResponse.json({ status: 'success', message: `Purged ${deletedCount} items from trash.` });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
