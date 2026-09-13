import { Pool, QueryResult, QueryResultRow } from 'pg';

declare global {
  // Prevent multiple pool instances in development with Next.js HMR
  var __postgresPool: Pool | undefined;
}

function createPool(): Pool | null {
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) {
    return null;
  }

  const isLocal = connectionString.includes('localhost') || connectionString.includes('127.0.0.1');

  return new Pool({
    connectionString,
    ssl: isLocal ? false : { rejectUnauthorized: false },
    max: 10,
    idleTimeoutMillis: 30000,
    connectionTimeoutMillis: 5000,
  });
}

const pool: Pool | null = global.__postgresPool || createPool();

if (process.env.NODE_ENV !== 'production' && pool) {
  global.__postgresPool = pool;
}

export function isDatabaseConfigured(): boolean {
  return !!process.env.DATABASE_URL;
}

export async function query<T extends QueryResultRow = any>(
  text: string,
  params?: any[]
): Promise<QueryResult<T>> {
  if (!pool) {
    throw new Error('DATABASE_URL is not set in environment variables.');
  }
  return pool.query<T>(text, params);
}

export async function getClient() {
  if (!pool) {
    throw new Error('DATABASE_URL is not set in environment variables.');
  }
  return pool.connect();
}

export async function testConnection(): Promise<{ ok: boolean; message: string }> {
  if (!isDatabaseConfigured()) {
    return { ok: false, message: 'DATABASE_URL is not configured.' };
  }
  try {
    const res = await query('SELECT NOW() as now, current_database() as db');
    return {
      ok: true,
      message: `Connected to PostgreSQL database "${res.rows[0].db}" at ${res.rows[0].now}`,
    };
  } catch (err: any) {
    return { ok: false, message: err.message };
  }
}

export default pool;
