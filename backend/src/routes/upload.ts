import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { query } from '../db/postgres';
import { getSessionUser } from '../utils/sessions';

const router = Router();

// The Next.js storefront serves application images from frontend/public/uploads.
// Backend/public/uploads remains the upload/API copy and source of truth for
// synchronizing those files into the frontend.
const uploadsDir = path.resolve(__dirname, '../../public/uploads');
const frontendUploadsDir = path.resolve(__dirname, '../../../frontend/public/uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}
if (!fs.existsSync(frontendUploadsDir)) {
  fs.mkdirSync(frontendUploadsDir, { recursive: true });
}

async function syncUploadsToFrontend() {
  await fs.promises.mkdir(frontendUploadsDir, { recursive: true });
  const entries = await fs.promises.readdir(uploadsDir, { withFileTypes: true });
  await Promise.all(entries
    .filter(entry => entry.isFile())
    .map(entry => fs.promises.copyFile(
      path.join(uploadsDir, entry.name),
      path.join(frontendUploadsDir, entry.name)
    )));
}

async function syncUploadToFrontend(filename: string) {
  await fs.promises.mkdir(frontendUploadsDir, { recursive: true });
  await fs.promises.copyFile(
    path.join(uploadsDir, filename),
    path.join(frontendUploadsDir, filename)
  );
}

// Replace matching frontend copies with the backend files on API startup.
void syncUploadsToFrontend().catch(error => {
  console.error('Unable to synchronize backend uploads to frontend:', error);
});

const profilePictureUpload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 0 },
}).single('profile_picture');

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

async function removeOldProfilePicture(filename: unknown, userId: number) {
  if (
    typeof filename !== 'string' ||
    !new RegExp(`^profile_${userId}_[a-zA-Z0-9_-]+\\.(jpg|jpeg|png|gif|webp)$`, 'i').test(filename)
  ) {
    return;
  }
  try {
    await fs.promises.unlink(path.join(uploadsDir, filename));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.error('Unable to remove old profile picture:', error);
    }
  }
  try {
    await fs.promises.unlink(path.join(frontendUploadsDir, filename));
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code !== 'ENOENT') {
      console.error('Unable to remove old frontend profile picture:', error);
    }
  }
}

const ALLOWED_UPLOAD_EXTENSIONS = new Set([
  '.jpg', '.jpeg', '.png', '.gif', '.webp', '.avif', '.bmp',
]);

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    try {
      if (!fs.existsSync(uploadsDir)) {
        fs.mkdirSync(uploadsDir, { recursive: true });
      }
      cb(null, uploadsDir);
    } catch (dirErr) {
      cb(dirErr as Error, uploadsDir);
    }
  },
  filename: (req, file, cb) => {
    const rawExt = path.extname(file.originalname || '').toLowerCase();
    const ext = ALLOWED_UPLOAD_EXTENSIONS.has(rawExt) ? rawExt : '.jpg';
    const safeName = `${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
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

// Support both 'file' and 'files' fields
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

      const filename = `profile_${user.id}_${crypto.randomBytes(16).toString('hex')}.${image.extension}`;
      const filePath = path.join(uploadsDir, filename);
      const frontendFilePath = path.join(frontendUploadsDir, filename);
      try {
        await fs.promises.writeFile(filePath, file.buffer, { flag: 'wx' });
        await fs.promises.writeFile(frontendFilePath, file.buffer, { flag: 'wx' });
        const previous = await query(
          "SELECT profile_picture FROM users WHERE id = $1 AND role = 'user'",
          [user.id]
        );
        if (!previous.rows[0]) {
          await fs.promises.unlink(filePath);
          await fs.promises.unlink(frontendFilePath);
          return res.status(404).json({ status: 'error', message: 'Your account could not be found.' });
        }

        const updated = await query(`
          UPDATE users
          SET profile_picture = $1
          WHERE id = $2 AND role = 'user'
          RETURNING id, first_name, last_name, email, phone, role, profile_picture, created_at
        `, [filename, user.id]);
        if (!updated.rows[0]) {
          await fs.promises.unlink(filePath);
          await fs.promises.unlink(frontendFilePath);
          return res.status(404).json({ status: 'error', message: 'Your account could not be found.' });
        }

        await removeOldProfilePicture(previous.rows[0].profile_picture, user.id);
        return res.json({
          status: 'success',
          user: updated.rows[0],
          filename,
          url: `/uploads/${filename}`,
        });
      } catch (error) {
        try {
          await fs.promises.unlink(filePath);
          await fs.promises.unlink(frontendFilePath);
        } catch {
          // The file may not have been created or may already have been removed.
        }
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

    const files = req.files as { [fieldname: string]: Express.Multer.File[] } | undefined;
    const uploadedFilenames: string[] = [];

    if (files) {
      if (files['file']) {
        files['file'].forEach(f => uploadedFilenames.push(f.filename));
      }
      if (files['files']) {
        files['files'].forEach(f => uploadedFilenames.push(f.filename));
      }
    }

    if (uploadedFilenames.length === 0) {
      return res.status(400).json({ status: 'error', message: 'No files provided' });
    }

    try {
      await Promise.all(uploadedFilenames.map(syncUploadToFrontend));
      return res.json({
        status: 'success',
        filenames: uploadedFilenames,
        urls: uploadedFilenames.map(f => `/uploads/${f}`),
        primary: uploadedFilenames[0] || 'default_product.jpg',
      });
    } catch (syncError) {
      console.error('Unable to synchronize uploaded files to frontend:', syncError);
      return res.status(500).json({
        status: 'error',
        message: 'The upload was saved, but could not be synchronized to the frontend.',
      });
    }
  });
});

export default router;
