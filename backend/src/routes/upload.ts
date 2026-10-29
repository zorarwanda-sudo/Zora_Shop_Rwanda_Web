import { Router, Request, Response } from 'express';
import multer from 'multer';
import path from 'path';
import fs from 'fs';

const router = Router();

// The API owns uploaded files. Keeping them here makes the backend portable for
// the web frontend, a mobile app, or any other API consumer.
const uploadsDir = path.resolve(__dirname, '../../public/uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadsDir);
  },
  filename: (req, file, cb) => {
    const ext = path.extname(file.originalname) || '.jpg';
    const safeName = `${Date.now()}_${Math.floor(1000 + Math.random() * 9000)}${ext}`;
    cb(null, safeName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB limit
});

// Support both 'file' and 'files' fields
const cpUpload = upload.fields([
  { name: 'file', maxCount: 1 },
  { name: 'files', maxCount: 10 },
]);

// POST /api/upload
router.post('/', (req: Request, res: Response) => {
  cpUpload(req, res, (err) => {
    if (err) {
      console.error('File upload error:', err);
      return res.status(400).json({ status: 'error', message: err.message });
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

    return res.json({
      status: 'success',
      filenames: uploadedFilenames,
      urls: uploadedFilenames.map(f => `/uploads/${f}`),
      primary: uploadedFilenames[0] || 'default_product.jpg',
    });
  });
});

export default router;
