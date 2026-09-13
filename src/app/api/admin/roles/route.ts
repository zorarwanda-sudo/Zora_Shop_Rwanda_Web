import { NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@/lib/postgres';
import { pgGetUsers } from '@/lib/postgres-db';
import { SEED_USERS } from '@/lib/data/seed';

export async function GET() {
  try {
    if (isDatabaseConfigured()) {
      const users = await pgGetUsers();
      return NextResponse.json({ status: 'success', users });
    }
    return NextResponse.json({ status: 'success', users: SEED_USERS });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
