'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { Order } from '@/types';

function statusColors(status: string) {
  switch (status.toLowerCase()) {
    case 'delivered':
      return { background: '#dcfce7', color: '#15803d', border: '#86efac' };
    case 'shipped':
      return { background: '#e0f2fe', color: '#0369a1', border: '#7dd3fc' };
    case 'processing':
    case 'delivery requested':
      return { background: '#fef3c7', color: '#b45309', border: '#fde68a' };
    case 'cancelled':
    case 'declined':
    case 'failed':
      return { background: '#fee2e2', color: '#b91c1c', border: '#fca5a5' };
    default:
      return { background: '#fef9c3', color: '#854d0e', border: '#fef08a' };
  }
}

export default function PrintOrderPage() {
  const params = useParams<{ orderNumber: string }>();
  const orderNumber = String(params?.orderNumber || '');
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!orderNumber) return;
    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch(`/api/orders/${encodeURIComponent(orderNumber)}`, { signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok || data.status !== 'success' || !data.order) {
          throw new Error(data.message || 'Order not found.');
        }
        if (!controller.signal.aborted) setOrder(data.order);
      })
      .catch(requestError => {
        if (controller.signal.aborted) return;
        setError(requestError instanceof Error ? requestError.message : 'Unable to load order.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, [orderNumber]);

  const itemsSubtotal = useMemo(
    () => (order?.items || []).reduce((total, item) => total + Number(item.price) * Number(item.quantity), 0),
    [order]
  );

  if (loading) {
    return <div className="container py-5 text-center"><span className="spinner-border text-primary" role="status" /></div>;
  }

  if (error || !order) {
    return (
      <main className="container py-5 text-center">
        <h1 className="h4 fw-bold mb-2">Order Receipt Unavailable</h1>
        <p className="text-muted mb-3">{error || 'Order could not be loaded.'}</p>
        <Link href="/order-track" className="btn btn-primary btn-sm">Back to Order Tracking</Link>
      </main>
    );
  }

  const statusStyle = statusColors(order.status);
  const shippingFee = order.delivery_fee !== undefined && order.delivery_fee !== null
    ? Number(order.delivery_fee)
    : Number(order.shipping_fee ?? Math.max(0, Number(order.total_amount) - itemsSubtotal));
  const discountAmount = Number(order.discount_amount || 0);
  const location = [
    order.shipping_province,
    order.shipping_district,
    order.shipping_sector,
    order.shipping_cell,
    order.shipping_village,
  ].filter(Boolean).join(', ');

  return (
    <main className="order-invoice-shell">
      <style jsx global>{`
        body { margin: 0; background: #f1f5f9; color: #0f172a; font-family: Arial, sans-serif; }
        .order-invoice-shell { padding: 24px 20px; font-size: 13px; line-height: 1.5; }
        .order-invoice-toolbar, .order-invoice-page { max-width: 900px; margin-left: auto; margin-right: auto; }
        .order-invoice-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 8px; margin-bottom: 16px; padding: 12px 20px; background: white; border: 1px solid #e2e8f0; border-radius: 8px; }
        .order-invoice-page { padding: 40px 48px; background: white; border: 1px solid #e2e8f0; border-radius: 8px; box-shadow: 0 4px 24px rgba(0,0,0,.06); }
        .order-invoice-header { text-align: center; padding-bottom: 16px; margin-bottom: 24px; border-bottom: 3px solid #1e3a8a; }
        .order-invoice-grid { display: grid; grid-template-columns: 1fr 1fr; gap: 20px; margin-bottom: 24px; }
        .order-invoice-card { padding: 14px 18px; background: #f8fafc; border: 1px solid #e2e8f0; border-radius: 6px; }
        .order-invoice-card h2 { margin: 0 0 10px; padding-bottom: 6px; border-bottom: 1px solid #e2e8f0; color: #1e3a8a; font-size: 12px; font-weight: 700; text-transform: uppercase; }
        .order-invoice-row { display: flex; justify-content: space-between; gap: 14px; margin-bottom: 6px; }
        .order-invoice-label { color: #64748b; }
        .order-invoice-value { text-align: right; font-weight: 600; overflow-wrap: anywhere; }
        .order-invoice-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 12px; }
        .order-invoice-table th, .order-invoice-table td { padding: 9px 10px; border: 1px solid #d1d5db; vertical-align: middle; }
        .order-invoice-table th { background: #1e3a8a; color: white; }
        .order-invoice-total { width: 320px; margin-left: auto; }
        .order-invoice-total > div { display: flex; justify-content: space-between; padding: 7px 12px; border-bottom: 1px solid #e2e8f0; }
        .order-invoice-total > div:last-child { background: #f1f5f9; border-top: 2px solid #1e3a8a; border-bottom: 2px solid #1e3a8a; color: #1e3a8a; font-size: 15px; font-weight: 800; }
        .order-invoice-footer { display: flex; justify-content: space-between; flex-wrap: wrap; gap: 10px; margin-top: 30px; padding-top: 18px; border-top: 1px dashed #cbd5e1; color: #64748b; font-size: 11px; }
        @media (max-width: 650px) { .order-invoice-shell { padding: 10px; } .order-invoice-page { padding: 22px 12px; } .order-invoice-grid { grid-template-columns: 1fr; gap: 12px; } .order-invoice-toolbar { padding: 10px; } }
        @media print {
          body { background: white !important; padding: 0 !important; }
          .order-invoice-shell { padding: 0 !important; }
          .order-invoice-toolbar { display: none !important; }
          .order-invoice-page { max-width: none !important; padding: 0 !important; border: 0 !important; box-shadow: none !important; }
          .order-invoice-table th, .order-invoice-total > div:last-child { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          @page { size: A4 portrait; margin: 15mm 12mm; }
        }
      `}</style>

      <div className="order-invoice-toolbar">
        <Link href="/user" className="btn btn-outline-secondary btn-sm">
          <i className="fas fa-arrow-left me-1" aria-hidden="true"></i>Back to My Account
        </Link>
        <div className="d-flex gap-2">
          <button type="button" onClick={() => window.print()} className="btn btn-primary btn-sm">
            <i className="fas fa-print me-1" aria-hidden="true"></i>Print Order Details
          </button>
          <button type="button" onClick={() => window.close()} className="btn btn-outline-secondary btn-sm">
            <i className="fas fa-times me-1" aria-hidden="true"></i>Close
          </button>
        </div>
      </div>

      <section className="order-invoice-page">
        <header className="order-invoice-header">
          <img src="/uploads/logo.png" alt="Zora Logo" style={{ maxHeight: '52px', marginBottom: '8px' }} />
          <h1 className="h5 fw-bold mb-1" style={{ color: '#1e3a8a' }}>ZORA ONLINE SHOPPING</h1>
          <h2 className="h6 fw-bold text-uppercase mb-1">Customer Order Report &amp; Invoice</h2>
          <p className="small text-muted mb-0">Official Order Statement · Kigali, Rwanda</p>
        </header>

        <div className="order-invoice-grid">
          <section className="order-invoice-card">
            <h2><i className="fas fa-receipt me-1" aria-hidden="true"></i>Order Identification</h2>
            <div className="order-invoice-row"><span className="order-invoice-label">Tracking Code:</span><strong>{order.order_number}</strong></div>
            <div className="order-invoice-row"><span className="order-invoice-label">Order Date &amp; Time:</span><strong>{new Date(order.created_at).toLocaleString()}</strong></div>
            <div className="order-invoice-row">
              <span className="order-invoice-label">Order Status:</span>
              <strong style={{ padding: '2px 8px', borderRadius: '4px', background: statusStyle.background, color: statusStyle.color, border: `1px solid ${statusStyle.border}` }}>
                {order.status}
              </strong>
            </div>
            <div className="order-invoice-row"><span className="order-invoice-label">Payment Method:</span><strong>{order.payment_method || 'Payment on Delivery'}</strong></div>
          </section>
          <section className="order-invoice-card">
            <h2><i className="fas fa-shipping-fast me-1" aria-hidden="true"></i>Customer &amp; Delivery Info</h2>
            <div className="order-invoice-row"><span className="order-invoice-label">Customer Name:</span><strong>{order.customer_name || 'Valued Customer'}</strong></div>
            <div className="order-invoice-row"><span className="order-invoice-label">Phone Contact:</span><strong>{order.customer_phone || 'N/A'}</strong></div>
            <div className="order-invoice-row"><span className="order-invoice-label">Email:</span><strong>{order.customer_email || 'N/A'}</strong></div>
            <div className="order-invoice-row"><span className="order-invoice-label">Delivery Address:</span><strong>{order.shipping_address || location || 'Kigali, Rwanda'}</strong></div>
          </section>
        </div>

        <div className="table-responsive">
          <table className="order-invoice-table">
            <thead>
              <tr>
                <th>No.</th>
                <th>Product Name</th>
                <th>Color</th>
                <th>Size</th>
                <th className="text-end">Unit Price (RWF)</th>
                <th className="text-center">Qty</th>
                <th className="text-end">Subtotal (RWF)</th>
              </tr>
            </thead>
            <tbody>
              {(order.items || []).map((item, index) => (
                <tr key={item.id}>
                  <td className="text-center">{index + 1}</td>
                  <td><strong>{item.product_name || item.name || 'Product'}</strong></td>
                  <td>{item.color || '-'}</td>
                  <td>{item.size || '-'}</td>
                  <td className="text-end text-nowrap">{Number(item.price).toLocaleString()}</td>
                  <td className="text-center fw-bold">{item.quantity}</td>
                  <td className="text-end text-nowrap fw-bold">{(Number(item.price) * Number(item.quantity)).toLocaleString()} RWF</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>

        <div className="order-invoice-total">
          <div><span>Items Subtotal:</span><strong>{itemsSubtotal.toLocaleString()} RWF</strong></div>
          {discountAmount > 0 && (
            <div style={{ color: '#059669' }}>
              <span>Discount{order.coupon_code ? ` (${order.coupon_code})` : ''}:</span>
              <strong>-{discountAmount.toLocaleString()} RWF</strong>
            </div>
          )}
          <div><span>Delivery Fee:</span><strong>{shippingFee > 0 ? `${shippingFee.toLocaleString()} RWF` : 'Free'}</strong></div>
          <div><span>TOTAL AMOUNT:</span><strong>{Number(order.total_amount).toLocaleString()} RWF</strong></div>
        </div>

        {order.order_notes && <div className="p-3 mt-4 rounded-2" style={{ background: '#f8fafc' }}><strong>Notes:</strong> {order.order_notes}</div>}

        <footer className="order-invoice-footer">
          <strong>Zora Online Shopping Rwanda · Fast Delivery in Kigali · Tel: +250 791 746 046</strong>
          <span>Generated on {new Date().toLocaleString()} · Thank you for shopping with Zora!</span>
        </footer>
      </section>
    </main>
  );
}
