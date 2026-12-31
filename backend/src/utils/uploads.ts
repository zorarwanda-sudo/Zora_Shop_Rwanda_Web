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

let uploadedFilesTableReady = false;

export async function ensureUploadedFilesTable(): Promise<void> {
  if (!isDatabaseConfigured() || uploadedFilesTableReady) return;
  await query(`
    CREATE TABLE IF NOT EXISTS uploaded_files (
      filename VARCHAR(255) PRIMARY KEY,
      original_name VARCHAR(255),
      mime_type VARCHAR(120) NOT NULL,
      data BYTEA NOT NULL,
      size_bytes INTEGER NOT NULL,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
    )
  `);
  uploadedFilesTableReady = true;
}

export function slugifyUploadPart(raw: unknown, maxLen = 70): string {
  if (typeof raw !== 'string') return '';
  return raw
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, maxLen)
    .replace(/-+$/g, '');
}

export function buildUploadBaseSlug(opts: {
  action?: unknown;
  label?: unknown;
  variant?: unknown;
  originalName?: unknown;
}): string {
  const action = slugifyUploadPart(opts.action, 32);
  const label = slugifyUploadPart(opts.label, 70);
  const variant = slugifyUploadPart(opts.variant, 32);
  const rawOriginal = typeof opts.originalName === 'string'
    ? path.basename(opts.originalName, path.extname(opts.originalName))
    : '';
  const origSlug = slugifyUploadPart(rawOriginal, 60) || 'image';

  if (action === 'product-variant' || action === 'product_variant') {
    const parts = [label || origSlug, variant].filter(Boolean);
    return parts.join('-').slice(0, 110).replace(/-+$/g, '') || origSlug;
  }
  if (action === 'product-gallery' || action === 'product_gallery') {
    const base = label || origSlug;
    return `${base}-gallery`.slice(0, 110).replace(/-+$/g, '');
  }
  if (action === 'product') {
    return (label || origSlug).slice(0, 110).replace(/-+$/g, '');
  }
  if (action === 'category') {
    const base = label || origSlug;
    return (base.startsWith('category-') ? base : `category-${base}`).slice(0, 110).replace(/-+$/g, '');
  }
  if (action === 'delivery-proof' || action === 'delivery_proof') {
    const base = label || origSlug;
    return (base.startsWith('delivery-proof-') ? base : `delivery-proof-${base}`).slice(0, 110).replace(/-+$/g, '');
  }
  if (action === 'profile') {
    const base = label || origSlug;
    return (base.startsWith('profile-') ? base : `profile-${base}`).slice(0, 110).replace(/-+$/g, '');
  }
  if (action === 'logo') {
    return label ? `site-${label}` : 'site-logo';
  }
  if (action === 'appearance' || action === 'banner' || action === 'background') {
    return label ? `site-${label}` : 'site-appearance';
  }
  if (label && action) {
    return `${action}-${label}`.slice(0, 110).replace(/-+$/g, '');
  }
  if (label) {
    return label.slice(0, 110).replace(/-+$/g, '');
  }
  if (action) {
    return `${action}-${origSlug}`.slice(0, 110).replace(/-+$/g, '');
  }
  return origSlug;
}

function isReadOnlyFsError(err: unknown): boolean {
  const code = (err as NodeJS.ErrnoException)?.code;
  return code === 'EROFS' || code === 'EACCES' || code === 'EPERM';
}

async function fileExistsInStore(filename: string): Promise<boolean> {
  if (fs.existsSync(path.join(BACKEND_UPLOADS_DIR, filename))) return true;
  if (isDatabaseConfigured()) {
    await ensureUploadedFilesTable();
    const res = await query('SELECT 1 FROM uploaded_files WHERE filename = $1 LIMIT 1', [filename]);
    if (res.rows[0]) return true;
  }
  return false;
}

