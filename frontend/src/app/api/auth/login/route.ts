import { NextResponse } from 'next/server';
import { query, isDatabaseConfigured } from '@backend/postgres';
import { verifyPassword } from '@backend/auth';
import { createSessionCookie, createUserSession } from '@backend/sessions';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { email, password } = body;

    if (typeof email !== 'string' || typeof password !== 'string' || !email.trim() || !password) {
      return NextResponse.json(
        { status: 'error', message: 'Email and password are required.' },
        { status: 400 }
      );
    }

    const cleanEmail = email.trim().toLowerCase();

    if (!isDatabaseConfigured()) {
      return NextResponse.json(
        { status: 'error', message: 'Sign-in is unavailable until the PostgreSQL database is configured.' },
        { status: 503 }
      );
    }

    const res = await query(
      'SELECT id, first_name, last_name, email, password, role, phone, created_at FROM users WHERE LOWER(email) = $1',
      [cleanEmail]
    );

    if (res.rows.length === 0 || !(await verifyPassword(password, res.rows[0].password))) {
      return NextResponse.json(
        { status: 'error', message: 'Invalid email or password.' },
        { status: 401 }
      );
    }

    const user = res.rows[0];
    const sessionToken = await createUserSession(user.id);

    const response = NextResponse.json({
      status: 'success',
      user: {
        id: user.id,
        first_name: user.first_name,
        last_name: user.last_name,
        email: user.email,
        phone: user.phone,
        role: user.role,
        created_at: user.created_at,
      },
    });
    response.headers.set('Set-Cookie', createSessionCookie(sessionToken));
    return response;
  } catch (err: any) {
    console.error('Sign-in failed:', err);
    return NextResponse.json({ status: 'error', message: 'Unable to sign in right now.' }, { status: 500 });
  }
}
