import { NextResponse } from 'next/server';
import { pgGetProductColors, pgAddProductColor, pgDeleteProductColor } from '@backend/postgres-db';

export async function GET(request: Request, { params }: { params: { id: string } }) {
  try {
    const colors = await pgGetProductColors(Number(params.id));
    return NextResponse.json({ status: 'success', colors });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function POST(request: Request, { params }: { params: { id: string } }) {
  try {
    const body = await request.json();
    const { color_name, image_path, price } = body;

    if (!color_name || !image_path) {
      return NextResponse.json(
        { status: 'error', message: 'Color name and image are required.' },
        { status: 400 }
      );
    }

    const created = await pgAddProductColor(
      Number(params.id),
      color_name,
      image_path,
      price ? Number(price) : undefined
    );

    return NextResponse.json({ status: 'success', color: created });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const imageId = searchParams.get('imageId');

    if (!imageId) {
      return NextResponse.json({ status: 'error', message: 'Image ID is required' }, { status: 400 });
    }

    const success = await pgDeleteProductColor(Number(imageId));
    return NextResponse.json({ status: 'success', deleted: success });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
