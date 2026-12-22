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
  pgClearAdminNotifications,
  pgGetActivityLogs,
  pgDeleteActivityLogs,
  pgLogActivity,
  pgGetTrashTableItems,
  pgRestoreTrashTableItem,
  pgDeleteTrashTableItem,
  pgEmptyTrashSection,
  pgCreateStaff,
  pgUpdateStaff,
  pgDeleteUser,
  pgUpdateSupportTicket,
  pgDeleteSupportTicket,
  pgDeletePayment,
} from '../db/postgres-db';
import { isDatabaseConfigured, testConnection, query } from '../db/postgres';
import { withCache } from '../db/cache';
import { SEED_USERS } from '../data/seed';
import { attachUser, requireRole, AuthenticatedRequest } from '../middleware/auth';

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
router.put('/settings', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const body = req.body;
    const updated = await updateStoreSettings(body);
    if (isDatabaseConfigured()) {
      await pgLogActivity({
        actor_id: req.user?.id,
        actor_name: req.user ? `${req.user.first_name} ${req.user.last_name}` : 'Admin',
        actor_role: req.user?.role || 'admin',
        action_type: 'update_settings',
        entity_type: 'settings',
        description: `Updated store settings (${Object.keys(body || {}).slice(0, 8).join(', ')})`,
        ip_address: req.ip,
      });
    }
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

// PATCH /api/admin/support/:id
router.patch('/support/:id', async (req: Request, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Database required.' });
    }
    const status = String(req.body.status || 'Open');
    const updated = await pgUpdateSupportTicket(Number(req.params.id), status);
    if (!updated) return res.status(404).json({ status: 'error', message: 'Ticket not found.' });
    return res.json({ status: 'success', ticket: updated });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/admin/support/:id
router.delete('/support/:id', async (req: Request, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Database required.' });
    }
    const ok = await pgDeleteSupportTicket(Number(req.params.id));
    return res.json({ status: 'success', deleted: ok });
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

// DELETE /api/admin/payments/:id
router.delete('/payments/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Database required.' });
    }
    const ok = await pgDeletePayment(Number(req.params.id));
    await pgLogActivity({
      actor_id: req.user?.id,
      actor_name: req.user ? `${req.user.first_name} ${req.user.last_name}` : 'Admin',
      actor_role: req.user?.role || 'admin',
      action_type: 'delete_payment',
      entity_type: 'payment',
      entity_id: Number(req.params.id),
      description: `Deleted payment record #${req.params.id}`,
      ip_address: req.ip,
    });
    return res.json({ status: 'success', deleted: ok });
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

// POST /api/admin/roles (add staff / admin / data_entry / store_manager / rider)
router.post('/roles', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ status: 'error', message: 'Only admins can manage staff accounts.' });
    }
    const { first_name, last_name, email, phone, password, role } = req.body;
    const allowedRoles = ['admin', 'store_manager', 'rider', 'data_entry', 'user'];
    if (!first_name || !last_name || !email || !password || !allowedRoles.includes(role)) {
      return res.status(400).json({ status: 'error', message: 'Name, email, password, and valid role are required.' });
    }
    const created = await pgCreateStaff({ first_name, last_name, email, phone, password, role });
    await pgLogActivity({
      actor_id: req.user.id,
      actor_name: `${req.user.first_name} ${req.user.last_name}`,
      actor_role: req.user.role,
      action_type: 'add_staff',
      entity_type: 'user',
      entity_id: created.id,
      entity_ref: created.email,
      description: `Added staff account ${created.email} with role ${role}`,
      ip_address: req.ip,
    });
    return res.status(201).json({ status: 'success', user: created });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// PATCH /api/admin/roles/:id
router.patch('/roles/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ status: 'error', message: 'Only admins can update staff roles.' });
    }
    const targetId = Number(req.params.id);
    const { role, first_name, last_name, phone, password } = req.body;
    const allowedRoles = ['admin', 'store_manager', 'rider', 'data_entry', 'user'];
    if (role !== undefined && !allowedRoles.includes(role)) {
      return res.status(400).json({ status: 'error', message: 'Invalid role.' });
    }
    const updated = await pgUpdateStaff(targetId, { role, first_name, last_name, phone, password });
    if (!updated) return res.status(404).json({ status: 'error', message: 'User not found.' });
    await pgLogActivity({
      actor_id: req.user.id,
      actor_name: `${req.user.first_name} ${req.user.last_name}`,
      actor_role: req.user.role,
      action_type: 'update_staff',
      entity_type: 'user',
      entity_id: updated.id,
      entity_ref: updated.email,
      description: `Updated account ${updated.email} (role: ${updated.role})`,
      ip_address: req.ip,
    });
    return res.json({ status: 'success', user: updated });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/admin/roles/:id
