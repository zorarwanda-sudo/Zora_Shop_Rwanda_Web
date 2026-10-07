import { NextResponse } from 'next/server';
import { isDatabaseConfigured, testConnection, query } from '@backend/postgres';

export async function GET() {
  const configured = isDatabaseConfigured();
  if (!configured) {
    return NextResponse.json({
      status: 'fallback',
      database: 'local_json',
      message: 'PostgreSQL is not configured. Falling back to local data/store.json.',
      instructions: 'Set DATABASE_URL in .env.local to activate PostgreSQL.'
    });
  }

  const test = await testConnection();
  if (!test.ok) {
    return NextResponse.json({
      status: 'error',
      database: 'postgresql_failed',
      message: `${test.message} Database requests will fail until the PostgreSQL connection is restored.`
    }, { status: 500 });
  }

  // Count tables
  try {
    const tablesRes = await query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
    `);
    const tables = tablesRes.rows.map(r => r.table_name);

    return NextResponse.json({
      status: 'connected',
      database: 'postgresql',
      connection: test.message,
      tablesCount: tables.length,
      tables
    });
  } catch (err: any) {
    return NextResponse.json({
      status: 'error',
      database: 'postgresql_failed',
      connection: test.message,
      error: err.message
    }, { status: 500 });
  }
}
