import path from 'path';
import fs from 'fs';
import { query, isDatabaseConfigured } from '../db/postgres';

export const BACKEND_UPLOADS_DIR = path.resolve(__dirname, '../../public/uploads');
export const FRONTEND_UPLOADS_DIR = path.resolve(__dirname, '../../../frontend/public/uploads');

const PROTECTED_FILES = new Set([
  'logo.png',
  'default_product.jpg',
  'icon.png',
  'favicon.ico',
  'favicon.png',
  'favicon-48.png',
  'favicon-96.png',
  'apple-touch-icon.png',
  'placeholder.jpg',
  'placeholder.png',
]);

export function normalizeUploadFilename(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^(https?:)?\/\//i.test(trimmed) || trimmed.startsWith('data:')) return null;

  const cleaned = trimmed
    .split('?')[0]
    .split('#')[0]
    .replace(/\\/g, '/')
    .replace(/^\/+/, '')
    .replace(/^uploads\/+/i, '');

  if (!cleaned || cleaned.includes('..') || cleaned.includes('/')) return null;

  const filename = path.basename(cleaned);
  if (!filename || filename === '.' || filename === '..') return null;

  const lower = filename.toLowerCase();
  if (PROTECTED_FILES.has(lower)) return null;
  if (lower.startsWith('favicon') || lower.startsWith('apple-touch-icon') || lower.startsWith('site-bg')) {
    return null;
  }

  return filename;
}

export function extractImagesFromObject(obj: unknown): string[] {
  if (!obj) return [];
  let parsed: any = obj;
  if (typeof obj === 'string') {
    try {
      parsed = JSON.parse(obj);
    } catch {
      return [];
    }
  }
  if (!parsed || typeof parsed !== 'object') return [];

  const found = new Set<string>();
  const add = (val: unknown) => {
    const fn = normalizeUploadFilename(val);
    if (fn) found.add(fn);
  };

  const scan = (node: any) => {
    if (!node || typeof node !== 'object') return;
    add(node.image);
    add(node.image_path);
    add(node.profile_picture);
    add(node.banner_image);
    if (Array.isArray(node.gallery_images)) node.gallery_images.forEach(add);
    if (Array.isArray(node.colors)) node.colors.forEach((c: any) => add(c?.image_path));
    if (Array.isArray(node.images)) node.images.forEach((img: any) => add(typeof img === 'string' ? img : img?.image_path));
    if (node.product) scan(node.product);
    if (node.category) scan(node.category);
  };

  scan(parsed);
  return Array.from(found);
}

async function isImageStillReferenced(filename: string): Promise<boolean> {
  if (!isDatabaseConfigured()) return false;
  const pattern = `%${filename}%`;
  const [prodRes, imgRes, catRes, userRes, trashRes] = await Promise.all([
    query(`SELECT 1 FROM products WHERE image = $1 OR image = $2 OR image = $3 LIMIT 1`, [
      filename,
      `/uploads/${filename}`,
      `uploads/${filename}`,
    ]),
    query(`SELECT 1 FROM product_images WHERE image_path = $1 OR image_path = $2 OR image_path = $3 LIMIT 1`, [
      filename,
      `/uploads/${filename}`,
      `uploads/${filename}`,
    ]),
    query(`SELECT 1 FROM categories WHERE image = $1 OR image = $2 OR image = $3 LIMIT 1`, [
      filename,
      `/uploads/${filename}`,
      `uploads/${filename}`,
    ]),
    query(`SELECT 1 FROM users WHERE profile_picture = $1 LIMIT 1`, [filename]),
    query(`SELECT 1 FROM trash WHERE payload LIKE $1 LIMIT 1`, [pattern]),
  ]);

  return Boolean(
    prodRes.rows[0]
    || imgRes.rows[0]
    || catRes.rows[0]
    || userRes.rows[0]
    || trashRes.rows[0]
  );
}

async function unlinkFromDir(dir: string, filename: string): Promise<boolean> {
  const resolved = path.resolve(dir, filename);
  const safePrefix = dir.endsWith(path.sep) ? dir : dir + path.sep;
  if (!resolved.startsWith(safePrefix)) return false;

  try {
    await fs.promises.unlink(resolved);
    return true;
  } catch (err) {
    if ((err as NodeJS.ErrnoException).code === 'ENOENT') return false;
    console.error(`Unable to delete upload file ${resolved}:`, err);
    return false;
  }
}

/**
 * Safely deletes uploaded image files from BOTH backend/public/uploads and
 * frontend/public/uploads once no DB row (or trash backup) references them.
 */
export async function deleteUnreferencedUploads(rawImages: unknown[]): Promise<{
  deleted: string[];
  skipped: string[];
}> {
  const unique = new Set<string>();
  for (const item of rawImages) {
    const fn = normalizeUploadFilename(item);
    if (fn) unique.add(fn);
  }

  const deleted: string[] = [];
  const skipped: string[] = [];

  for (const filename of unique) {
    try {
      const stillUsed = await isImageStillReferenced(filename);
      if (stillUsed) {
        skipped.push(filename);
        continue;
      }

      const [removedBackend, removedFrontend] = await Promise.all([
        unlinkFromDir(BACKEND_UPLOADS_DIR, filename),
        unlinkFromDir(FRONTEND_UPLOADS_DIR, filename),
      ]);

      if (removedBackend || removedFrontend) {
        deleted.push(filename);
      } else {
        skipped.push(filename);
      }
    } catch (err) {
      console.error(`Upload cleanup failed for ${filename}:`, err);
      skipped.push(filename);
    }
  }

  return { deleted, skipped };
}
