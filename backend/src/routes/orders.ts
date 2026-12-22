import { Router, Request, Response } from 'express';
import {
  getOrders,
  getOrderByNumber,
  createOrder,
  updateOrderStatus,
  assignOrderRider,
  softDeleteOrder,
  restoreOrder,
  permanentDeleteOrder,
} from '../db/db';
import { getSessionUser } from '../utils/sessions';
import { pgCancelOrder, pgLogActivity } from '../db/postgres-db';
import { isDatabaseConfigured } from '../db/postgres';
import type { OrderStatus } from '../types';

const router = Router();

const orderStatuses: readonly OrderStatus[] = [
  'Pending',
  'Processing',
  'Shipped',
  'Delivery Requested',
  'Delivered',
  'Cancelled',
  'Declined',
  'Failed',
];

function isOrderStatus(value: unknown): value is OrderStatus {
  return typeof value === 'string' && orderStatuses.some(status => status === value);
}

// GET /api/orders
router.get('/', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Sign in to view orders.' });
    }

    if (user.role === 'user') {
      const orders = await getOrders({ userId: user.id });
      return res.json({ status: 'success', orders });
    }

    if (user.role === 'rider') {
      const orders = await getOrders({ riderId: user.id });
      return res.json({ status: 'success', orders });
    }

    if (!['admin', 'store_manager'].includes(user.role)) {
      return res.status(403).json({ status: 'error', message: 'You are not allowed to view orders.' });
    }

    const status = (req.query.status as string) || undefined;
    const isTrash = req.query.isTrash === 'true';
    const userId = req.query.userId ? Number(req.query.userId) : undefined;
    const riderId = req.query.riderId ? Number(req.query.riderId) : undefined;
    const search = (req.query.search as string) || undefined;

    const orders = await getOrders({ status, isTrash, userId, riderId, search });
    return res.json({ status: 'success', orders });
  } catch (error) {
    console.error('Order list lookup failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to load orders.' });
  }
});

// POST /api/orders
router.post('/', async (req: Request, res: Response) => {
  try {
    const body = req.body;
    if (!body.customer_name || !body.customer_phone || !body.items || body.items.length === 0) {
      return res.status(400).json({ status: 'error', message: 'Incomplete order details.' });
    }
    const user = await getSessionUser(req);
    const order = await createOrder({ ...body, user_id: user?.id ?? null });
    return res.status(201).json({ status: 'success', order });
  } catch (error) {
    console.error('Order creation failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to place your order.' });
  }
});

async function handleOrderUpdate(req: Request, res: Response, orderId: number, body?: any) {
  const user = await getSessionUser(req);
  if (!user) {
    return res.status(401).json({ status: 'error', message: 'Sign in to update orders.' });
  }
  const payload = body ?? req.body;

  if (user.role === 'rider') {
    const assignedOrders = await getOrders({ riderId: user.id });
    const assignedOrder = assignedOrders.find(order => order.id === orderId);
    if (!assignedOrder) {
      return res.status(403).json({ status: 'error', message: 'This order is not assigned to you.' });
    }
    if (
      assignedOrder.status === 'Delivered' ||
      !isOrderStatus(payload.status) ||
      !['Shipped', 'Delivered'].includes(payload.status)
    ) {
      return res.status(400).json({ status: 'error', message: 'Riders can only mark orders as shipped or delivered.' });
    }
    const updated = await updateOrderStatus(orderId, payload.status);
    return res.json({ status: 'success', order: updated });
  }

  if (!['admin', 'store_manager'].includes(user.role)) {
    return res.status(403).json({ status: 'error', message: 'You are not allowed to update orders.' });
  }

  if (Object.prototype.hasOwnProperty.call(payload, 'rider_id')) {
    const riderId = payload.rider_id === null ? null : Number(payload.rider_id);
    if (riderId !== null && (!Number.isSafeInteger(riderId) || riderId <= 0)) {
      return res.status(400).json({ status: 'error', message: 'A valid rider is required.' });
    }
    const updated = await assignOrderRider(orderId, riderId);
    return res.json({ status: 'success', order: updated });
  }

  if (isOrderStatus(payload.status)) {
    const updated = await updateOrderStatus(
      orderId,
      payload.status,
      typeof payload.order_notes === 'string' ? payload.order_notes : undefined
    );
    return res.json({ status: 'success', order: updated });
  }

  return res.status(400).json({ status: 'error', message: 'No valid action specified.' });
}

