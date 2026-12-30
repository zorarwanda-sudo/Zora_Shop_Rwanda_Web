import { createHash, randomBytes } from 'crypto';
import type { Request as ExpressRequest, Response as ExpressResponse } from 'express';
import { query } from '../db/postgres';
import { User } from '../types';

export const SESSION_COOKIE = 'zora_session';
export const SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30; // 30 days

let sessionTableSetup: Promise<void> | null = null;

export async function ensureSessionTable() {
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

export function readSessionToken(req: ExpressRequest): string | null {
  // 1. Check cookies parsed by cookie-parser
  if (req.cookies && req.cookies[SESSION_COOKIE]) {
    return req.cookies[SESSION_COOKIE];
  }

  // 2. Check Authorization Bearer header
  const authHeader = req.headers['authorization'];
  if (authHeader && authHeader.startsWith('Bearer ')) {
    return authHeader.slice(7).trim();
  }

  // 3. Fallback: parse raw Cookie header
  const cookieHeader = req.headers['cookie'];
  if (!cookieHeader) return null;

  const tokenCookie = cookieHeader
    .split(';')
    .map(value => value.trim())
    .find(value => value.startsWith(`${SESSION_COOKIE}=`));

  if (!tokenCookie) return null;

  try {
    return decodeURIComponent(tokenCookie.slice(SESSION_COOKIE.length + 1));
  } catch {
    return null;
  }
}

export function setSessionCookie(res: ExpressResponse, token: string) {
  const isProd = process.env.NODE_ENV === 'production';
  res.cookie(SESSION_COOKIE, token, {
    httpOnly: true,
    path: '/',
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
    maxAge: SESSION_MAX_AGE_SECONDS * 1000,
  });
}

export function clearSessionCookie(res: ExpressResponse) {
  const isProd = process.env.NODE_ENV === 'production';
  res.clearCookie(SESSION_COOKIE, {
    httpOnly: true,
    path: '/',
    sameSite: isProd ? 'none' : 'lax',
    secure: isProd,
  });
}

export async function createUserSession(userId: number): Promise<string> {
  await ensureSessionTable();
  const token = randomBytes(32).toString('base64url');
  await query(
    `INSERT INTO app_sessions (token_hash, user_id, expires_at)
     VALUES ($1, $2, CURRENT_TIMESTAMP + INTERVAL '30 days')`,
    [hashToken(token), userId]
  );
  return token;
}

export async function getSessionUser(req: ExpressRequest): Promise<User | null> {
  const token = readSessionToken(req);
  if (!token) return null;

  try {
    await ensureSessionTable();
    const result = await query<User>(`
      SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.role, u.profile_picture, u.created_at
      FROM app_sessions s
      JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = $1 AND s.expires_at > CURRENT_TIMESTAMP
    `, [hashToken(token)]);
    return result.rows[0] ?? null;
  } catch (err) {
    console.error('Session user lookup error:', err);
    return null;
  }
}

export async function deleteUserSession(req: ExpressRequest) {
  const token = readSessionToken(req);
  if (!token) return;

  try {
    await ensureSessionTable();
    await query('DELETE FROM app_sessions WHERE token_hash = $1', [hashToken(token)]);
  } catch (err) {
    console.error('Session delete error:', err);
  }
}
