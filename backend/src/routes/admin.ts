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
  pgUpdateCustomerPassword,
  pgDeleteUser,
  pgUpdateSupportTicket,
  pgArchiveSupportTicket,
  pgDeletePayment,
} from '../db/postgres-db';
import { isDatabaseConfigured, testConnection, query, getClient } from '../db/postgres';
import { withCache } from '../db/cache';
import { SEED_USERS } from '../data/seed';
import { attachUser, requireRole, AuthenticatedRequest } from '../middleware/auth';

const router = Router();

async function archivePages(ids: number[], actor?: AuthenticatedRequest['user']) {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const pages = await client.query(
      'SELECT id, title, slug, content, subtitle, banner_image, created_at, updated_at FROM pages WHERE id = ANY($1::int[]) FOR UPDATE',
      [ids]
    );
    for (const page of pages.rows) {
      await client.query(
        `INSERT INTO trash (item_type, item_id, item_identifier, item_title, item_summary, payload, deleted_by, deleted_by_name, deleted_at)
         VALUES ('page', $1, $2, $3, $4, $5, $6, $7, NOW())`,
        [
          page.id,
          page.slug,
          page.title,
          `Slug: /${page.slug}`,
          JSON.stringify({ page }),
          actor?.id ?? null,
          actor ? `${actor.first_name} ${actor.last_name}`.trim() : null,
        ]
      );
    }
    if (pages.rowCount) {
      await client.query('DELETE FROM pages WHERE id = ANY($1::int[])', [pages.rows.map((page: { id: number }) => page.id)]);
    }
    await client.query('COMMIT');
    return pages.rowCount ?? 0;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

async function archiveCustomers(ids: number[], actor?: AuthenticatedRequest['user']) {
  const client = await getClient();
  try {
    await client.query('BEGIN');
    const customers = await client.query(
      `SELECT id, first_name, last_name, email, password, role, phone, created_at, profile_picture
       FROM users WHERE id = ANY($1::int[]) AND role = 'user' FOR UPDATE`,
      [ids]
    );
    for (const customer of customers.rows) {
      await client.query(
        `INSERT INTO trash (item_type, item_id, item_identifier, item_title, item_summary, payload, deleted_by, deleted_by_name, deleted_at)
         VALUES ('customer', $1, $2, $3, $4, $5, $6, $7, NOW())`,
        [
          customer.id,
          `CUS-${customer.id}`,
          `${customer.first_name} ${customer.last_name}`.trim() || customer.email,
          `${customer.email}${customer.phone ? ` • ${customer.phone}` : ''}`,
          JSON.stringify({ user: customer }),
          actor?.id ?? null,
          actor ? `${actor.first_name} ${actor.last_name}`.trim() : null,
        ]
      );
    }
    if (customers.rowCount) {
      await client.query(
        "DELETE FROM users WHERE id = ANY($1::int[]) AND role = 'user'",
        [customers.rows.map((customer: { id: number }) => customer.id)]
      );
    }
    await client.query('COMMIT');
    return customers.rowCount ?? 0;
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}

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

// All other admin data is protected by the current staff session.
router.use(attachUser);
router.use(requireRole(['admin', 'store_manager']));

router.get('/reports', async (req: Request, res: Response) => {
  try {
    const today = new Date().toISOString().slice(0, 10);
    const defaultStart = `${today.slice(0, 7)}-01`;
    const startDate = typeof req.query.start_date === 'string' ? req.query.start_date : defaultStart;
    const endDate = typeof req.query.end_date === 'string' ? req.query.end_date : today;
    const statusFilter = typeof req.query.status === 'string' ? req.query.status : '';
    const allowedStatuses = ['Pending', 'Processing', 'Delivery Requested', 'Shipped', 'Delivered', 'Cancelled', 'Declined'];
    const isDate = (value: string) => /^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`));

    if (!isDate(startDate) || !isDate(endDate) || startDate > endDate) {
      return res.status(400).json({ status: 'error', message: 'Choose a valid report date range.' });
    }
    if (statusFilter && !allowedStatuses.includes(statusFilter)) {
      return res.status(400).json({ status: 'error', message: 'Choose a valid order status.' });
    }

    if (isDatabaseConfigured()) {
      const orderConditions = statusFilter ? 'AND o.status = $3' : "AND o.status != 'Cancelled'";
      const queryParams = statusFilter ? [startDate, endDate, statusFilter] : [startDate, endDate];
      const [totals, daily, topProducts, records] = await Promise.all([
        query(`
          SELECT
            COALESCE(SUM(total_amount) FILTER (WHERE status != 'Cancelled'), 0)::float AS total_sales,
            COUNT(*)::int AS total_orders,
            COUNT(DISTINCT user_id) FILTER (WHERE user_id IS NOT NULL)::int AS total_customers
          FROM orders
          WHERE deleted_at IS NULL AND DATE(created_at) BETWEEN $1::date AND $2::date
            ${statusFilter ? 'AND status = $3' : ''}
        `, queryParams),
        query(`
          SELECT TO_CHAR(DATE(created_at), 'Mon DD') AS label,
            COALESCE(SUM(total_amount), 0)::float AS sales
          FROM orders o
          WHERE deleted_at IS NULL AND DATE(created_at) BETWEEN $1::date AND $2::date
            ${orderConditions}
          GROUP BY DATE(created_at)
          ORDER BY DATE(created_at)
        `, queryParams),
        query(`
          SELECT p.name, SUM(oi.quantity)::int AS sold
          FROM order_items oi
          JOIN orders o ON o.id = oi.order_id
          JOIN products p ON p.id = oi.product_id
          WHERE o.deleted_at IS NULL AND DATE(o.created_at) BETWEEN $1::date AND $2::date
            ${orderConditions}
          GROUP BY p.id, p.name
          ORDER BY sold DESC
          LIMIT 5
        `, queryParams),
        query(`
          SELECT o.id AS order_id, o.order_number, o.status, o.created_at,
            o.shipping_name, o.shipping_phone, o.guest_email, o.shipping_city,
            o.shipping_address, o.payment_method, u.email AS user_email,
            p.name AS product_name, oi.color, oi.size, oi.quantity,
            oi.price::float AS price, (oi.quantity * oi.price)::float AS subtotal
          FROM order_items oi
          JOIN orders o ON o.id = oi.order_id
          JOIN products p ON p.id = oi.product_id
          LEFT JOIN users u ON u.id = o.user_id
          WHERE o.deleted_at IS NULL AND DATE(o.created_at) BETWEEN $1::date AND $2::date
            ${statusFilter ? 'AND o.status = $3' : "AND o.status != 'Cancelled'"}
          ORDER BY o.created_at DESC
        `, queryParams),
      ]);
      return res.json({
        status: 'success',
        start_date: startDate,
        end_date: endDate,
        status_filter: statusFilter,
        ...totals.rows[0],
        sales_data: daily.rows,
        top_products: topProducts.rows,
        records: records.rows,
      });
    }

    const orders = (await getOrders()).filter(order => {
      const orderDate = order.created_at.slice(0, 10);
      return orderDate >= startDate && orderDate <= endDate && (!statusFilter || order.status === statusFilter);
    });
    const includedOrders = orders.filter(order => order.status !== 'Cancelled');
    const salesByDate = new Map<string, number>();
    const soldByProduct = new Map<string, number>();
    const records = orders.flatMap(order => (order.items || []).map(item => ({
      order_id: order.id,
      order_number: order.order_number,
      status: order.status,
      created_at: order.created_at,
      shipping_name: order.customer_name,
      shipping_phone: order.customer_phone,
      guest_email: order.customer_email,
      user_email: order.customer_email,
      payment_method: order.payment_method,
      product_name: item.product_name,
      color: item.color,
      size: item.size,
      quantity: item.quantity,
      price: item.price,
      subtotal: item.quantity * item.price,
    })));
    for (const order of includedOrders) {
      const day = order.created_at.slice(0, 10);
      salesByDate.set(day, (salesByDate.get(day) || 0) + order.total_amount);
      for (const item of order.items || []) {
        soldByProduct.set(item.product_name, (soldByProduct.get(item.product_name) || 0) + item.quantity);
      }
    }
    return res.json({
      status: 'success',
      start_date: startDate,
      end_date: endDate,
      status_filter: statusFilter,
      total_sales: includedOrders.reduce((sum, order) => sum + order.total_amount, 0),
      total_orders: orders.length,
      total_customers: new Set(orders.map(order => order.user_id).filter(Boolean)).size,
      sales_data: [...salesByDate.entries()].map(([day, sales]) => ({
        label: new Date(`${day}T00:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: '2-digit', timeZone: 'UTC' }),
        sales,
      })),
      top_products: [...soldByProduct.entries()]
        .map(([name, sold]) => ({ name, sold }))
        .sort((a, b) => b.sold - a.sold)
        .slice(0, 5),
      records,
    });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

