import { NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@backend/postgres';
import { pgGetAdminNotifications } from '@backend/postgres-db';

export async function GET() {
  try {
    if (isDatabaseConfigured()) {
      const notifications = await pgGetAdminNotifications();
      return NextResponse.json({ status: 'success', notifications });
    }
    return NextResponse.json({
      status: 'success',
      notifications: [
        {
          id: 1,
          message: 'Welcome to ZORA Admin Dashboard.',
          link: '/admin',
          is_read: true,
          created_at: new Date().toISOString()
        }
      ]
    });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