export async function resolveUniqueUploadFilename(
  baseSlug: string,
  ext: string,
  reserved: Set<string> = new Set()
): Promise<string> {
  const cleanExt = (ext.startsWith('.') ? ext : `.${ext}`).toLowerCase();
  const cleanBase = slugifyUploadPart(baseSlug, 110) || 'image';

  for (let i = 1; i <= 999; i++) {
    const candidate = i === 1 ? `${cleanBase}${cleanExt}` : `${cleanBase}-${i}${cleanExt}`;
    if (reserved.has(candidate)) continue;
    if (!(await fileExistsInStore(candidate))) {
      reserved.add(candidate);
      return candidate;
    }
  }

  const fallback = `${cleanBase}-${Date.now()}${cleanExt}`;
  reserved.add(fallback);
  return fallback;
}

export async function saveUploadedFile(params: {
  filename: string;
  originalName?: string;
  mimeType: string;
  buffer: Buffer;
}): Promise<{ storedInDb: boolean; storedOnDisk: boolean }> {
  const { filename, originalName, mimeType, buffer } = params;
  let storedInDb = false;
  let storedOnDisk = false;

  if (isDatabaseConfigured()) {
    await ensureUploadedFilesTable();
    await query(
      `INSERT INTO uploaded_files (filename, original_name, mime_type, data, size_bytes, created_at)
       VALUES ($1, $2, $3, $4, $5, NOW())
       ON CONFLICT (filename) DO UPDATE
         SET original_name = EXCLUDED.original_name,
             mime_type = EXCLUDED.mime_type,
             data = EXCLUDED.data,
             size_bytes = EXCLUDED.size_bytes,
             created_at = NOW()`,
      [filename, (originalName || filename).slice(0, 255), mimeType || 'application/octet-stream', buffer, buffer.length]
    );
    storedInDb = true;
  }

  // Also mirror to local folders when running on a writable filesystem (skipped safely on Vercel/read-only FS)
  if (!process.env.VERCEL) {
    try {
      await fs.promises.mkdir(BACKEND_UPLOADS_DIR, { recursive: true });
      await fs.promises.writeFile(path.join(BACKEND_UPLOADS_DIR, filename), buffer);
      storedOnDisk = true;
      try {
        await fs.promises.mkdir(FRONTEND_UPLOADS_DIR, { recursive: true });
        await fs.promises.writeFile(path.join(FRONTEND_UPLOADS_DIR, filename), buffer);
      } catch (feErr) {
        if (!isReadOnlyFsError(feErr)) {
          console.warn(`Unable to sync upload ${filename} to frontend/public/uploads:`, feErr);
        }
      }
    } catch (diskErr) {
      if (!isReadOnlyFsError(diskErr)) {
        console.warn(`Unable to write upload ${filename} to disk:`, diskErr);
      }
    }
  }

  if (!storedInDb && !storedOnDisk) {
    throw new Error('Unable to persist uploaded image (no writable storage available).');
  }

  return { storedInDb, storedOnDisk };
}

export async function getUploadedFileFromDb(rawFilename: string): Promise<{
  filename: string;
  mime_type: string;
  data: Buffer;
  size_bytes: number;
  created_at: Date;
} | null> {
  if (!isDatabaseConfigured()) return null;
  const cleaned = path.basename(rawFilename || '');
  if (!cleaned || cleaned === '.' || cleaned === '..' || cleaned.includes('..') || cleaned.includes('/')) {
    return null;
  }
  await ensureUploadedFilesTable();
  const res = await query(
    'SELECT filename, mime_type, data, size_bytes, created_at FROM uploaded_files WHERE filename = $1 LIMIT 1',
    [cleaned]
  );
  return res.rows[0] || null;
}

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
    const code = (err as NodeJS.ErrnoException).code;
    if (code === 'ENOENT' || code === 'EROFS' || code === 'EACCES' || code === 'EPERM') return false;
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

      let removedDb = false;
      if (isDatabaseConfigured()) {
        await ensureUploadedFilesTable();
        const dbDel = await query('DELETE FROM uploaded_files WHERE filename = $1', [filename]);
        removedDb = (dbDel.rowCount ?? 0) > 0;
      }

      if (removedBackend || removedFrontend || removedDb) {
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