router.get('/shipping', async (_req: Request, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Delivery location fees require a database connection.' });
    }
    const result = await query(`
      SELECT
        COUNT(*)::int AS total_locations,
        COUNT(DISTINCT delivery_fee)::int AS distinct_fees,
        COALESCE((
          SELECT delivery_fee::float
          FROM rwanda_locations
          GROUP BY delivery_fee
          ORDER BY COUNT(*) DESC
          LIMIT 1
        ), 0)::float AS common_fee
      FROM rwanda_locations
    `);
    const summary = result.rows[0];
    return res.json({
      status: 'success',
      summary: {
        total_locations: Number(summary.total_locations || 0),
        distinct_fees: Number(summary.distinct_fees || 0),
        common_fee: Number(summary.common_fee || 0),
        is_uniform: Number(summary.distinct_fees || 0) <= 1,
      },
    });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

router.patch('/customers/:id/password', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    const password = typeof req.body.password === 'string' ? req.body.password : '';
    if (!Number.isSafeInteger(id) || id <= 0 || password.length < 6) {
      return res.status(400).json({ status: 'error', message: 'Select a customer and enter a password with at least 6 characters.' });
    }
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Customer password changes require a database connection.' });
    }
    const updated = await pgUpdateCustomerPassword(id, password);
    if (!updated) return res.status(404).json({ status: 'error', message: 'Customer not found.' });
    await pgLogActivity({
      actor_id: req.user?.id,
      actor_name: req.user ? `${req.user.first_name} ${req.user.last_name}` : 'Admin',
      actor_role: req.user?.role || 'admin',
      action_type: 'change_customer_password',
      entity_type: 'customer',
      entity_id: id,
      description: `Changed password for customer #${id}`,
      ip_address: req.ip,
    });
    return res.json({ status: 'success' });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/customers/bulk-delete', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const ids = Array.isArray(req.body.ids)
      ? [...new Set<number>(req.body.ids.map((id: unknown) => Number(id)).filter((id: number) => Number.isSafeInteger(id) && id > 0))]
      : [];
    if (!ids.length) {
      return res.status(400).json({ status: 'error', message: 'Select at least one customer.' });
    }
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Customer recovery requires a database connection.' });
    }
    const count = await archiveCustomers(ids, req.user);
    return res.json({ status: 'success', archived: count });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

