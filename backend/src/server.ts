import express, { Request, Response, NextFunction } from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import dotenv from 'dotenv';
import path from 'path';
import fs from 'fs';

// Routes
import authRouter from './routes/auth';
import productsRouter from './routes/products';
import categoriesRouter from './routes/categories';
import ordersRouter from './routes/orders';
import couponsRouter from './routes/coupons';
import promotionsRouter from './routes/promotions';
import deliveryMethodsRouter from './routes/deliveryMethods';
import ridersRouter from './routes/riders';
import locationsRouter from './routes/locations';
import wishlistRouter from './routes/wishlist';
import notificationsRouter from './routes/notifications';
import uploadRouter from './routes/upload';
import adminRouter from './routes/admin';
import supportRouter from './routes/support';
import streetsRouter from './routes/streets';
import pagesRouter from './routes/pages';
import appRouter, { legacyApiAppHandler } from './routes/app';
import { getStoreSettings } from './db/db';
import { query } from './db/postgres';
import { getUploadedFileFromDb } from './utils/uploads';

dotenv.config();

if (!process.env.DATABASE_URL) {
  throw new Error(
    'DATABASE_URL is required. Add your Neon PostgreSQL connection string to backend/.env before starting the API.'
  );
}

const app = express();
const PORT = process.env.PORT || 5000;

// Allowed CORS origins
const normalizeOrigin = (url: string) => url.trim().replace(/\/+$/, '');
const allowedOrigins = Array.from(new Set([
  'https://zora-shop-rwanda-web-frontend.vercel.app',
  'http://localhost:3000',
  'http://127.0.0.1:3000',
  'http://localhost:3001',
  'http://127.0.0.1:3001',
  ...(process.env.FRONTEND_URL ? process.env.FRONTEND_URL.split(',').map(normalizeOrigin).filter(Boolean) : []),
]));

app.use(cors({
  origin: (origin, callback) => {
    // allow requests with no origin (like mobile apps, curl, server-to-server)
    if (!origin) return callback(null, true);
    if (allowedOrigins.indexOf(normalizeOrigin(origin)) !== -1 || process.env.NODE_ENV !== 'production') {
      return callback(null, true);
    }
    return callback(new Error(`Origin not allowed by CORS: ${origin}`));
  },
  credentials: true,
  methods: ['GET', 'POST', 'PUT', 'PATCH', 'DELETE', 'OPTIONS'],
  allowedHeaders: ['Content-Type', 'Authorization', 'Cookie'],
  exposedHeaders: ['Set-Cookie'],
}));

app.use(cookieParser());
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true, limit: '10mb' }));

// Serve static bundled uploads first, then fall back to PostgreSQL-stored uploads
// (required for persistent uploads on read-only serverless platforms like Vercel).
const uploadsDirectory = path.resolve(__dirname, '../public/uploads');
if (!process.env.VERCEL && !fs.existsSync(uploadsDirectory)) {
  try {
    fs.mkdirSync(uploadsDirectory, { recursive: true });
  } catch {
    // Ignore read-only filesystem errors in serverless environments.
  }
}
app.use('/uploads', express.static(uploadsDirectory));
app.get('/uploads/:filename', async (req: Request, res: Response) => {
  try {
    const filename = String(req.params.filename || '');
    const stored = await getUploadedFileFromDb(filename);
    if (!stored) {
      return res.status(404).json({ status: 'error', message: 'Image not found.' });
    }
    res.setHeader('Content-Type', stored.mime_type || 'application/octet-stream');
    res.setHeader('Content-Length', String(stored.data.length));
    res.setHeader('Cache-Control', 'public, max-age=31536000, immutable');
    return res.send(stored.data);
  } catch (err: any) {
    console.error('Failed to serve uploaded file from database:', err);
    return res.status(500).json({ status: 'error', message: 'Unable to load image.' });
  }
});

// Health checks
app.get('/', (req: Request, res: Response) => {
  res.json({
    status: 'success',
    service: 'Zora Shop Rwanda API',
    version: '1.0.0',
    timestamp: new Date().toISOString(),
  });
});

app.get('/health', async (_req: Request, res: Response) => {
  try {
    await query('SELECT 1');
    res.json({ status: 'ok', db: 'connected', uptime: process.uptime() });
  } catch {
    res.status(503).json({ status: 'error', db: 'disconnected', uptime: process.uptime() });
  }
});

app.get('/api/health', async (_req: Request, res: Response) => {
  try {
    await query('SELECT 1');
    res.json({ status: 'ok', db: 'connected', uptime: process.uptime() });
  } catch {
    res.status(503).json({ status: 'error', db: 'disconnected', uptime: process.uptime() });
  }
});

// Public store settings alias
app.get('/api/settings', async (_req: Request, res: Response) => {
  try {
    const settings = await getStoreSettings();
    res.json({ status: 'success', settings });
  } catch (err: any) {
    res.status(500).json({ status: 'error', message: err.message });
  }
});

// API Routes
app.use('/api/auth', authRouter);
app.use('/api/products', productsRouter);
app.use('/api/categories', categoriesRouter);
app.use('/api/orders', ordersRouter);
app.use('/api/coupons', couponsRouter);
app.use('/api/promotions', promotionsRouter);
app.use('/api/delivery-methods', deliveryMethodsRouter);
app.use('/api/riders', ridersRouter);
app.use('/api/locations', locationsRouter);
app.use('/api/wishlist', wishlistRouter);
app.use('/api/notifications', notificationsRouter);
app.use('/api/upload', uploadRouter);
app.use('/api/admin', adminRouter);
app.use('/api/support', supportRouter);
app.use('/api/streets', streetsRouter);
app.use('/api/pages', pagesRouter);
app.use('/api/app', appRouter);

// Drop-in compatibility route for mobile apps calling legacy /api_app.php?action=...
app.all('/api_app.php', legacyApiAppHandler);

// 404 handler for API routes
app.use((req: Request, res: Response) => {
  res.status(404).json({
    status: 'error',
    message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
  });
});

// Global error handler
app.use((err: any, req: Request, res: Response, next: NextFunction) => {
  console.error('Unhandled server error:', err);
  res.status(err.status || 500).json({
    status: 'error',
    message: err.message || 'Internal server error',
  });
});

app.listen(PORT, () => {
  console.log(`[ZORA Backend] Server listening on http://localhost:${PORT}`);
  console.log(`[ZORA Backend] Environment: ${process.env.NODE_ENV || 'development'}`);
});

export default app;
