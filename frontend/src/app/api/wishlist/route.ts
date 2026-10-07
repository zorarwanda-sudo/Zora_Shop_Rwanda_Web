import { NextResponse } from 'next/server';
import { query } from '@backend/postgres';
import { getSessionUser } from '@backend/sessions';

export async function GET(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ status: 'error', message: 'Sign in to view your wishlist.' }, { status: 401 });

    const result = await query<{ product_id: number }>(
      'SELECT product_id FROM wishlist WHERE user_id = $1 ORDER BY created_at DESC',
      [user.id]
    );
    return NextResponse.json({ status: 'success', productIds: result.rows.map(row => row.product_id) });
  } catch (error) {
    console.error('Wishlist lookup failed:', error);
    return NextResponse.json({ status: 'error', message: 'Unable to load your wishlist.' }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const user = await getSessionUser(request);
    if (!user) return NextResponse.json({ status: 'error', message: 'Sign in to update your wishlist.' }, { status: 401 });

    const body = await request.json();
    const productId = Number(body.product_id);
    if (!Number.isSafeInteger(productId) || productId <= 0) {
      return NextResponse.json({ status: 'error', message: 'A valid product is required.' }, { status: 400 });
    }
    if (typeof body.is_wishlisted !== 'boolean') {
      return NextResponse.json({ status: 'error', message: 'Wishlist state is required.' }, { status: 400 });
    }

    if (body.is_wishlisted) {
      await query(
        'INSERT INTO wishlist (user_id, product_id) VALUES ($1, $2) ON CONFLICT (user_id, product_id) DO NOTHING',
        [user.id, productId]
      );
    } else {
      await query('DELETE FROM wishlist WHERE user_id = $1 AND product_id = $2', [user.id, productId]);
    }

    return NextResponse.json({ status: 'success', isWishlisted: body.is_wishlisted });
  } catch (error) {
    if (typeof error === 'object' && error !== null && 'code' in error && error.code === '23503') {
      return NextResponse.json({ status: 'error', message: 'That product is no longer available.' }, { status: 404 });
    }
    console.error('Wishlist update failed:', error);
    return NextResponse.json({ status: 'error', message: 'Unable to update your wishlist.' }, { status: 500 });
  }
}
