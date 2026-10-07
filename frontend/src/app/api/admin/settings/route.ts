import { NextResponse } from 'next/server';
import { getStoreSettings, updateStoreSettings } from '@backend/db';

export async function GET() {
  try {
    const settings = await getStoreSettings();
    return NextResponse.json({ status: 'success', settings });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const body = await request.json();
    const updated = await updateStoreSettings(body);
    return NextResponse.json({ status: 'success', settings: updated });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
