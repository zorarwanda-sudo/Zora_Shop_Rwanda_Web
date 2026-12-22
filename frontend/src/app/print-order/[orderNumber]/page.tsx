'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams } from 'next/navigation';
import type { Order } from '@/types';

export default function PrintOrderPage() {
  const params = useParams();
  const orderNumber = String(params?.orderNumber || '');
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!orderNumber) return;
    fetch(`/api/orders/${encodeURIComponent(orderNumber)}`)
      .then(async r => {
        const d = await r.json();
        if (!r.ok || d.status !== 'success' || !d.order) {
          throw new Error(d.message || 'Order not found.');
        }
        setOrder(d.order);
      })
      .catch(err => setError(err instanceof Error ? err.message : 'Unable to load order.'))
      .finally(() => setLoading(false));
  }, [orderNumber]);

  if (loading) {
    return (
      <div className="container py-5 text-center">
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  if (error || !order) {
    return (
      <div className="container py-5 text-center">
        <h1 className="h4 fw-bold mb-2">Order Receipt Unavailable</h1>
        <p className="text-muted mb-3">{error || 'Order could not be loaded.'}</p>
        <Link href="/order-track" className="btn btn-primary btn-sm">Back to Order Tracking</Link>
      </div>
    );
  }

  return (
    <div style={{ background: '#f8fafc', minHeight: '100vh', padding: '24px 12px', color: '#0f172a' }}>
      <div className="container" style={{ maxWidth: '820px' }}>
        <div className="d-flex justify-content-between align-items-center mb-3 no-print">
          <Link href={`/order-track?order=${encodeURIComponent(order.order_number)}`} className="btn btn-outline-secondary btn-sm">
            <i className="fas fa-arrow-left me-1"></i> Back
          </Link>
          <button type="button" onClick={() => window.print()} className="btn btn-primary btn-sm fw-semibold">
            <i className="fas fa-print me-1"></i> Print Receipt
          </button>
        </div>

        <div className="bg-white rounded-4 shadow-sm p-4 p-md-5 border">
          <div className="d-flex flex-wrap justify-content-between align-items-start gap-3 pb-4 border-bottom mb-4">
            <div>
              <img src="/uploads/logo.png" alt="ZORA" style={{ height: '42px', objectFit: 'contain' }} />
              <div className="text-muted small mt-2">Zora Online Shopping Rwanda · Kigali, Rwanda</div>
              <div className="text-muted small">+250 785 242 513</div>
            </div>
            <div className="text-md-end">
              <div className="text-uppercase text-muted small fw-bold">Order Receipt</div>
              <div className="h4 fw-bold mb-1" style={{ color: '#2563eb' }}>{order.order_number}</div>
              <div className="small text-muted">{new Date(order.created_at).toLocaleString()}</div>
              <span className="badge bg-primary mt-2">{order.status}</span>
            </div>
          </div>

          <div className="row g-4 mb-4">
            <div className="col-md-6">
              <div className="text-uppercase small text-muted fw-bold mb-1">Customer</div>
              <div className="fw-semibold">{order.customer_name}</div>
              <div className="small text-muted">{order.customer_phone}</div>
              {order.customer_email && <div className="small text-muted">{order.customer_email}</div>}
            </div>
            <div className="col-md-6">
              <div className="text-uppercase small text-muted fw-bold mb-1">Delivery &amp; Payment</div>
              <div className="small">{order.shipping_address || 'Standard Kigali Delivery'}</div>
              <div className="small text-muted">
                {[order.shipping_sector, order.shipping_district, order.shipping_province].filter(Boolean).join(', ')}
              </div>
              <div className="small mt-1">
                <strong>Method:</strong> {order.shipping_method} · <strong>Payment:</strong> {order.payment_method}
              </div>
            </div>
          </div>

          <div className="table-responsive mb-4">
            <table className="table table-bordered align-middle mb-0">
              <thead className="table-light">
                <tr>
                  <th>Item</th>
                  <th className="text-center" style={{ width: '80px' }}>Qty</th>
                  <th className="text-end" style={{ width: '130px' }}>Unit Price</th>
                  <th className="text-end" style={{ width: '140px' }}>Line Total</th>
                </tr>
              </thead>
              <tbody>
                {(order.items || []).map(item => (
                  <tr key={item.id}>
                    <td>
                      <div className="fw-semibold">{item.product_name || item.name}</div>
                      {(item.color || item.size) && (
                        <div className="small text-muted">
                          {[item.color, item.size].filter(Boolean).join(' · ')}
                        </div>
                      )}
                    </td>
                    <td className="text-center">{item.quantity}</td>
                    <td className="text-end">{Number(item.price).toLocaleString()} RWF</td>
                    <td className="text-end fw-semibold">
                      {(Number(item.price) * Number(item.quantity)).toLocaleString()} RWF
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="d-flex justify-content-end">
            <div style={{ minWidth: '240px' }}>
              <div className="d-flex justify-content-between py-2 border-top fw-bold fs-5">
                <span>Total</span>
                <span style={{ color: '#2563eb' }}>{Number(order.total_amount).toLocaleString()} RWF</span>
              </div>
            </div>
          </div>

          {order.order_notes && (
            <div className="mt-4 p-3 rounded-3 bg-light small">
              <strong>Notes:</strong> {order.order_notes}
            </div>
          )}

          <div className="text-center text-muted small mt-5 pt-3 border-top">
            Thank you for shopping with Zora Shop Rwanda!
          </div>
        </div>
      </div>
    </div>
  );
}
