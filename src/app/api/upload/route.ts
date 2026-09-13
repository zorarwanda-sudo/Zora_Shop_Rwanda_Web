import { NextResponse } from 'next/server';
import { writeFile, mkdir } from 'fs/promises';
import path from 'path';

export async function POST(request: Request) {
  try {
    const formData = await request.formData();
    const files = formData.getAll('files') as File[];
    const singleFile = formData.get('file') as File | null;

    const allFiles: File[] = [];
    if (singleFile && singleFile.size > 0) allFiles.push(singleFile);
    files.forEach((f) => {
      if (f && f.size > 0 && !allFiles.includes(f)) allFiles.push(f);
    });

    if (allFiles.length === 0) {
      return NextResponse.json({ status: 'error', message: 'No files provided' }, { status: 400 });
    }

    const uploadsDir = path.join(process.cwd(), 'public', 'uploads');
    await mkdir(uploadsDir, { recursive: true });

    const uploadedFilenames: string[] = [];

    for (const file of allFiles) {
      const bytes = await file.arrayBuffer();
      const buffer = Buffer.from(bytes);

      const ext = path.extname(file.name) || '.jpg';
      const safeName = `${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}${ext}`;
      const destPath = path.join(uploadsDir, safeName);

      await writeFile(destPath, buffer);
      uploadedFilenames.push(safeName);
    }

    return NextResponse.json({
      status: 'success',
      filenames: uploadedFilenames,
      urls: uploadedFilenames.map((f) => `/uploads/${f}`),
      primary: uploadedFilenames[0] || 'default_product.jpg',
    });
  } catch (err: any) {
    console.error('File upload error:', err);
    return NextResponse.json({ status: 'error', message: err.message }, { status: 500 });
  }
}
