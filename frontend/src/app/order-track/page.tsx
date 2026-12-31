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

function uploadUrl(image?: string | null) {
  if (!image) return '/uploads/default_product.jpg';
  const v = image.trim();
  if (!v) return '/uploads/default_product.jpg';
  if (/^(https?:)?\/\//i.test(v)) return v;
  return `/uploads/${v.replace(/^\/?uploads\//i, '').replace(/^\/+/, '')}`;
}

function getStatusBadgeStyle(status: string): React.CSSProperties {
  switch ((status || '').toLowerCase()) {
    case 'delivered':
      return { background: '#16a34a', color: '#fff' };
    case 'cancelled':
    case 'declined':
    case 'failed':
      return { background: '#dc2626', color: '#fff' };
    case 'shipped':
    case 'delivery requested':
      return { background: '#0284c7', color: '#fff' };
    case 'processing':
      return { background: '#2563eb', color: '#fff' };
    default:
      return { background: '#2563eb', color: '#fff' };
  }
}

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
      const res = await fetch(`/api/orders/${encodeURIComponent(searchStr.trim())}`, { cache: 'no-store' });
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
      void fetchOrder(initialOrder);
    }
  }, [initialOrder]);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    void fetchOrder(query);
  };

  const handleCancelOrder = async () => {
    if (!order) return;
    const { value: reason, isConfirmed } = await Swal.fire({
      title: `Cancel Order #${order.order_number}?`,
      text: 'Please tell us why you want to cancel this order.',
      input: 'textarea',
      inputPlaceholder: 'e.g. Ordered by mistake, changed my mind...',
      inputAttributes: {
        'aria-label': 'Reason for cancellation',
        maxlength: '500',
        rows: '3',
      },
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Cancel Order',
      cancelButtonText: 'Keep Order',
      reverseButtons: true,
      inputValidator: (value) => {
        if (!value || !value.trim()) {
          return 'Please enter a reason for cancelling this order.';
        }
        return null;
      },
    });
    if (!isConfirmed) return;
    const trimmedReason = String(reason || '').trim();
    setCancelling(true);
    try {
      const res = await fetch(`/api/orders/${order.id}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: trimmedReason }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') {
        throw new Error(data.message || 'Unable to cancel this order.');
      }
      setOrder(data.order || { ...order, status: 'Cancelled', cancel_reason: trimmedReason });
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
    { key: 'Delivered', label: 'Delivered', icon: 'fas fa-check-circle' },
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

  // Compute accurate financial breakdown for the summary table
  const itemsSubtotal = order
    ? (order.items || []).reduce((sum, it) => sum + Number(it.price || 0) * Number(it.quantity || 0), 0)
    : 0;
  const totalAmount = order ? Number(order.total_amount || 0) : 0;
  const hasExplicitFee = order !== null && (order.delivery_fee !== undefined && order.delivery_fee !== null);
  const deliveryFee = order
    ? hasExplicitFee
      ? Math.max(0, Number(order.delivery_fee))
      : Number(order.shipping_fee || 0) > 0
        ? Number(order.shipping_fee)
        : totalAmount > itemsSubtotal
          ? totalAmount - itemsSubtotal
          : 0
    : 0;
  const hasExplicitDiscount = order !== null && (order.discount_amount !== undefined && order.discount_amount !== null);
  const discountAmount = order
    ? hasExplicitDiscount
      ? Math.max(0, Number(order.discount_amount))
      : Math.max(0, Math.round(itemsSubtotal + deliveryFee - totalAmount))
    : 0;
  const finalTotal = totalAmount > 0 ? totalAmount : Math.max(0, itemsSubtotal - discountAmount) + deliveryFee;
  const totalQuantity = order
    ? (order.items || []).reduce((sum, it) => sum + Number(it.quantity || 0), 0)
    : 0;

  return (
    <>
      <Header />

      <main className="container py-3 py-md-4 order-track-page" style={{ minHeight: '70vh' }}>
        <div className="track-hero">
          <h1 className="section-title">{t('track_your_order')}</h1>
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
              <i className="fas fa-search me-1" aria-hidden="true"></i>
              {loading ? '...' : t('track')}
            </button>
          </div>
        </form>

        {errorMsg && (
          <div className="alert alert-warning text-center py-2 px-3 shadow-sm mb-3">
            <i className="fas fa-exclamation-triangle me-2"></i> {errorMsg}
          </div>
        )}

        {!order && (
          <div className="order-track-account-prompt">
            <i className="fas fa-user-circle text-primary" aria-hidden="true"></i>
            <h2>Want to see your full order history?</h2>
            <p>Log in to your account to review all past and active orders, or enter your order number above to track a guest order.</p>
            <Link href="/login" className="btn btn-sm btn-primary rounded-pill px-4">Login / Register</Link>
          </div>
        )}

        {/* Tracked Order Result Card (Compact font sizes + full details + delivery fee & grand total table) */}
        {order && (
          <div
            className="admin-card p-3 p-md-4 shadow-sm"
            style={{ background: 'var(--card)', borderRadius: '14px', border: '1px solid var(--border)' }}
          >
            {/* Header info */}
            <div className="d-flex justify-content-between align-items-start flex-wrap gap-2 pb-3 border-bottom mb-3" style={{ borderColor: 'var(--border)' }}>
              <div>
                <div className="text-muted text-uppercase fw-semibold" style={{ fontSize: '0.66rem', letterSpacing: '0.06em' }}>
                  Tracking Order
                </div>
                <div className="fw-bold text-primary" style={{ fontSize: '1.22rem', lineHeight: 1.2 }}>
                  {order.order_number}
                </div>
                <div className="text-muted mt-1" style={{ fontSize: '0.73rem' }}>
                  <i className="far fa-calendar-alt me-1" aria-hidden="true"></i>
                  Placed on {new Date(order.created_at).toLocaleString('en-US', {
                    month: 'short',
                    day: '2-digit',
                    year: 'numeric',
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </div>
              </div>
              <div className="text-md-end">
                <span
                  className="badge px-3 py-1 text-uppercase rounded-pill fw-bold"
                  style={{ ...getStatusBadgeStyle(order.status), fontSize: '0.68rem', letterSpacing: '0.04em' }}
                >
                  {order.status}
                </span>
                <div className="fw-bold mt-1 text-primary" style={{ fontSize: '1rem' }}>
                  {finalTotal.toLocaleString()} RWF
                </div>
                <div className="d-flex gap-2 justify-content-md-end mt-2 flex-wrap">
                  <Link
                    href={`/print-order/${encodeURIComponent(order.order_number)}`}
                    target="_blank"
                    className="btn btn-sm btn-outline-primary rounded-pill px-3 py-1"
                    style={{ fontSize: '0.74rem' }}
                  >
                    <i className="fas fa-print me-1"></i> Print Receipt
                  </Link>
                  {user && ['Pending', 'Processing'].includes(order.status) && (
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger rounded-pill px-3 py-1"
                      style={{ fontSize: '0.74rem' }}
                      onClick={handleCancelOrder}
                      disabled={cancelling}
                    >
                      <i className="fas fa-times-circle me-1"></i> {cancelling ? 'Cancelling...' : 'Cancel Order'}
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* Visual Multi-Stage Stepper (Compact) */}
            <div className="py-3 my-1 position-relative">
              <div
                className="d-flex justify-content-between align-items-center position-relative"
                style={{ zIndex: 2 }}
              >
                {STAGES.map((stage, idx) => {
                  const isDone = idx <= currentStageIndex && !['Cancelled', 'Declined', 'Failed'].includes(order.status);
                  const isCurrent = idx === currentStageIndex && !['Cancelled', 'Declined', 'Failed'].includes(order.status);
                  return (
                    <div key={idx} className="d-flex flex-column align-items-center text-center" style={{ width: '25%' }}>
                      <div
                        className="rounded-circle d-flex align-items-center justify-content-center mb-1 shadow-sm"
                        style={{
                          width: '36px',
                          height: '36px',
                          background: isDone ? 'var(--accent)' : 'var(--bg3)',
                          color: isDone ? '#fff' : 'var(--text3)',
                          border: isCurrent ? '2.5px solid #012a5e' : '1px solid var(--border)',
                          fontSize: '0.88rem',
                          transition: 'all 0.3s ease',
                        }}
                      >
                        <i className={stage.icon}></i>
                      </div>
                      <div
                        className={isDone ? 'fw-bold' : 'text-muted'}
                        style={{ fontSize: '0.71rem', color: isDone ? 'var(--text)' : undefined }}
                      >
                        {stage.label}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* Reason Banner for Cancelled / Declined / Failed Orders */}
            {['Cancelled', 'Declined', 'Failed'].includes(order.status) && (
              <div className="alert alert-danger border-0 py-2 px-3 my-2" style={{ borderRadius: '10px', fontSize: '0.76rem' }}>
                <div className="fw-bold mb-1">
                  <i className="fas fa-exclamation-circle me-1"></i>
                  Order {order.status}
                  {order.cancelled_at && (
                    <span className="fw-normal text-muted ms-2">
                      • {new Date(order.cancelled_at).toLocaleString()}
                    </span>
                  )}
                </div>
                {order.cancel_reason && <div><strong>Reason:</strong> {order.cancel_reason}</div>}
              </div>
            )}

            {/* Rider Assignment Info */}
            {order.rider_name && (
              <div
                className="p-2 px-3 my-3 rounded-3 d-flex align-items-center justify-content-between flex-wrap gap-2"
                style={{ background: '#ecfdf5', border: '1px solid #a7f3d0' }}
              >
                <div className="d-flex align-items-center gap-2">
                  <div
                    className="rounded-circle bg-white text-success d-flex align-items-center justify-content-center shadow-sm"
                    style={{ width: '34px', height: '34px', fontSize: '0.95rem' }}
                  >
                    <i className="fas fa-motorcycle"></i>
                  </div>
                  <div>
                    <div className="text-muted" style={{ fontSize: '0.67rem' }}>Assigned Delivery Rider</div>
                    <div className="fw-bold text-dark" style={{ fontSize: '0.82rem' }}>{order.rider_name}</div>
                  </div>
                </div>
                {order.rider_phone && (
                  <a
                    href={`tel:${order.rider_phone}`}
                    className="btn btn-sm btn-success rounded-pill px-3 py-1 fw-semibold"
                    style={{ fontSize: '0.74rem' }}
                  >
                    <i className="fas fa-phone-alt me-1"></i> Call {order.rider_phone}
                  </a>
                )}
              </div>
            )}

            {/* Detailed Information Cards */}
            <div className="row g-2 g-md-3 my-2">
              {/* Customer & Contact Info */}
              <div className="col-md-4">
                <div className="p-3 rounded-3 h-100" style={{ background: 'var(--bg2)', border: '1px solid var(--border)', fontSize: '0.75rem' }}>
                  <div className="fw-bold text-uppercase mb-2 d-flex align-items-center gap-1" style={{ fontSize: '0.66rem', color: 'var(--accent)', letterSpacing: '0.05em' }}>
                    <i className="fas fa-user"></i>
                    <span>Customer Details</span>
                  </div>
                  <div className="mb-1"><span className="text-muted">Name:</span> <strong style={{ color: 'var(--text)' }}>{order.customer_name}</strong></div>
                  <div className="mb-1"><span className="text-muted">Phone:</span> <strong style={{ color: 'var(--text)' }}>{order.customer_phone || 'N/A'}</strong></div>
                  {order.customer_email && (
                    <div className="text-truncate" title={order.customer_email}>
                      <span className="text-muted">Email:</span> <strong style={{ color: 'var(--text)' }}>{order.customer_email}</strong>
                    </div>
                  )}
                </div>
              </div>

              {/* Full Delivery Address Breakdown */}
              <div className="col-md-4">
                <div className="p-3 rounded-3 h-100" style={{ background: 'var(--bg2)', border: '1px solid var(--border)', fontSize: '0.75rem' }}>
                  <div className="fw-bold text-uppercase mb-2 d-flex align-items-center gap-1" style={{ fontSize: '0.66rem', color: 'var(--accent)', letterSpacing: '0.05em' }}>
                    <i className="fas fa-map-marker-alt"></i>
                    <span>{t('delivery_location')}</span>
                  </div>
                  {order.shipping_province && (
                    <div className="mb-1"><span className="text-muted">Province:</span> <strong style={{ color: 'var(--text)' }}>{order.shipping_province}</strong></div>
                  )}
                  {order.shipping_district && (
                    <div className="mb-1"><span className="text-muted">District:</span> <strong style={{ color: 'var(--text)' }}>{order.shipping_district}</strong></div>
                  )}
                  {order.shipping_sector && (
                    <div className="mb-1"><span className="text-muted">Sector:</span> <strong style={{ color: 'var(--text)' }}>{order.shipping_sector}</strong></div>
                  )}
                  {order.shipping_cell && (
                    <div className="mb-1"><span className="text-muted">Cell:</span> <strong style={{ color: 'var(--text)' }}>{order.shipping_cell}</strong></div>
                  )}
                  {order.shipping_village && (
                    <div className="mb-1"><span className="text-muted">Village:</span> <strong style={{ color: 'var(--text)' }}>{order.shipping_village}</strong></div>
                  )}
                  {!order.shipping_province && !order.shipping_district && (
                    <div className="text-muted">{order.shipping_address || 'N/A'}</div>
                  )}
                  {order.shipping_gate && (
                    <div className="mt-1"><span className="text-muted">Landmark/Gate:</span> <strong style={{ color: 'var(--text)' }}>{order.shipping_gate}</strong></div>
                  )}
                </div>
              </div>

              {/* Delivery, Payment & Notes */}
              <div className="col-md-4">
                <div className="p-3 rounded-3 h-100" style={{ background: 'var(--bg2)', border: '1px solid var(--border)', fontSize: '0.75rem' }}>
                  <div className="fw-bold text-uppercase mb-2 d-flex align-items-center gap-1" style={{ fontSize: '0.66rem', color: 'var(--accent)', letterSpacing: '0.05em' }}>
                    <i className="fas fa-credit-card"></i>
                    <span>Payment &amp; Delivery</span>
                  </div>
                  <div className="mb-1"><span className="text-muted">Delivery Fee:</span> <strong className="text-primary">{deliveryFee > 0 ? `${deliveryFee.toLocaleString()} RWF` : 'Free (0 RWF)'}</strong></div>
                  <div className="mb-1"><span className="text-muted">Payment:</span> <strong style={{ color: 'var(--text)' }}>{order.payment_method}</strong></div>
                  <div className="mb-1">
                    <span className="text-muted">Pay Status:</span>{' '}
                    <span
                      className="badge rounded-pill"
                      style={{
                        fontSize: '0.63rem',
                        background: order.payment_status === 'Paid' ? '#dcfce7' : '#fef3c7',
                        color: order.payment_status === 'Paid' ? '#166534' : '#b45309',
                      }}
                    >
                      {order.payment_status || 'Pending'}
                    </span>
                  </div>
                  <div className="mb-1"><span className="text-muted">Items Count:</span> <strong style={{ color: 'var(--text)' }}>{totalQuantity} item(s)</strong></div>
                  {order.order_notes && (
                    <div className="mt-1 fst-italic text-muted">Note: &ldquo;{order.order_notes}&rdquo;</div>
                  )}
                </div>
              </div>
            </div>

            {/* Order Items & Totals Table (Shows Delivery Fee + Grand Total) */}
            <div className="mt-3 pt-3 border-top" style={{ borderColor: 'var(--border)' }}>
              <div className="d-flex justify-content-between align-items-center mb-2">
                <h6 className="fw-bold mb-0" style={{ fontSize: '0.84rem', color: 'var(--text)' }}>
                  <i className="fas fa-box-open me-1 text-primary"></i> {t('order_details')}
                </h6>
                <span className="text-muted" style={{ fontSize: '0.72rem' }}>
                  {(order.items || []).length} product line(s) · {totalQuantity} unit(s)
                </span>
              </div>

              <div className="table-responsive rounded-3 border" style={{ borderColor: 'var(--border)' }}>
                <table className="table table-sm align-middle mb-0" style={{ fontSize: '0.76rem' }}>
                  <thead style={{ background: 'var(--bg2)' }}>
                    <tr className="text-muted text-uppercase" style={{ fontSize: '0.64rem', letterSpacing: '0.04em' }}>
                      <th className="py-2 px-3">#</th>
                      <th className="py-2 px-2">Product</th>
                      <th className="py-2 px-2 text-end">Unit Price</th>
                      <th className="py-2 px-2 text-center">Qty</th>
                      <th className="py-2 px-3 text-end">Subtotal</th>
                    </tr>
                  </thead>
                  <tbody>
                    {(order.items || []).map((it, idx) => (
                      <tr key={idx} style={{ borderColor: 'var(--border)' }}>
                        <td className="px-3 text-muted">{idx + 1}</td>
                        <td className="px-2 py-2">
                          <div className="d-flex align-items-center gap-2">
                            <img
                              src={uploadUrl(it.image)}
                              alt={it.product_name}
                              className="rounded border flex-shrink-0"
                              style={{ width: '34px', height: '34px', objectFit: 'cover', borderColor: 'var(--border)' }}
                              onError={e => {
                                (e.currentTarget as HTMLImageElement).src = '/uploads/default_product.jpg';
                              }}
                            />
                            <div>
                              <div className="fw-semibold" style={{ color: 'var(--text)', fontSize: '0.77rem' }}>
                                {it.product_name}
                              </div>
                              {(it.color || it.size) && (
                                <div className="text-muted" style={{ fontSize: '0.67rem' }}>
                                  {it.color && <span>Color: <strong>{it.color}</strong></span>}
                                  {it.color && it.size && <span className="mx-1">•</span>}
                                  {it.size && <span>Size: <strong>{it.size}</strong></span>}
                                </div>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="px-2 text-end text-nowrap" style={{ color: 'var(--text2)' }}>
                          {Number(it.price).toLocaleString()} RWF
                        </td>
                        <td className="px-2 text-center">
                          <span className="badge rounded-pill" style={{ background: 'var(--bg3)', color: 'var(--text)', fontSize: '0.68rem' }}>
                            x{it.quantity}
                          </span>
                        </td>
                        <td className="px-3 text-end fw-semibold text-nowrap" style={{ color: 'var(--text)' }}>
                          {(Number(it.price) * Number(it.quantity)).toLocaleString()} RWF
                        </td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot style={{ background: 'var(--bg2)', borderTop: '2px solid var(--border)' }}>
                    <tr>
                      <td colSpan={4} className="py-2 px-3 text-end text-muted fw-semibold">
                        Items Subtotal
                      </td>
                      <td className="py-2 px-3 text-end fw-semibold text-nowrap" style={{ color: 'var(--text)' }}>
                        {itemsSubtotal.toLocaleString()} RWF
                      </td>
                    </tr>
                    {discountAmount > 0 && (
                      <tr>
                        <td colSpan={4} className="py-1 px-3 text-end text-success fw-semibold">
                          Discount{order.coupon_code ? ` (${order.coupon_code})` : ''}
                        </td>
                        <td className="py-1 px-3 text-end text-success fw-semibold text-nowrap">
                          -{discountAmount.toLocaleString()} RWF
                        </td>
                      </tr>
                    )}
                    <tr>
                      <td colSpan={4} className="py-2 px-3 text-end text-muted fw-semibold">
                        <i className="fas fa-truck me-1 text-primary" aria-hidden="true"></i>
                        Delivery Fee
                      </td>
                      <td className="py-2 px-3 text-end fw-semibold text-nowrap" style={{ color: 'var(--text)' }}>
                        {deliveryFee > 0 ? `${deliveryFee.toLocaleString()} RWF` : '0 RWF (Free)'}
                      </td>
                    </tr>
                    <tr style={{ background: 'rgba(37, 99, 235, 0.08)', borderTop: '1px solid rgba(37, 99, 235, 0.25)' }}>
                      <td colSpan={4} className="py-2 px-3 text-end fw-bold text-uppercase" style={{ color: 'var(--text)', fontSize: '0.78rem' }}>
                        Grand Total (Final Result)
                      </td>
                      <td className="py-2 px-3 text-end fw-bold text-primary text-nowrap" style={{ fontSize: '0.94rem' }}>
                        {finalTotal.toLocaleString()} RWF
                      </td>
                    </tr>
                  </tfoot>
                </table>
              </div>
            </div>
          </div>
        )}

        {!order && searched && !loading && !errorMsg && (
          <div className="text-center py-5 text-muted" style={{ fontSize: '0.84rem' }}>
            <i className="fas fa-search fa-2x mb-2 text-muted"></i>
            <h5 style={{ fontSize: '1rem' }}>No order found</h5>
            <p className="mb-0">Please ensure you entered the exact Order Number (e.g. ORD-7821) or phone number.</p>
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
