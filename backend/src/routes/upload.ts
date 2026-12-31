import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import { query } from '../db/postgres';
import { getSessionUser } from '../utils/sessions';
import {
  BACKEND_UPLOADS_DIR,
  FRONTEND_UPLOADS_DIR,
  buildUploadBaseSlug,
  resolveUniqueUploadFilename,
  saveUploadedFile,
  deleteUnreferencedUploads,
} from '../utils/uploads';

const router = Router();

const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.avif', '.bmp',
]);

async function syncUploadsToFrontend() {
  if (process.env.VERCEL) return;
  try {
    if (!fs.existsSync(BACKEND_UPLOADS_DIR)) return;
    await fs.promises.mkdir(FRONTEND_UPLOADS_DIR, { recursive: true });
    const entries = await fs.promises.readdir(BACKEND_UPLOADS_DIR, { withFileTypes: true });
    await Promise.all(
      entries
        .filter(entry => entry.isFile())
        .map(entry =>
          fs.promises.copyFile(
            path.join(BACKEND_UPLOADS_DIR, entry.name),
            path.join(FRONTEND_UPLOADS_DIR, entry.name)
          )
        )
    );
  } catch (error) {
    const code = (error as NodeJS.ErrnoException)?.code;
    if (code === 'EROFS' || code === 'EACCES' || code === 'EPERM') return;
    console.warn('Unable to synchronize backend uploads to frontend:', error);
  }
}

// Keep local dev frontend copies aligned with backend/public/uploads (no-op on Vercel).
void syncUploadsToFrontend();

function detectProfileImage(buffer: Buffer) {
  if (buffer.length >= 3 && buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return { extension: 'jpg', mimeType: 'image/jpeg' };
  }
  if (buffer.length >= 8 && buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return { extension: 'png', mimeType: 'image/png' };
  }
  if (buffer.length >= 6 && ['GIF87a', 'GIF89a'].includes(buffer.toString('ascii', 0, 6))) {
    return { extension: 'gif', mimeType: 'image/gif' };
  }
  if (
    buffer.length >= 12 &&
    buffer.toString('ascii', 0, 4) === 'RIFF' &&
    buffer.toString('ascii', 8, 12) === 'WEBP'
  ) {
    return { extension: 'webp', mimeType: 'image/webp' };
  }
  return null;
}

function extensionForUpload(file: Express.Multer.File): string {
  const detected = detectProfileImage(file.buffer);
  if (detected) return `.${detected.extension}`;
  const rawExt = path.extname(file.originalname || '').toLowerCase();
  if (ALLOWED_UPLOAD_EXTENSIONS.has(rawExt)) return rawExt;
  const mime = String(file.mimetype || '').toLowerCase();
  if (mime === 'image/png') return '.png';
  if (mime === 'image/webp') return '.webp';
  if (mime === 'image/gif') return '.gif';
  if (mime === 'image/avif') return '.avif';
  if (mime === 'image/bmp') return '.bmp';
  return '.jpg';
}

const profilePictureUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 2 },
}).single('profile_picture');

// Use memoryStorage so uploads work reliably on read-only serverless filesystems (e.g. Vercel).
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit per file
  fileFilter: (_req, file, cb) => {
    const rawExt = path.extname(file.originalname || '').toLowerCase();
    const isImageMime = typeof file.mimetype === 'string' && file.mimetype.startsWith('image/');
    if (isImageMime || ALLOWED_UPLOAD_EXTENSIONS.has(rawExt)) {
      cb(null, true);
      return;
    }
    cb(new Error(`Unsupported file type: ${file.originalname || file.mimetype}. Please upload an image file.`));
  },
});

const cpUpload = upload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'files', maxCount: 10 },
]);

