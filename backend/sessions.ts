import { createHash, randomBytes } from 'crypto';
import { query } from './postgres';
import { User } from '@/types';

const SESSION_COOKIE = 'zora_session';
const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

let sessionTableSetup: Promise<void> | null = null;

async function ensureSessionTable() {
  if (!sessionTableSetup) {
    sessionTableSetup = query(`
      CREATE TABLE IF NOT EXISTS app_sessions (
        token_hash char(64) PRIMARY KEY,
        user_id integer NOT NULL REFERENCES users(id) ON DELETE CASCADE,
        expires_at timestamptz NOT NULL,
        created_at timestamptz NOT NULL DEFAULT CURRENT_TIMESTAMP
      )
    `).then(() => undefined).catch(error => {
      sessionTableSetup = null;
      throw error;
    });
  }
  await sessionTableSetup;
}

function hashToken(token: string) {
  return createHash('sha256').update(token).digest('hex');
}

function readSessionToken(request: Request) {
  const cookie = request.headers.get('cookie');
  if (!cookie) return null;

  const tokenCookie = cookie.split(';').map(value => value.trim()).find(value => value.startsWith(`${SESSION_COOKIE}=`));
  if (!tokenCookie) return null;

  try {
    return decodeURIComponent(tokenCookie.slice(SESSION_COOKIE.length + 1));
  } catch {
    return null;
  }
}

export function createSessionCookie(token: string) {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE}=${encodeURIComponent(token)}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${SESSION_MAX_AGE_SECONDS}${secure}`;
}

export function clearSessionCookie() {
  const secure = process.env.NODE_ENV === 'production' ? '; Secure' : '';
  return `${SESSION_COOKIE}=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0${secure}`;
}

export async function createUserSession(userId: number) {
  await ensureSessionTable();
  const token = randomBytes(32).toString('base64url');
  await query(
    `INSERT INTO app_sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, CURRENT_TIMESTAMP + INTERVAL '30 days')`,
    [hashToken(token), userId]
  );
  return token;
}

export async function getSessionUser(request: Request): Promise<User | null> {
  const token = readSessionToken(request);
  if (!token) return null;

  await ensureSessionTable();
  const result = await query<User>(`
    SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.role, u.created_at
    FROM app_sessions s
    JOIN users u ON u.id = s.user_id
    WHERE s.token_hash = $1 AND s.expires_at > CURRENT_TIMESTAMP
  `, [hashToken(token)]);
  return result.rows[0] ?? null;
}

export async function deleteUserSession(request: Request) {
  const token = readSessionToken(request);
  if (!token) return;

  await ensureSessionTable();
  await query('DELETE FROM app_sessions WHERE token_hash = $1', [hashToken(token)]);
}
