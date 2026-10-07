import { NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@backend/postgres';
import { pgGetSupportTickets } from '@backend/postgres-db';

export async function GET() {
  try {
    if (isDatabaseConfigured()) {
      const tickets = await pgGetSupportTickets();
      return NextResponse.json({ status: 'success', tickets });
    }
    return NextResponse.json({ status: 'success', tickets: [] });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
