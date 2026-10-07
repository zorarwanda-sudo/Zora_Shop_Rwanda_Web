import { NextResponse } from 'next/server';
import { hashPassword } from '@backend/auth';
import { isDatabaseConfigured, query } from '@backend/postgres';
import { createSessionCookie, createUserSession } from '@backend/sessions';

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const firstName = typeof body.first_name === 'string' ? body.first_name.trim() : '';
    const lastName = typeof body.last_name === 'string' ? body.last_name.trim() : '';
    const email = typeof body.email === 'string' ? body.email.trim().toLowerCase() : '';
    const password = typeof body.password === 'string' ? body.password : '';

    if (!firstName || !lastName || !email || !password) {
      return NextResponse.json({ status: 'error', message: 'First name, last name, email, and password are required.' }, { status: 400 });
    }
    if (firstName.length > 50 || lastName.length > 50 || email.length > 100 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return NextResponse.json({ status: 'error', message: 'Enter a valid name and email address.' }, { status: 400 });
    }
    if (password.length < 8) {
      return NextResponse.json({ status: 'error', message: 'Password must be at least 8 characters.' }, { status: 400 });
    }
    if (!isDatabaseConfigured()) {
      return NextResponse.json({ status: 'error', message: 'Registration is unavailable until the PostgreSQL database is configured.' }, { status: 503 });
    }

    const passwordHash = await hashPassword(password);
    const result = await query(`
      INSERT INTO users (first_name, last_name, email, password, role)
      VALUES ($1, $2, $3, $4, 'user')
      RETURNING id, first_name, last_name, email, phone, role, created_at
    `, [firstName, lastName, email, passwordHash]);
    const user = result.rows[0];
    const sessionToken = await createUserSession(user.id);

    const response = NextResponse.json({ status: 'success', user });
    response.headers.set('Set-Cookie', createSessionCookie(sessionToken));
    return response;
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23505') {
      return NextResponse.json({ status: 'error', message: 'An account with this email already exists.' }, { status: 409 });
    }
    console.error('Customer registration failed:', error);
    return NextResponse.json({ status: 'error', message: 'Unable to create your account right now.' }, { status: 500 });
  }
}
