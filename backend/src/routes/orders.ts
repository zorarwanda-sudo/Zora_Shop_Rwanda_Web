import { Router, Request, Response } from 'express';
import {
  getOrders,
  getOrderByNumber,
  createOrder,
  getStoreSettings,
  updateOrderStatus,
  submitOrderForDeliveryApproval,
  assignOrderRider,
  softDeleteOrder,
  removeOrderFromUserHistory,
  clearUserOrderHistory,
  restoreOrder,
  permanentDeleteOrder,
} from '../db/db';
import { getSessionUser } from '../utils/sessions';
import { OrderValidationError, pgCancelOrder, pgLogActivity, pgUpdatePendingOrderLocation } from '../db/postgres-db';
import { isDatabaseConfigured, query } from '../db/postgres';
import { sendOrderConfirmationEmail, sendOrderStatusEmail } from '../utils/mailer';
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

async function dispatchOrderStatusEmail(
  orderFallback: any,
  extras: { status?: string; reason?: string; updatedBy?: string } = {}
) {
  try {
    const fullOrder = (await getOrderByNumber(orderFallback.order_number)) || orderFallback;
    await sendOrderStatusEmail({
      order_number: fullOrder.order_number,
      customer_name: fullOrder.customer_name,
      customer_email: fullOrder.customer_email,
      customer_phone: fullOrder.customer_phone,
      status: extras.status || fullOrder.status,
      total_amount: fullOrder.total_amount,
      subtotal: fullOrder.subtotal,
      delivery_fee: fullOrder.delivery_fee ?? fullOrder.shipping_fee,
      shipping_fee: fullOrder.shipping_fee,
      discount_amount: fullOrder.discount_amount,
      coupon_code: fullOrder.coupon_code,
      shipping_address: fullOrder.shipping_address,
      shipping_gate: fullOrder.shipping_gate,
      shipping_method: fullOrder.shipping_method,
      payment_method: fullOrder.payment_method,
      payment_status: fullOrder.status === 'Delivered' ? 'Paid' : fullOrder.payment_status,
      order_notes: fullOrder.order_notes,
      cancel_reason: fullOrder.cancel_reason,
      cancelled_by_name: fullOrder.cancelled_by_name,
      cancelled_by_role: fullOrder.cancelled_by_role,
      reason: extras.reason || fullOrder.cancel_reason || undefined,
      updated_by: extras.updatedBy,
      created_at: fullOrder.created_at,
      items: fullOrder.items,
    });
  } catch (mailErr) {
    console.error('Order status email failed:', mailErr);
  }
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

// POST /api/orders/clear-history (hides finished orders on customer side only — never affects Admin panel)
router.post('/clear-history', async (req: Request, res: Response) => {
  try {
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Sign in to clear your order history.' });
    }
    if (user.role !== 'user') {
      return res.status(403).json({ status: 'error', message: 'Only customers can clear their order history view.' });
    }

    const clearedCount = await clearUserOrderHistory(user.id);
    return res.json({ status: 'success', clearedCount });
  } catch (error) {
    console.error('Customer order history clear failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to clear your order history.' });
  }
});

// POST /api/orders/:id/remove-from-history
router.post('/:id/remove-from-history', async (req: Request, res: Response) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ status: 'error', message: 'A valid order is required.' });
    }

    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Sign in to update your order history.' });
    }
    if (user.role !== 'user') {
      return res.status(403).json({ status: 'error', message: 'Only customers can remove orders from their history.' });
    }

    const orders = await getOrders({ userId: user.id });
    const order = orders.find(item => item.id === orderId);
    if (!order || !['Delivered', 'Cancelled', 'Declined', 'Failed'].includes(order.status)) {
      return res.status(400).json({ status: 'error', message: 'Only completed, cancelled, declined, or failed orders can be removed from history.' });
    }

    const removed = await removeOrderFromUserHistory(orderId, user.id);
    if (!removed) {
      return res.status(404).json({ status: 'error', message: 'This order could not be removed from your history.' });
    }

    return res.json({ status: 'success' });
  } catch (error) {
    console.error('Customer order history removal failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to remove this order from your history.' });
  }
});