router.delete('/roles/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ status: 'error', message: 'Only admins can delete accounts.' });
    }
    const targetId = Number(req.params.id);
    if (targetId === req.user.id) {
      return res.status(400).json({ status: 'error', message: 'You cannot delete your own account.' });
    }
    const ok = await pgDeleteUser(targetId);
    await pgLogActivity({
      actor_id: req.user.id,
      actor_name: `${req.user.first_name} ${req.user.last_name}`,
      actor_role: req.user.role,
      action_type: 'delete_user',
      entity_type: 'user',
      entity_id: targetId,
      description: `Deleted user account #${targetId}`,
      ip_address: req.ip,
    });
    return res.json({ status: 'success', deleted: ok });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/admin/activity-logs
router.get('/activity-logs', async (req: Request, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.json({ status: 'success', total: 0, logs: [] });
    }
    const result = await pgGetActivityLogs({
      search: (req.query.search as string) || undefined,
      action_type: (req.query.action_type as string) || undefined,
      entity_type: (req.query.entity_type as string) || undefined,
      actor_role: (req.query.actor_role as string) || undefined,
      limit: req.query.limit ? Number(req.query.limit) : 100,
      offset: req.query.offset ? Number(req.query.offset) : 0,
    });
    return res.json({ status: 'success', ...result });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/admin/activity-logs
router.delete('/activity-logs', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ status: 'error', message: 'Only admins can delete activity logs.' });
    }
    const ids = Array.isArray(req.body?.ids) ? req.body.ids.map(Number).filter(Boolean) : [];
    const deleted = await pgDeleteActivityLogs(ids);
    return res.json({ status: 'success', deleted });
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

// DELETE /api/admin/notifications
router.delete('/notifications', async (req: Request, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.json({ status: 'success', cleared: 0 });
    }
    const cleared = await pgClearAdminNotifications();
    return res.json({ status: 'success', cleared });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/admin/trash
router.get('/trash', async (req: Request, res: Response) => {
  try {
    const search = (req.query.search as string) || undefined;
    const status = (req.query.status as string) || undefined;
    const type = (req.query.type as string) || undefined;

    const [allOrders, stats, trashItems] = await Promise.all([
      getOrders({ isTrash: true, search, status }),
      getTrashStats(),
      isDatabaseConfigured() ? pgGetTrashTableItems(type, search) : Promise.resolve([]),
    ]);

    return res.json({
      status: 'success',
      items: allOrders,
      trashItems,
      stats: {
        ...stats,
        total_records: trashItems.length,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/admin/trash
router.post('/trash', async (req: Request, res: Response) => {
  try {
    const { action, id, ids, item_type } = req.body;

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

    if (action === 'restore_trash_item' && id) {
      const ok = await pgRestoreTrashTableItem(Number(id));
      return res.json({ status: 'success', restored: ok });
    }

    if (action === 'permanent_delete_trash_item' && id) {
      const ok = await pgDeleteTrashTableItem(Number(id));
      return res.json({ status: 'success', deleted: ok });
    }

    if (action === 'bulk_restore_trash_items' && Array.isArray(ids)) {
      let count = 0;
      for (const tid of ids.map(Number)) {
        if (await pgRestoreTrashTableItem(tid)) count++;
      }
      return res.json({ status: 'success', count, message: `Restored ${count} item(s)` });
    }

    if (action === 'bulk_permanent_delete_trash_items' && Array.isArray(ids)) {
      let count = 0;
      for (const tid of ids.map(Number)) {
        if (await pgDeleteTrashTableItem(tid)) count++;
      }
      return res.json({ status: 'success', count, message: `Deleted ${count} item(s)` });
    }

    if (action === 'empty_section') {
      const count = await pgEmptyTrashSection(item_type);
      return res.json({ status: 'success', count, message: `Emptied ${count} item(s)` });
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
    const deletedRecords = isDatabaseConfigured() ? await pgEmptyTrashSection() : 0;
    return res.json({
      status: 'success',
      message: `Purged ${deletedCount} order(s) and ${deletedRecords} trash record(s).`,
    });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

export default router;