router.get('/shipping/search', async (req: Request, res: Response) => {
  try {
    const search = typeof req.query.q === 'string' ? req.query.q.trim() : '';
    if (search.length < 2) {
      return res.status(400).json({ status: 'error', message: 'Enter at least two characters to search destinations.' });
    }
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Delivery locations require a database connection.' });
    }
    const result = await query(`
      WITH RECURSIVE location_paths AS (
        SELECT id, name, type, parent_id, delivery_fee, name::text AS hierarchy
        FROM rwanda_locations
        WHERE parent_id IS NULL
        UNION ALL
        SELECT child.id, child.name, child.type, child.parent_id, child.delivery_fee,
          location_paths.hierarchy || ' > ' || child.name
        FROM rwanda_locations child
        JOIN location_paths ON child.parent_id = location_paths.id
      )
      SELECT id, name, type, parent_id, COALESCE(delivery_fee, 0)::float AS delivery_fee, hierarchy
      FROM location_paths
      WHERE name ILIKE $1
      ORDER BY name
      LIMIT 30
    `, [`%${search}%`]);
    return res.json({ status: 'success', locations: result.rows });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

router.put('/shipping', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Delivery location fees require a database connection.' });
    }
    const fee = Number(req.body.delivery_fee);
    if (!Number.isFinite(fee) || fee < 0) {
      return res.status(400).json({ status: 'error', message: 'Enter a valid non-negative delivery fee.' });
    }

    let updated = 0;
    let description = '';
    if (req.body.action === 'save_all_destinations_fee') {
      const result = await query('UPDATE rwanda_locations SET delivery_fee = $1', [fee]);
      updated = result.rowCount ?? 0;
      description = `Applied a uniform ${fee} RWF delivery fee to all locations`;
    } else if (req.body.action === 'save_location_fee') {
      const locationId = Number(req.body.location_id);
      if (!Number.isSafeInteger(locationId) || locationId <= 0) {
        return res.status(400).json({ status: 'error', message: 'Select a valid destination.' });
      }
      if (req.body.cascade_sub) {
        const result = await query(`
          WITH RECURSIVE descendants AS (
            SELECT id FROM rwanda_locations WHERE id = $1
            UNION ALL
            SELECT child.id FROM rwanda_locations child
            JOIN descendants parent ON child.parent_id = parent.id
          )
          UPDATE rwanda_locations SET delivery_fee = $2
          WHERE id IN (SELECT id FROM descendants)
          RETURNING id
        `, [locationId, fee]);
        updated = result.rowCount ?? 0;
      } else {
        const result = await query(
          'UPDATE rwanda_locations SET delivery_fee = $1 WHERE id = $2 RETURNING id',
          [fee, locationId]
        );
        updated = result.rowCount ?? 0;
      }
      if (!updated) {
        return res.status(404).json({ status: 'error', message: 'Destination not found.' });
      }
      description = `Updated delivery fee for location #${locationId}${req.body.cascade_sub ? ' and its sub-locations' : ''} to ${fee} RWF`;
    } else {
      return res.status(400).json({ status: 'error', message: 'Choose a valid delivery fee action.' });
    }

    await pgLogActivity({
      actor_id: req.user?.id,
      actor_name: req.user ? `${req.user.first_name} ${req.user.last_name}` : 'Admin',
      actor_role: req.user?.role || 'admin',
      action_type: 'update_delivery_fees',
      entity_type: 'location',
      description,
      ip_address: req.ip,
    });
    return res.json({ status: 'success', updated, message: `${updated} destination(s) updated.` });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

router.get('/content', async (_req: Request, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Custom pages require a database connection.' });
    }
    const result = await query(
      'SELECT id, title, slug, content, updated_at FROM pages ORDER BY created_at DESC'
    );
    return res.json({ status: 'success', pages: result.rows });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/content', async (req: Request, res: Response) => {
  try {
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const slug = typeof req.body.slug === 'string' ? req.body.slug.trim().replace(/^\/+|\/+$/g, '') : '';
    const content = typeof req.body.content === 'string' ? req.body.content : '';
    if (!title || !slug || !content.trim()) {
      return res.status(400).json({ status: 'error', message: 'Page title, slug, and content are required.' });
    }
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Custom pages require a database connection.' });
    }
    const result = await query(
      'INSERT INTO pages (title, slug, content) VALUES ($1, $2, $3) RETURNING id, title, slug, content, updated_at',
      [title, slug, content]
    );
    return res.status(201).json({ status: 'success', page: result.rows[0] });
  } catch (err: any) {
    return res.status(err.code === '23505' ? 409 : 500).json({
      status: 'error',
      message: err.code === '23505' ? 'A page with that slug already exists.' : err.message,
    });
  }
});