// POST /api/orders
router.post('/', async (req: Request, res: Response) => {
  try {
    const body = req.body;
    if (!body || typeof body !== 'object' || Array.isArray(body)) {
      return res.status(400).json({ status: 'error', message: 'Incomplete order details.' });
    }

    const settings = await getStoreSettings();
    if (settings.store_order_status === 'disable') {
      return res.status(409).json({
        status: 'error',
        message: settings.store_order_message || 'Ordering is temporarily disabled.',
      });
    }

    const validItems = Array.isArray(body.items) && body.items.length > 0
      && body.items.every((item: any) =>
        Number.isSafeInteger(Number(item.product_id))
        && Number(item.product_id) > 0
        && Number.isSafeInteger(Number(item.quantity))
        && Number(item.quantity) > 0
      );
    const phoneDigits = typeof body.customer_phone === 'string'
      ? body.customer_phone.replace(/\D/g, '')
      : '';
    const validEmail = typeof body.customer_email === 'string'
      && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(body.customer_email.trim());

    if (
      typeof body.customer_name !== 'string'
      || body.customer_name.trim().length < 2
      || !validEmail
      || phoneDigits.length < 8
      || phoneDigits.length > 15
      || !validItems
    ) {
      return res.status(400).json({ status: 'error', message: 'Incomplete order details.' });
    }
    const user = await getSessionUser(req);
    const order = await createOrder({
      ...body,
      payment_status: 'Pending',
      user_id: user?.id ?? null,
    });
    void (async () => {
      try {
        const fullOrder = (await getOrderByNumber(order.order_number)) || order;
        await sendOrderConfirmationEmail({
          order_number: fullOrder.order_number,
          customer_name: fullOrder.customer_name,
          customer_email: fullOrder.customer_email,
          customer_phone: fullOrder.customer_phone,
          status: fullOrder.status,
          total_amount: fullOrder.total_amount,
          subtotal: fullOrder.subtotal,
          delivery_fee: fullOrder.delivery_fee ?? fullOrder.shipping_fee,
          shipping_fee: fullOrder.shipping_fee,
          discount_amount: fullOrder.discount_amount,
          coupon_code: fullOrder.coupon_code,
          shipping_address: fullOrder.shipping_address,
          shipping_gate: fullOrder.shipping_gate,
          shipping_method: fullOrder.shipping_method,
          payment_method: fullOrder.payment_method,
          payment_status: fullOrder.status === 'Delivered' ? 'Paid' : fullOrder.payment_status,
          order_notes: fullOrder.order_notes,
          created_at: fullOrder.created_at,
          items: fullOrder.items,
        });
      } catch (mailErr) {
        console.error('Order confirmation email failed:', mailErr);
      }
    })();
    return res.status(201).json({ status: 'success', order });
  } catch (error) {
    console.error('Order creation failed:', error);
    if (error instanceof OrderValidationError) {
      return res.status(error.statusCode).json({ status: 'error', message: error.message });
    }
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

    if (payload.status === 'Shipped') {
      if (!['Pending', 'Processing', 'Failed'].includes(assignedOrder.status)) {
        return res.status(400).json({ status: 'error', message: 'Only ready or failed deliveries can be started.' });
      }
      const updated = await updateOrderStatus(orderId, 'Shipped');
      if (updated?.customer_email) {
        void dispatchOrderStatusEmail(updated, {
          status: 'Shipped',
          updatedBy: `${user.first_name} ${user.last_name}`.trim() || 'Rider',
        });
      }
      return res.json({ status: 'success', order: updated });
    }

    if (payload.status === 'Delivery Requested') {
      if (assignedOrder.status !== 'Shipped') {
        return res.status(400).json({ status: 'error', message: 'Only an active delivery can be submitted for approval.' });
      }
      const proofFilename = typeof payload.delivery_proof === 'string' ? payload.delivery_proof.trim() : '';
      if (proofFilename && !/^[a-zA-Z0-9_-]+\.(?:jpe?g|png|webp|pdf)$/i.test(proofFilename)) {
        return res.status(400).json({ status: 'error', message: 'The delivery proof filename is invalid.' });
      }
      const updated = await submitOrderForDeliveryApproval(orderId, proofFilename || undefined);
      if (!updated) {
        return res.status(409).json({ status: 'error', message: 'This delivery is no longer available for approval.' });
      }
      if (updated.customer_email) {
        void dispatchOrderStatusEmail(updated, {
          status: 'Delivery Requested',
          updatedBy: `${user.first_name} ${user.last_name}`.trim() || 'Rider',
        });
      }
      return res.json({ status: 'success', order: updated });
    }

    if (payload.status === 'Failed') {
      if (assignedOrder.status !== 'Shipped') {
        return res.status(400).json({ status: 'error', message: 'Only an active delivery can be reported as failed.' });
      }
      const reason = typeof payload.reason === 'string' ? payload.reason.trim().slice(0, 250) : '';
      if (!reason) {
        return res.status(400).json({ status: 'error', message: 'A delivery issue reason is required.' });
      }
      const riderName = `${user.first_name} ${user.last_name}`.trim() || 'Rider';
      const notes = [
        assignedOrder.order_notes?.trim(),
        `[Rider Note: ${reason}]`,
      ].filter(Boolean).join('\n');
      const updated = await updateOrderStatus(orderId, 'Failed', notes, {
        reason,
        actor: { id: user.id, name: riderName, role: user.role },
      });
      if (isDatabaseConfigured() && updated) {
        await pgLogActivity({
          actor_id: user.id,
          actor_name: riderName,
          actor_role: user.role,
          action_type: 'rider_delivery_failed',
          entity_type: 'order',
          entity_id: orderId,
          entity_ref: updated.order_number,
          description: `Marked order ${updated.order_number} as Failed: ${reason}`,
          ip_address: req.ip,
        });
      }
      if (updated?.customer_email) {
        void dispatchOrderStatusEmail(updated, {
          status: 'Failed',
          reason,
          updatedBy: `${riderName} (rider)`,
        });
      }
      return res.json({ status: 'success', order: updated });
    }

    return res.status(400).json({ status: 'error', message: 'Riders can only start, complete, or report an assigned delivery.' });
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
    const requiresReason = ['Cancelled', 'Failed', 'Declined'].includes(payload.status);
    const rawReason =
      typeof payload.reason === 'string'
        ? payload.reason
        : typeof payload.cancel_reason === 'string'
          ? payload.cancel_reason
          : '';
    const reason = rawReason.trim().slice(0, 500);

    if (requiresReason && !reason) {
      return res.status(400).json({
        status: 'error',
        message: `Please provide a reason for setting this order to ${payload.status}.`,
      });
    }

    const actor = {
      id: user.id,
      name: `${user.first_name} ${user.last_name}`.trim() || 'Admin',
      role: user.role,
    };

    const updated = await updateOrderStatus(
      orderId,
      payload.status,
      typeof payload.order_notes === 'string' ? payload.order_notes : undefined,
      requiresReason ? { reason, actor } : undefined
    );

    if (isDatabaseConfigured() && updated && requiresReason) {
      const actionType =
        payload.status === 'Cancelled'
          ? 'cancel_order'
          : payload.status === 'Failed'
            ? 'rider_delivery_failed'
            : 'order_status_updated';
      await pgLogActivity({
        actor_id: user.id,
        actor_name: actor.name,
        actor_role: actor.role,
        action_type: actionType,
        entity_type: 'order',
        entity_id: orderId,
        entity_ref: updated.order_number,
        description: `Changed order ${updated.order_number} to ${payload.status}: ${reason}`,
        ip_address: req.ip,
      });
    }

    if (updated?.customer_email) {
      void dispatchOrderStatusEmail(updated, {
        status: updated.status,
        reason: requiresReason
          ? reason
          : typeof payload.order_notes === 'string'
            ? payload.order_notes
            : undefined,
        updatedBy: `${actor.name} (${actor.role})`,
      });
    }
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
    const reason = typeof req.body?.reason === 'string' ? req.body.reason.trim().slice(0, 500) : '';
    if (!reason) {
      return res.status(400).json({ status: 'error', message: 'Please provide a reason for cancelling this order.' });
    }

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

    if (updated?.customer_email) {
      void dispatchOrderStatusEmail(updated, {
        status: 'Cancelled',
        reason,
        updatedBy: `${user.first_name} ${user.last_name}`.trim() + ` (${user.role})`,
      });
    }

    return res.json({ status: 'success', order: updated });
  } catch (err: any) {
    return res.status(500).json({ status: 'error', message: err.message });
  }
});

