'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Order, OrderStatus } from '@/types';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import Swal from 'sweetalert2';

function OrderTrackContent() {
  const searchParams = useSearchParams();
  const initialOrder = searchParams.get('order') || '';

  const { t } = useLanguage();
  const { user } = useAuth();
  const [query, setQuery] = useState(initialOrder);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(false);
  const [searched, setSearched] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [cancelling, setCancelling] = useState(false);

  const fetchOrder = async (searchStr: string) => {
    if (!searchStr.trim()) return;
    setLoading(true);
    setErrorMsg('');
    setSearched(true);
    try {
      const res = await fetch(`/api/orders/${encodeURIComponent(searchStr.trim())}`);
      const data = await res.json();
      if (data.status === 'success' && data.order) {
        setOrder(data.order);
      } else {
        setOrder(null);
        setErrorMsg('No order found matching this number or phone.');
      }
    } catch {
      setErrorMsg('Error tracking order. Please try again.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (initialOrder) {
      fetchOrder(initialOrder);
    }
  }, [initialOrder]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    fetchOrder(query);
  };

  const handleCancelOrder = async () => {
    if (!order) return;
    const { value: reason, isConfirmed } = await Swal.fire({
      title: `Cancel Order #${order.order_number}?`,
      input: 'text',
      inputLabel: 'Reason for cancellation (optional)',
      inputPlaceholder: 'e.g. Ordered by mistake',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Cancel Order',
    });
    if (!isConfirmed) return;
    setCancelling(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: reason || 'Cancelled by customer' }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') {
        throw new Error(data.message || 'Unable to cancel this order.');
      }
      setOrder(data.order || { ...order, status: 'Cancelled' });
      Swal.fire({ icon: 'success', title: 'Order Cancelled', timer: 1500, showConfirmButton: false });
    } catch (err) {
      Swal.fire('Cannot Cancel', err instanceof Error ? err.message : 'Unable to cancel this order.', 'error');
    } finally {
      setCancelling(false);
    }
  };

  const STAGES: { key: OrderStatus; label: string; icon: string }[] = [
    { key: 'Pending', label: 'Order Placed', icon: 'fas fa-receipt' },
    { key: 'Processing', label: 'Processing', icon: 'fas fa-box' },
    { key: 'Shipped', label: 'Dispatched', icon: 'fas fa-truck' },
    { key: 'Delivered', label: 'Delivered', icon: 'fas fa-check-circle' }
  ];

  const getStageIndex = (status: OrderStatus): number => {
    switch (status) {
      case 'Pending': return 0;
      case 'Processing': return 1;
      case 'Shipped':
      case 'Delivery Requested': return 2;
      case 'Delivered': return 3;
      default: return 0;
    }
  };

  const currentStageIndex = order ? getStageIndex(order.status) : 0;

  return (
    <>
      <Header />

      <main className="container py-4 order-track-page" style={{ minHeight: '70vh' }}>
        <div className="track-hero">
          <h1 className="section-title">
            {t('track_your_order')}
          </h1>
          <p className="track-subtitle">{t('track_order_subtitle')}</p>
        </div>

        <form onSubmit={handleSearch} className="track-search-container shadow-sm">
          <div className="d-flex flex-column flex-sm-row gap-2 w-100">
            <input
              type="text"
              className="track-input"
              placeholder="e.g. ORD-7821 or 0788990011"
              value={query}
              onChange={e => setQuery(e.target.value)}
              required
            />
            <button type="submit" disabled={loading} className="track-submit-button">
              <i className="fas fa-search me-2" aria-hidden="true"></i>
              {loading ? '...' : t('track')}
            </button>
          </div>
        </form>

        {errorMsg && (
          <div className="alert alert-warning text-center py-3 shadow-sm mb-4">
            <i className="fas fa-exclamation-triangle me-2"></i> {errorMsg}
          </div>
        )}

        {!order && (
          <div className="order-track-account-prompt">
            <i className="fas fa-user-circle text-primary" aria-hidden="true"></i>
            <h2>Want to see your full order history?</h2>
            <p>Log in to your account to review all past and active orders, or enter your order number above to track a guest order.</p>
            <Link href="/login" className="btn btn-primary rounded-pill px-4">Login / Register</Link>
          </div>
        )}

        {/* Tracked Order Result Card */}
        {order && (
          <div
            className="admin-card p-4 shadow-sm"
            style={{ background: 'var(--card)', borderRadius: '16px', border: '1px solid var(--border)' }}
          >
            {/* Header info */}
            <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 pb-3 border-bottom mb-4">
              <div>
                <span className="text-muted small text-uppercase">Tracking Order</span>
                <h3 className="fw-bold mb-0 text-primary">{order.order_number}</h3>
                <small className="text-muted">{new Date(order.created_at).toLocaleString()}</small>
              </div>
              <div className="text-md-end">
                <span className="badge px-3 py-2 fs-6 text-uppercase" style={{ background: 'var(--accent)', color: '#fff' }}>
                  {order.status}
                </span>
                <div className="fw-bold mt-1 text-primary" style={{ fontSize: '1.15rem' }}>
                  {order.total_amount.toLocaleString()} RWF
                </div>
                <div className="d-flex gap-2 justify-content-md-end mt-2 flex-wrap">
                  <Link
                    href={`/print-order/${encodeURIComponent(order.order_number)}`}
                    className="btn btn-sm btn-outline-primary rounded-pill px-3"
                  >
                    <i className="fas fa-print me-1"></i> Print Receipt
                  </Link>
                  {user && ['Pending', 'Processing'].includes(order.status) && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger rounded-pill px-3"
                      onClick={handleCancelOrder}
                      disabled={cancelling}
                    >
                      <i className="fas fa-times-circle me-1"></i> {cancelling ? 'Cancelling...' : 'Cancel Order'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Visual Multi-Stage Stepper */}
            <div className="py-4 my-2 position-relative">
              <div
                className="d-flex justify-content-between align-items-center position-relative"
                style={{ zIndex: 2 }}
              >
                {STAGES.map((stage, idx) => {
                  const isDone = idx <= currentStageIndex;
                  const isCurrent = idx === currentStageIndex;
                  return (
                    <div key={idx} className="d-flex flex-column align-items-center text-center" style={{ width: '25%' }}>
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center mb-2 shadow-sm"
                        style={{
                          width: '46px',
                          height: '46px',
                          background: isDone ? 'var(--accent)' : 'var(--bg3)',
                          color: isDone ? '#fff' : 'var(--text3)',
                          border: isCurrent ? '3px solid #012a5e' : 'none',
                          fontSize: '1.1rem',
                          transition: 'all 0.3s ease'
                        }}
                      >
                        <i className={stage.icon}></i>
                      </div>
                      <div className={`small ${isDone ? 'fw-bold text-dark' : 'text-muted'}`} style={{ fontSize: '0.78rem' }}>
                        {stage.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Rider Assignment Info */}
            {order.rider_name && (
              <div
                className="p-3 my-3 rounded-3 d-flex align-items-center justify-content-between"
                style={{ background: '#ecfdf5', border: '1px solid #a7f3d0' }}
              >
                <div className="d-flex align-items-center gap-3">
                  <div
                    className="rounded-circle bg-white text-success d-flex align-items-center justify-content-center shadow-sm"
                    style={{ width: '42px', height: '42px', fontSize: '1.2rem' }}
                  >
                    <i className="fas fa-motorcycle"></i>
                  </div>
                  <div>
                    <div className="small text-muted">Assigned Delivery Rider</div>
                    <div className="fw-bold text-dark">{order.rider_name}</div>
                  </div>
                </div>
                {order.rider_phone && (
                  <a
                    href={`tel:${order.rider_phone}`}
                    className="btn btn-sm btn-success rounded-pill px-3 fw-bold"
                  >
                    <i className="fas fa-phone-alt me-1"></i> Call Rider
                  </a>
                )}
              </div>
            )}

            {/* Address & Delivery Notes */}
            <div className="row g-3 my-3">
              <div className="col-md-6">
                <div className="p-3 rounded-3 h-100" style={{ background: 'var(--bg2)', border: '1px solid var(--border)' }}>
                  <div className="fw-bold small text-muted text-uppercase mb-1">{t('delivery_location')}</div>
                  <div className="fw-semibold small">{order.customer_name} ({order.customer_phone})</div>
                  <div className="small text-muted mt-1">{order.shipping_address}</div>
                </div>
              </div>
              <div className="col-md-6">
                <div className="p-3 rounded-3 h-100" style={{ background: 'var(--bg2)', border: '1px solid var(--border)' }}>
                  <div className="fw-bold small text-muted text-uppercase mb-1">Method & Notes</div>
                  <div className="fw-semibold small">{order.shipping_method}</div>
                  <div className="small text-muted mt-1">Payment: {order.payment_method.toUpperCase()} ({order.payment_status})</div>
                  {order.order_notes && (
                    <div className="small text-muted mt-1 fst-italic">Note: &ldquo;{order.order_notes}&rdquo;</div>
                  )}
                </div>
              </div>
            </div>

            {/* Items List */}
            <div className="mt-4 pt-3 border-top">
              <h6 className="fw-bold mb-3">{t('order_details')}</h6>
              <div className="table-responsive">
                <table className="table table-sm align-middle small">
                  <thead>
                    <tr className="text-muted">
                      <th>Product</th>
                      <th>Price</th>
                      <th>Quantity</th>
                      <th className="text-end">Total</th>
                    </tr>
                  </thead>
                  <tbody>
                    {order.items.map((it, idx) => (
                      <tr key={idx}>
                        <td>
                          <span className="fw-bold">{it.product_name}</span>
                          {it.color && <span className="text-muted ms-2">({it.color})</span>}
                        </td>
                        <td>{it.price.toLocaleString()} RWF</td>
                        <td>{it.quantity}</td>
                        <td className="text-end fw-bold">{(it.price * it.quantity).toLocaleString()} RWF</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {!order && searched && !loading && !errorMsg && (
          <div className="text-center py-5 text-muted">
            <i className="fas fa-search fa-3x mb-3 text-muted"></i>
            <h5>No order found</h5>
            <p>Please ensure you entered the exact Order Number (e.g. ORD-7821) or phone number.</p>
          </div>
        )}
      </main>

      <Footer />
    </>
  );
}

export default function OrderTrackPage() {
  return (
    <Suspense fallback={<div className="container py-5 text-center"><div className="spinner-border text-primary" role="status"></div></div>}>
      <OrderTrackContent />
    </Suspense>
  );
}
