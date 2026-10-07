import { NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@backend/postgres';
import { clearSessionCookie, deleteUserSession, getSessionUser } from '@backend/sessions';

export async function GET(request: Request) {
  try {
    if (!isDatabaseConfigured()) {
      return NextResponse.json({ status: 'error', message: 'Authentication is unavailable until the database is configured.' }, { status: 503 });
    }

    const user = await getSessionUser(request);
    if (!user) {
      const response = NextResponse.json({ status: 'success', user: null });
      response.headers.set('Set-Cookie', clearSessionCookie());
      return response;
    }
    return NextResponse.json({ status: 'success', user });
  } catch (error) {
    console.error('Session lookup failed:', error);
    return NextResponse.json({ status: 'error', message: 'Unable to check your sign-in session.' }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    if (isDatabaseConfigured()) await deleteUserSession(request);
    const response = NextResponse.json({ status: 'success' });
    response.headers.set('Set-Cookie', clearSessionCookie());
    return response;
  } catch (error) {
    console.error('Session logout failed:', error);
    return NextResponse.json({ status: 'error', message: 'Unable to end your sign-in session.' }, { status: 500 });
  }
}