router.put('/content/:id', async (req: Request, res: Response) => {
  try {
    const id = Number(req.params.id);
    const title = typeof req.body.title === 'string' ? req.body.title.trim() : '';
    const slug = typeof req.body.slug === 'string' ? req.body.slug.trim().replace(/^\/+|\/+$/g, '') : '';
    const content = typeof req.body.content === 'string' ? req.body.content : '';
    if (!Number.isSafeInteger(id) || id <= 0 || !title || !slug || !content.trim()) {
      return res.status(400).json({ status: 'error', message: 'Page ID, title, slug, and content are required.' });
    }
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Custom pages require a database connection.' });
    }
    const result = await query(
      `UPDATE pages SET title = $1, slug = $2, content = $3, updated_at = NOW()
       WHERE id = $4 RETURNING id, title, slug, content, updated_at`,
      [title, slug, content, id]
    );
    if (!result.rows[0]) return res.status(404).json({ status: 'error', message: 'Page not found.' });
    return res.json({ status: 'success', page: result.rows[0] });
  } catch (err: any) {
    return res.status(err.code === '23505' ? 409 : 500).json({
      status: 'error',
      message: err.code === '23505' ? 'A page with that slug already exists.' : err.message,
    });
  }
});

router.delete('/content/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid page ID.' });
    }
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Custom pages require a database connection.' });
    }
    const count = await archivePages([id], req.user);
    if (!count) return res.status(404).json({ status: 'error', message: 'Page not found.' });
    return res.json({ status: 'success', archived: count });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/content/bulk-delete', async (req: AuthenticatedRequest, res: Response) => {
  try {
    const ids = Array.isArray(req.body.ids)
      ? [...new Set<number>(req.body.ids.map((id: unknown) => Number(id)).filter((id: number) => Number.isSafeInteger(id) && id > 0))]
      : [];
    if (!ids.length) {
      return res.status(400).json({ status: 'error', message: 'Select at least one page.' });
    }
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Custom pages require a database connection.' });
    }
    const count = await archivePages(ids, req.user);
    return res.json({ status: 'success', archived: count });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

