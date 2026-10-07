import { NextResponse } from 'next/server';
import { isDatabaseConfigured } from '@backend/postgres';
import { pgGetPayments } from '@backend/postgres-db';

export async function GET() {
  try {
    if (isDatabaseConfigured()) {
      const payments = await pgGetPayments();
      return NextResponse.json({ status: 'success', payments });
    }
    return NextResponse.json({
      status: 'success',
      payments: [
        {
          id: 1,
          order_id: 33,
          order_number: 'Ord-797-1235',
          amount: 22000,
          payment_method: 'Momo Pay',
          transaction_id: 'TXN-000033',
          status: 'Paid',
          created_at: new Date().toISOString(),
          customer_name: 'Jabo victor'
        }
      ]
    });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
