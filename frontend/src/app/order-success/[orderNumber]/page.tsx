'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Order } from '@/types';

export default function OrderSuccessPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = React.use(params);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch(`/api/orders/${orderNumber}`)
      .then(res => res.json())
      .then(data => {
        if (data.status === 'success' && data.order) {
          setOrder(data.order);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [orderNumber]);

  return (
    <>
      <Header />

      <div className="container py-5 text-center" style={{ maxWidth: '680px' }}>
        <div
          className="order-success-icon mb-3"
          style={{
            width: '84px',
            height: '84px',
            borderRadius: '50%',
            background: 'rgba(16, 185, 129, 0.15)',
            border: '3px solid #10b981',
            display: 'inline-flex',
            alignItems: 'center',
            justifyContent: 'center',
            fontSize: '2.5rem',
            color: '#10b981'
          }}
        >
          <i className="fas fa-check"></i>
        </div>

        <h1 className="fw-bold mb-2" style={{ color: 'var(--primary)', fontSize: '2rem' }}>
          Thank You For Your Order!
        </h1>
        <p className="text-muted mb-4">
          Your order <strong>#{orderNumber}</strong> has been received and is now being prepared by our logistics team.
        </p>

        {loading ? (
          <div className="spinner-border text-primary" role="status"></div>
        ) : order ? (
          <div
            className="text-start p-4 mb-4 shadow-sm"
            style={{ background: 'var(--card)', borderRadius: '16px', border: '1px solid var(--border)' }}
          >
            <div className="d-flex justify-content-between align-items-center pb-3 border-bottom mb-3">
              <div>
                <span className="text-muted small">Status:</span>
                <span className="badge bg-warning text-dark ms-2">{order.status}</span>
              </div>
              <div className="fw-bold" style={{ color: '#3b82f6', fontSize: '1.2rem' }}>
                {order.total_amount.toLocaleString()} RFW
              </div>
            </div>

            <div className="mb-3">
              <div className="fw-bold small text-muted text-uppercase mb-1">Customer & Delivery Details</div>
              <div className="fw-semibold">{order.customer_name} ({order.customer_phone})</div>
              <div className="small text-muted">{order.shipping_address}</div>
            </div>

            <div className="mb-3">
              <div className="fw-bold small text-muted text-uppercase mb-1">Purchased Items</div>
              <ul className="list-group list-group-flush small">
                {order.items.map((item, idx) => (
                  <li key={idx} className="list-group-item px-0 d-flex justify-content-between align-items-center bg-transparent">
                    <div>
                      <span className="fw-bold">{item.product_name}</span>
                      <span className="text-muted ms-2">x{item.quantity}</span>
                      {item.color && <small className="text-muted ms-2">({item.color})</small>}
                    </div>
                    <span className="fw-semibold">{(item.price * item.quantity).toLocaleString()} RFW</span>
                  </li>
                ))}
              </ul>
            </div>

            <div className="p-3 rounded-2" style={{ background: 'var(--bg3)', fontSize: '0.82rem' }}>
              <i className="fas fa-motorcycle text-primary me-2"></i>
              Estimated Kigali delivery: <strong>2–4 Hours</strong>. A rider will call you upon arrival.
            </div>
          </div>
        ) : null}

        <div className="d-flex justify-content-center gap-3 flex-wrap">
          <Link
            href={`/order-track?order=${orderNumber}`}
            className="btn btn-hero text-decoration-none px-4 py-2 fw-bold"
          >
            <i className="fas fa-search-location me-2"></i> Track Your Order
          </Link>
          <Link
            href={`/print-order/${orderNumber}`}
            className="btn btn-outline-primary text-decoration-none px-4 py-2 fw-semibold"
          >
            <i className="fas fa-print me-2"></i> Print Receipt
          </Link>
          <Link
            href="/shop"
            className="btn btn-hero-outline text-decoration-none px-4 py-2"
          >
            Continue Shopping
          </Link>
        </div>
      </div>

      <Footer />
    </>
  );
}