// POST /api/orders/:id/cancel
router.post('/:id/cancel', async (req: Request, res: Response) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ status: 'error', message: 'A valid order is required.' });
    }
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Sign in to cancel an order.' });
    }
    const reason = typeof req.body?.reason === 'string' && req.body.reason.trim()
      ? req.body.reason.trim().slice(0, 250)
      : 'Cancelled by user';

    if (user.role === 'user') {
      const myOrders = await getOrders({ userId: user.id });
      const target = myOrders.find(o => o.id === orderId);
      if (!target) {
        return res.status(403).json({ status: 'error', message: 'Order not found in your account.' });
      }
      if (!['Pending', 'Processing'].includes(target.status)) {
        return res.status(400).json({ status: 'error', message: 'Only pending or processing orders can be cancelled.' });
      }
    } else if (!['admin', 'store_manager'].includes(user.role)) {
      return res.status(403).json({ status: 'error', message: 'Not authorized to cancel this order.' });
    }

    const updated = isDatabaseConfigured()
      ? await pgCancelOrder(orderId, reason, {
          id: user.id,
          name: `${user.first_name} ${user.last_name}`,
          role: user.role,
        })
      : await updateOrderStatus(orderId, 'Cancelled', reason);

    if (isDatabaseConfigured() && updated) {
      await pgLogActivity({
        actor_id: user.id,
        actor_name: `${user.first_name} ${user.last_name}`,
        actor_role: user.role,
        action_type: 'cancel_order',
        entity_type: 'order',
        entity_id: orderId,
        entity_ref: updated.order_number,
        description: `Cancelled order ${updated.order_number}: ${reason}`,
        ip_address: req.ip,
      });
    }

    return res.json({ status: 'success', order: updated });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// GET /api/orders/:id
router.get('/:id', async (req: Request, res: Response) => {
  try {
    const order = await getOrderByNumber(req.params.id);
    if (!order) {
      return res.status(404).json({ status: 'error', message: 'Order not found' });
    }
    return res.json({ status: 'success', order });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// PUT /api/orders/:id
router.put('/:id', async (req: Request, res: Response) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ status: 'error', message: 'A valid order is required.' });
    }

    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to update orders.' });
    }

    const body = req.body;
    if (body.action === 'restore') {
      await restoreOrder(orderId);
      return res.json({ status: 'success', message: 'Order restored from trash' });
    }

    return await handleOrderUpdate(req, res, orderId, body);
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// PATCH /api/orders/:id
router.patch('/:id', async (req: Request, res: Response) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ status: 'error', message: 'A valid order is required.' });
    }
    return await handleOrderUpdate(req, res, orderId);
  } catch (error) {
    console.error('Order update failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to update the order.' });
  }
});

// DELETE /api/orders/:id
router.delete('/:id', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user || !['admin', 'store_manager'].includes(user.role)) {
      return res.status(user ? 403 : 401).json({ status: 'error', message: 'You are not allowed to delete orders.' });
    }

    const isPermanent = req.query.permanent === 'true';
    const orderId = Number(req.params.id);
    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ status: 'error', message: 'A valid order is required.' });
    }

    if (isPermanent) {
      await permanentDeleteOrder(orderId);
      return res.json({ status: 'success', message: 'Order permanently deleted' });
    } else {
      await softDeleteOrder(orderId);
      return res.json({ status: 'success', message: 'Order moved to trash' });
    }
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

export default router;
