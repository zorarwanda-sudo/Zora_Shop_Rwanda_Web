import { NextResponse } from 'next/server';
import { getCategories, saveCategory, deleteCategory } from '@backend/db';

export async function GET() {
  try {
    const categories = await getCategories();
    return NextResponse.json(
      { status: 'success', categories },
      { headers: { 'Cache-Control': 'public, s-maxage=60, stale-while-revalidate=180' } }
    );
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (!body.name) {
      return NextResponse.json({ status: 'error', message: 'Category name is required' }, { status: 400 });
    }
    const cat = await saveCategory(body);
    return NextResponse.json({ status: 'success', category: cat });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const id = searchParams.get('id');
    if (!id) {
      return NextResponse.json({ status: 'error', message: 'Category ID is required' }, { status: 400 });
    }
    await deleteCategory(Number(id));
    return NextResponse.json({ status: 'success', message: 'Category deleted' });
  } catch (err: any) {
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
