import { Router, Request, Response } from 'express';
import {
  getAdminStats,
  getStoreSettings,
  updateStoreSettings,
  emptyTrash,
  restoreOrder,
  permanentDeleteOrder,
  restoreAllOrders,
  bulkRestoreOrders,
  bulkPermanentDeleteOrders,
  getTrashStats,
  getOrders,
} from '../db/db';
import {
  pgGetSupportTickets,
  pgGetPayments,
  pgGetUsers,
  pgGetAdminNotifications,
} from '../db/postgres-db';
import { isDatabaseConfigured, testConnection, query } from '../db/postgres';
import { withCache } from '../db/cache';
import { SEED_USERS } from '../data/seed';
import { attachUser, requireRole } from '../middleware/auth';

const router = Router();

// Store settings are used by the public storefront for its branding and
// announcement banner. Only their management operation below is restricted.
router.get('/settings', async (req: Request, res: Response) => {
  try {
    const settings = await getStoreSettings();
    return res.json({ status: 'success', settings });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// All remaining admin data must never be exposed merely because a caller
// knows the API URL. Attaching the current session once keeps checks uniform.
router.use(attachUser);
router.use(requireRole(['admin', 'store_manager']));

// GET /api/admin/stats
router.get('/stats', async (req: Request, res: Response) => {
  try {
    const stats = await withCache('admin_stats', 15, () => getAdminStats());
    res.setHeader('Cache-Control', 'public, s-maxage=15, stale-while-revalidate=30');
    return res.json({ status: 'success', stats });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// PUT /api/admin/settings
router.put('/settings', async (req: Request, res: Response) => {
  try {
    const body = req.body;
    const updated = await updateStoreSettings(body);
    return res.json({ status: 'success', settings: updated });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/admin/db-status
router.get('/db-status', async (req: Request, res: Response) => {
  const configured = isDatabaseConfigured();
  if (!configured) {
    return res.json({
      status: 'fallback',
      database: 'local_json',
      message: 'PostgreSQL is not configured. Falling back to local data/store.json.',
      instructions: 'Set DATABASE_URL in .env to activate PostgreSQL.',
    });
  }

  const test = await testConnection();
  if (!test.ok) {
    return res.status(500).json({
      status: 'error',
      database: 'postgresql_failed',
      message: `${test.message} Database requests will fail until the PostgreSQL connection is restored.`,
    });
  }

  try {
    const tablesRes = await query(`
      SELECT table_name 
      FROM information_schema.tables 
      WHERE table_schema = 'public'
    `);
    const tables = tablesRes.rows.map(r => r.table_name);

    return res.json({
      status: 'connected',
      database: 'postgresql',
      connection: test.message,
      tablesCount: tables.length,
      tables,
    });
  } catch (err: any) {
    return res.status(500).json({
      status: 'error',
      database: 'postgresql_failed',
      connection: test.message,
      error: err.message,
    });
  }
});

// GET /api/admin/support
router.get('/support', async (req: Request, res: Response) => {
  try {
    if (isDatabaseConfigured()) {
      const tickets = await pgGetSupportTickets();
      return res.json({ status: 'success', tickets });
    }
    return res.json({ status: 'success', tickets: [] });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/admin/payments
router.get('/payments', async (req: Request, res: Response) => {
  try {
    if (isDatabaseConfigured()) {
      const payments = await pgGetPayments();
      return res.json({ status: 'success', payments });
    }
    return res.json({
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
          customer_name: 'Jabo victor',
        },
      ],
    });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/admin/roles
router.get('/roles', async (req: Request, res: Response) => {
  try {
    if (isDatabaseConfigured()) {
      const users = await pgGetUsers();
      return res.json({ status: 'success', users });
    }
    return res.json({ status: 'success', users: SEED_USERS });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/admin/notifications
router.get('/notifications', async (req: Request, res: Response) => {
  try {
    if (isDatabaseConfigured()) {
      const notifications = await pgGetAdminNotifications();
      return res.json({ status: 'success', notifications });
    }
    return res.json({
      status: 'success',
      notifications: [
        {
          id: 1,
          message: 'Welcome to ZORA Admin Dashboard.',
          link: '/admin',
          is_read: true,
          created_at: new Date().toISOString(),
        },
      ],
    });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/admin/trash
router.get('/trash', async (req: Request, res: Response) => {
  try {
    const search = (req.query.search as string) || undefined;
    const status = (req.query.status as string) || undefined;

    const [allOrders, stats] = await Promise.all([
      getOrders({ isTrash: true, search, status }),
      getTrashStats(),
    ]);

    return res.json({
      status: 'success',
      items: allOrders,
      stats,
    });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/admin/trash
router.post('/trash', async (req: Request, res: Response) => {
  try {
    const { action, id, ids } = req.body;

    if (!action) {
      return res.status(400).json({ status: 'error', message: 'Action is required' });
    }

    if (action === 'restore' && id) {
      const ok = await restoreOrder(Number(id));
      return res.json({ status: 'success', restored: ok });
    }

    if (action === 'permanent_delete' && id) {
      const ok = await permanentDeleteOrder(Number(id));
      return res.json({ status: 'success', deleted: ok });
    }

    if (action === 'restore_all') {
      const count = await restoreAllOrders();
      return res.json({ status: 'success', count, message: `Restored ${count} orders` });
    }

    if (action === 'bulk_restore' && Array.isArray(ids)) {
      const count = await bulkRestoreOrders(ids.map(Number));
      return res.json({ status: 'success', count, message: `Restored ${count} orders` });
    }

    if (action === 'bulk_permanent_delete' && Array.isArray(ids)) {
      const count = await bulkPermanentDeleteOrders(ids.map(Number));
      return res.json({ status: 'success', count, message: `Permanently deleted ${count} orders` });
    }

    return res.status(400).json({ status: 'error', message: 'Invalid action or parameters' });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/admin/trash
router.delete('/trash', async (req: Request, res: Response) => {
  try {
    const deletedCount = await emptyTrash();
    return res.json({ status: 'success', message: `Purged ${deletedCount} items from trash.` });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

export default router;