// POST /api/orders/:id/location
router.post('/:id/location', async (req: Request, res: Response) => {
  try {
    const orderId = Number(req.params.id);
    if (!Number.isSafeInteger(orderId) || orderId <= 0) {
      return res.status(400).json({ status: 'error', message: 'A valid order is required.' });
    }
    const user = await getSessionUser(req);
    if (!user) {
      return res.status(401).json({ status: 'error', message: 'Sign in to update this order.' });
    }
    const locationIds = req.body?.location_ids;
    if (!locationIds || typeof locationIds !== 'object' || Array.isArray(locationIds)) {
      return res.status(400).json({ status: 'error', message: 'Please select a complete delivery location.' });
    }
    const chain = ['province', 'district', 'sector', 'cell', 'village'].map(type => Number(locationIds[type]));
    const result = await pgUpdatePendingOrderLocation(orderId, user.id, chain);
    if (!result) {
      return res.status(409).json({ status: 'error', message: 'This order is no longer pending or does not belong to you.' });
    }
    return res.json({ status: 'success', order: result.order, old_fee: result.old_fee, new_fee: result.new_fee });
  } catch (error) {
    if (error instanceof OrderValidationError) {
      return res.status(error.statusCode).json({ status: 'error', message: error.message });
    }
    console.error('Pending order location update failed:', error);
    return res.status(500).json({ status: 'error', message: 'Unable to update the delivery location.' });
  }
});

// GET /api/orders/track?query=...
router.get('/track', async (req: Request, res: Response) => {
  try {
    const q = String(req.query.query || req.query.order_number || req.query.phone || '').trim();
    if (!q) {
      return res.status(400).json({ status: 'error', message: 'Order number or phone is required.' });
    }
    const byNum = await getOrderByNumber(q);
    if (byNum) return res.json({ status: 'success', order: byNum });

    if (isDatabaseConfigured()) {
      const oRes = await query(
        `SELECT order_number FROM orders
         WHERE deleted_at IS NULL AND shipping_phone = $1
         ORDER BY id DESC LIMIT 1`,
        [q]
      );
      if (oRes.rows[0]?.order_number) {
        const ord = await getOrderByNumber(oRes.rows[0].order_number);
        if (ord) return res.json({ status: 'success', order: ord });
      }
    }
    return res.status(404).json({ status: 'error', message: 'No order found matching that number or phone.' });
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
