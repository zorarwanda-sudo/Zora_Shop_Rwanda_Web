import { NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@backend/postgres';
import { pgGetDeliveryMethods, pgSaveDeliveryMethod, pgDeleteDeliveryMethod } from '@backend/postgres-db';
import { SEED_DELIVERY_METHODS } from '@/lib/data/seed';

export async function GET() {
  try {
    if (isDatabaseConfigured()) {
      const methods = await pgGetDeliveryMethods();
      return NextResponse.json({ status: 'success', methods });
    }
    return NextResponse.json({ status: 'success', methods: SEED_DELIVERY_METHODS });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function POST(req: Request) {
  try {
    const body = await req.json();
    if (!body.name || body.price === undefined) {
      return NextResponse.json({ status: 'error', message: 'Name and price are required.' }, { status: 400 });
    }
    if (isDatabaseConfigured()) {
      const method = await pgSaveDeliveryMethod(body);
      return NextResponse.json({ status: 'success', method });
    }
    return NextResponse.json({ status: 'success', method: body });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function DELETE(req: Request) {
  try {
    const { searchParams } = new URL(req.url);
    const id = Number(searchParams.get('id'));
    if (!id) {
      return NextResponse.json({ status: 'error', message: 'ID is required.' }, { status: 400 });
    }
    if (isDatabaseConfigured()) {
      await pgDeleteDeliveryMethod(id);
    }
    return NextResponse.json({ status: 'success' });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