router.get('/customers', async (_req: Request, res: Response) => {
  try {
    if (isDatabaseConfigured()) {
      const result = await query(`
        SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.role, u.created_at,
          COUNT(o.id)::int AS order_count
        FROM users u
        LEFT JOIN orders o ON o.user_id = u.id
        WHERE u.role = 'user'
        GROUP BY u.id
        ORDER BY u.created_at DESC
      `);
      return res.json({ status: 'success', customers: result.rows });
    }
    const orders = await getOrders();
    const customers = SEED_USERS.filter(user => user.role === 'user').map(user => ({
      ...user,
      order_count: orders.filter(order => order.user_id === user.id).length,
    }));
    return res.json({ status: 'success', customers });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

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
    const status = String(req.body.status || '').toLowerCase();
    if (!['open', 'in_progress', 'closed'].includes(status)) {
      return res.status(400).json({ status: 'error', message: 'Choose a valid support ticket status.' });
    }
    const updated = await pgUpdateSupportTicket(Number(req.params.id), status);
    if (!updated) return res.status(404).json({ status: 'error', message: 'Ticket not found.' });
    return res.json({ status: 'success', ticket: updated });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// DELETE /api/admin/support/:id
router.delete('/support/:id', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Database required.' });
    }
    const id = Number(req.params.id);
    if (!Number.isSafeInteger(id) || id <= 0) {
      return res.status(400).json({ status: 'error', message: 'Invalid support ticket ID.' });
    }
    const archived = await pgArchiveSupportTicket(id, {
      id: req.user?.id,
      name: req.user ? `${req.user.first_name} ${req.user.last_name}`.trim() : null,
    });
    if (!archived) return res.status(404).json({ status: 'error', message: 'Support ticket not found.' });
    return res.json({ status: 'success', archived: true });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

router.post('/support/bulk-delete', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (!isDatabaseConfigured()) {
      return res.status(503).json({ status: 'error', message: 'Database required.' });
    }
    const ids = Array.isArray(req.body.ids)
      ? [...new Set<number>(req.body.ids.map((id: unknown) => Number(id)).filter((id: number) => Number.isSafeInteger(id) && id > 0))]
      : [];
    if (!ids.length) {
      return res.status(400).json({ status: 'error', message: 'Select at least one support ticket.' });
    }
    let archived = 0;
    for (const id of ids) {
      if (await pgArchiveSupportTicket(id, {
        id: req.user?.id,
        name: req.user ? `${req.user.first_name} ${req.user.last_name}`.trim() : null,
      })) archived++;
    }
    return res.json({ status: 'success', archived });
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

// GET /api/admin/roles (staff members: admin, store_manager, data_entry — matches legacy-php-new/admin/roles.php)
router.get('/roles', async (req: Request, res: Response) => {
  try {
    if (isDatabaseConfigured()) {
      const includeAll = req.query.all === '1' || req.query.all === 'true';
      const whereClause = includeAll
        ? ''
        : `WHERE LOWER(TRIM(u.role)) IN ('admin', 'store_manager', 'data_entry')`;
      const result = await query(`
        SELECT u.id, u.first_name, u.last_name, u.email, u.phone, u.role, u.profile_picture, u.created_at,
               (SELECT COUNT(*)::int FROM products p WHERE p.created_by = u.id) AS added_products_count,
               (SELECT COUNT(*)::int FROM products p WHERE p.created_by = u.id AND p.status = 'active') AS added_active_count,
               (SELECT COUNT(*)::int FROM products p WHERE p.created_by = u.id AND p.status = 'draft') AS added_draft_count
        FROM users u
        ${whereClause}
        ORDER BY u.created_at ASC
      `);
      return res.json({ status: 'success', users: result.rows });
    }
    return res.json({ status: 'success', users: SEED_USERS });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/admin/roles/bulk-delete
router.post('/roles/bulk-delete', async (req: AuthenticatedRequest, res: Response) => {
  try {
    if (req.user?.role !== 'admin') {
      return res.status(403).json({ status: 'error', message: 'Only admins can remove staff accounts.' });
    }
    const ids: number[] = Array.isArray(req.body?.ids)
      ? req.body.ids.map((id: any) => Number(id)).filter((id: number) => Number.isSafeInteger(id) && id > 0 && id !== req.user!.id)
      : [];
    let deleted = 0;
    for (const id of ids) {
      const ok = await pgDeleteUser(id);
      if (ok) deleted++;
    }
    return res.json({ status: 'success', deleted });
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
    return res.status(err?.code === '23505' ? 409 : 500).json({
      status: 'error',
      message: err?.code === '23505' ? 'An account with this email already exists.' : err.message,
    });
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
    return res.status(err?.code === '23505' ? 409 : 500).json({
      status: 'error',
      message: err?.code === '23505' ? 'An account with this email already exists.' : err.message,
    });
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
      if (!ok) return res.status(404).json({ status: 'error', message: 'Trashed order not found.' });
      return res.json({ status: 'success', restored: true });
    }

    if (action === 'permanent_delete' && id) {
      const ok = await permanentDeleteOrder(Number(id));
      if (!ok) return res.status(404).json({ status: 'error', message: 'Trashed order not found.' });
      return res.json({ status: 'success', deleted: true });
    }

    if (action === 'restore_trash_item' && id) {
      const ok = await pgRestoreTrashTableItem(Number(id));
      if (!ok) return res.status(409).json({ status: 'error', message: 'This item could not be restored. It may already exist or its saved data is incomplete.' });
      return res.json({ status: 'success', restored: true });
    }

    if (action === 'permanent_delete_trash_item' && id) {
      const ok = await pgDeleteTrashTableItem(Number(id));
      if (!ok) return res.status(404).json({ status: 'error', message: 'Trashed item not found.' });
      return res.json({ status: 'success', deleted: true });
    }

    if (action === 'bulk_restore_trash_items' && Array.isArray(ids)) {
      let count = 0;
      for (const tid of ids.map(Number)) {
        if (await pgRestoreTrashTableItem(tid)) count++;
      }
      if (!count) return res.status(409).json({ status: 'error', message: 'No selected items could be restored.' });
      return res.json({ status: 'success', count, message: `Restored ${count} of ${ids.length} item(s)` });
    }

    if (action === 'bulk_permanent_delete_trash_items' && Array.isArray(ids)) {
      let count = 0;
      for (const tid of ids.map(Number)) {
        if (await pgDeleteTrashTableItem(tid)) count++;
      }
      if (!count) return res.status(404).json({ status: 'error', message: 'No selected items were found.' });
      return res.json({ status: 'success', count, message: `Deleted ${count} of ${ids.length} item(s)` });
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
