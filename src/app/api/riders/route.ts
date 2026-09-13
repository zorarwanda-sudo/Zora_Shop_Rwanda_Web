import { NextResponse } from 'next/server';
import { getRiders, saveRider, deleteRider } from '@/lib/db';

export async function GET() {
  try {
    const riders = await getRiders();
    return NextResponse.json({ status: 'success', riders });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.first_name || !body.email) {
      return NextResponse.json({ status: 'error', message: 'Name and email are required' }, { status: 400 });
    }
    const rider = await saveRider(body);
    return NextResponse.json({ status: 'success', rider });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    if (!body.id || !body.first_name || !body.email) {
      return NextResponse.json({ status: 'error', message: 'ID, name, and email are required' }, { status: 400 });
    }
    const rider = await saveRider(body);
    return NextResponse.json({ status: 'success', rider });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ status: 'error', message: 'Rider ID required' }, { status: 400 });
    }
    await deleteRider(Number(id));
    return NextResponse.json({ status: 'success', message: 'Rider deleted' });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
