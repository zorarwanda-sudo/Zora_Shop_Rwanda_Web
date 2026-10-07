import { NextResponse } from 'next/server';
import { getCoupons, validateCoupon, saveCoupon, deleteCoupon } from '@backend/db';

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const code = searchParams.get('code');
    const subtotal = searchParams.get('subtotal') ? Number(searchParams.get('subtotal')) : 0;

    if (code) {
      const result = await validateCoupon(code, subtotal);
      return NextResponse.json(result);
    }

    const coupons = await getCoupons();
    return NextResponse.json({ status: 'success', coupons });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.code || !body.discount_value) {
      return NextResponse.json({ status: 'error', message: 'Code and discount value required' }, { status: 400 });
    }
    const coupon = await saveCoupon(body);
    return NextResponse.json({ status: 'success', coupon });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ status: 'error', message: 'Coupon ID required' }, { status: 400 });
    }
    await deleteCoupon(Number(id));
    return NextResponse.json({ status: 'success', message: 'Coupon deleted' });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