// POST /api/upload/profile-picture
router.post('/profile-picture', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || user.role !== 'user') {
      return res.status(401).json({ status: 'error', message: 'Sign in to update your profile picture.' });
    }

    profilePictureUpload(req, res, async (uploadError) => {
      if (uploadError) {
        return res.status(400).json({
          status: 'error',
          message: uploadError instanceof multer.MulterError && uploadError.code === 'LIMIT_FILE_SIZE'
            ? 'Profile pictures must be 5 MB or smaller.'
            : 'Unable to upload this profile picture.',
        });
      }

      const file = req.file;
      if (!file) {
        return res.status(400).json({ status: 'error', message: 'Choose a profile picture to upload.' });
      }

      const image = detectProfileImage(file.buffer);
      if (!image || image.mimeType !== file.mimetype) {
        return res.status(400).json({
          status: 'error',
          message: 'Choose a valid JPEG, PNG, GIF, or WebP image.',
        });
      }

      const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || `user-${user.id}`;
      const baseSlug = buildUploadBaseSlug({
        action: 'profile',
        label: `${fullName}-${user.id}`,
        originalName: file.originalname,
      });
      const filename = await resolveUniqueUploadFilename(baseSlug, `.${image.extension}`);

      try {
        await saveUploadedFile({
          filename,
          originalName: file.originalname,
          mimeType: image.mimeType,
          buffer: file.buffer,
        });

        const previous = await query(
          "SELECT profile_picture FROM users WHERE id = $1 AND role = 'user'",
          [user.id]
        );
        if (!previous.rows[0]) {
          await deleteUnreferencedUploads([filename]);
          return res.status(404).json({ status: 'error', message: 'Your account could not be found.' });
        }

        const updated = await query(`
          UPDATE users
          SET profile_picture = $1
          WHERE id = $2 AND role = 'user'
          RETURNING id, first_name, last_name, email, phone, role, profile_picture, created_at
        `, [filename, user.id]);
        if (!updated.rows[0]) {
          await deleteUnreferencedUploads([filename]);
          return res.status(404).json({ status: 'error', message: 'Your account could not be found.' });
        }

        const oldPic = previous.rows[0].profile_picture;
        if (oldPic && oldPic !== filename) {
          void deleteUnreferencedUploads([oldPic]).catch(err =>
            console.error('Old profile picture cleanup failed:', err)
          );
        }

        return res.json({
          status: 'success',
          user: updated.rows[0],
          filename,
          url: `/uploads/${filename}`,
        });
      } catch (error) {
        void deleteUnreferencedUploads([filename]).catch(() => {});
        console.error('Profile picture update failed:', error);
        return res.status(500).json({ status: 'error', message: 'Unable to update your profile picture right now.' });
      }
    });
  } catch (error) {
    console.error('Profile picture upload failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to upload your profile picture right now.' });
  }
});

// POST /api/upload
router.post('/', (req: Request, res: Response) => {
  cpUpload(req, res, async (err) => {
    if (err) {
      console.error('File upload error:', err);
      let message = err.message || 'File upload failed.';
      if (err instanceof multer.MulterError) {
        if (err.code === 'LIMIT_FILE_SIZE') {
          message = 'Each image must be 10 MB or smaller.';
        } else if (err.code === 'LIMIT_UNEXPECTED_FILE' || err.code === 'LIMIT_FILE_COUNT') {
          message = 'Too many images uploaded in one request (maximum 10 per batch).';
        }
      }
      return res.status(400).json({ status: 'error', message });
    }

    const fileMap = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    const incomingFiles: Express.Multer.File[] = [
      ...(fileMap?.['file'] || []),
      ...(fileMap?.['files'] || []),
    ];

    if (incomingFiles.length === 0) {
      return res.status(400).json({ status: 'error', message: 'No files provided' });
    }

    const action = req.body?.action ?? req.query?.action;
    const label =
      req.body?.label ??
      req.body?.name ??
      req.body?.product_name ??
      req.body?.category_name ??
      req.body?.order_number ??
      req.query?.label ??
      req.query?.name;
    const variant = req.body?.variant ?? req.body?.color_name ?? req.query?.variant;

    try {
      const reserved = new Set<string>();
      const uploadedFilenames: string[] = [];

      for (const file of incomingFiles) {
        const ext = extensionForUpload(file);
        const baseSlug = buildUploadBaseSlug({
          action,
          label,
          variant,
          originalName: file.originalname,
        });
        const filename = await resolveUniqueUploadFilename(baseSlug, ext, reserved);
        await saveUploadedFile({
          filename,
          originalName: file.originalname,
          mimeType: file.mimetype || `image/${ext.replace('.', '')}`,
          buffer: file.buffer,
        });
        uploadedFilenames.push(filename);
      }

      const primary = uploadedFilenames[0] || 'default_product.jpg';
      return res.json({
        status: 'success',
        filename: primary,
        filenames: uploadedFilenames,
        urls: uploadedFilenames.map(f => `/uploads/${f}`),
        primary,
      });
    } catch (saveError: any) {
      console.error('Upload save failed:', saveError);
      return res.status(500).json({
        status: 'error',
        message: saveError?.message || 'Unable to save uploaded image.',
      });
    }
  });
});

export default router;
