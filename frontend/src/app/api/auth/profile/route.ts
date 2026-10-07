import { NextResponse } from 'next/server';
import { query } from '@backend/postgres';
import { getSessionUser } from '@backend/sessions';

export async function PATCH(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) {
      return NextResponse.json({ status: 'error', message: 'Sign in to update your profile.' }, { status: 401 });
    }

    const body = await request.json();
    const firstName = typeof body.first_name === 'string' ? body.first_name.trim() : '';
    const lastName = typeof body.last_name === 'string' ? body.last_name.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    if (!firstName || !lastName || firstName.length > 50 || lastName.length > 50 || phone.length > 20) {
      return NextResponse.json({ status: 'error', message: 'Enter a valid first name, last name, and phone number.' }, { status: 400 });
    }

    const result = await query(`
      UPDATE users
      SET first_name = $1, last_name = $2, phone = NULLIF($3, '')
      WHERE id = $4
      RETURNING id, first_name, last_name, email, phone, role, created_at
    `, [firstName, lastName, phone, user.id]);
    if (!result.rows[0]) {
      return NextResponse.json({ status: 'error', message: 'Your account could not be found.' }, { status: 404 });
    }
    return NextResponse.json({ status: 'success', user: result.rows[0] });
  } catch (error) {
    console.error('Customer profile update failed:', error);
    return NextResponse.json({ status: 'error', message: 'Unable to update your profile right now.' }, { status: 500 });
  }
}
