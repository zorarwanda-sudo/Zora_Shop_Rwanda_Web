'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Swal from 'sweetalert2';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Order } from '@/types';
import { productUrl } from '@/lib/productUrl';

function formatMoney(amount: number): string {
  return `${Math.round(Number(amount || 0)).toLocaleString('en-US')} RWF`;
}

function getUploadUrl(img?: string | null): string {
  if (!img) return '/uploads/default_product.jpg';
  const v = img.trim();
  if (!v) return '/uploads/default_product.jpg';
  if (/^(https?:)?\/\//i.test(v)) return v;
  return `/uploads/${v.replace(/^\/?uploads\//i, '').replace(/^\/+/, '')}`;
}

function splitVariantLabels(color?: string | null, size?: string | null): { color: string; size: string } {
  let c = String(color || '').trim();
  let s = String(size || '').trim();
  if (!s && c) {
    if (c.includes(' / ')) {
      const parts = c.split(' / ');
      c = parts[0].trim();
      s = parts.slice(1).join(' / ').trim();
    } else if (c.includes(' - ')) {
      const parts = c.split(' - ');
      c = parts[0].trim();
      s = parts.slice(1).join(' - ').trim();
    }
  }
  return { color: c, size: s };
}

function getStatusBadgeClass(status?: string | null): string {
  switch (String(status || 'Pending')) {
    case 'Delivered':
      return 'bg-success text-white';
    case 'Shipped':
      return 'bg-info text-dark';
    case 'Processing':
      return 'bg-primary text-white';
    case 'Cancelled':
    case 'Declined':
      return 'bg-danger text-white';
    case 'Failed':
      return 'bg-warning text-dark';
    default:
      return 'bg-warning text-dark';
  }
}

export default function OrderSuccessPage({ params }: { params: Promise<{ orderNumber: string }> }) {
  const { orderNumber } = React.use(params);
  const [order, setOrder] = useState<Order | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [showAppreciation, setShowAppreciation] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    const loadOrder = async () => {
      try {
        const response = await fetch(`/api/orders/${encodeURIComponent(orderNumber)}`, {
          signal: controller.signal,
          cache: 'no-store',
        });
        const data = await response.json();
        if (!response.ok || data.status !== 'success' || !data.order) {
          throw new Error(data.message || 'Order not found.');
        }
        if (!controller.signal.aborted) {
          setOrder(data.order);
          setShowAppreciation(true);
        }
      } catch (requestError) {
        if (!controller.signal.aborted) {
          setError(requestError instanceof Error ? requestError.message : 'Unable to load order details.');
        }
      } finally {
        if (!controller.signal.aborted) setLoading(false);
      }
    };

    void loadOrder();
    return () => controller.abort();
  }, [orderNumber]);

  useEffect(() => {
    if (!showAppreciation) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowAppreciation(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [showAppreciation]);

  const items = Array.isArray(order?.items) ? order!.items : [];
  const itemsSubtotal = items.reduce(
    (total, item) => total + Number(item.price || 0) * Math.max(1, Number(item.quantity || 1)),
    0
  );
  const totalAmount = Number(order?.total_amount || 0);
  const shippingAndFees =
    order?.delivery_fee !== undefined && order?.delivery_fee !== null
      ? Math.max(0, Number(order.delivery_fee))
      : Number(order?.shipping_fee || 0) > 0
        ? Math.max(0, Number(order?.shipping_fee))
        : totalAmount > itemsSubtotal
          ? totalAmount - itemsSubtotal
          : 0;
  const discountAmount =
    order?.discount_amount !== undefined && order?.discount_amount !== null
      ? Math.max(0, Number(order.discount_amount))
      : Math.max(0, Math.round(itemsSubtotal + shippingAndFees - totalAmount));

  const ussdAmount = Math.round(totalAmount);
  const ussdCodeDisplay = `*182*8*1* 675349*${ussdAmount}#`;
  const ussdCodeDial = `*182*8*1*675349*${ussdAmount}#`;
  const ussdLink = `tel:${encodeURIComponent(ussdCodeDial)}`;
  const isCashOnDelivery = /cash|cod/i.test(order?.payment_method || '');
  const emailDisplay = order?.customer_email || 'N/A';
  const trackHref = `/order-track?order=${encodeURIComponent(order?.order_number || orderNumber)}`;

  const handleCopyUssd = async () => {
    try {
      await navigator.clipboard.writeText(ussdCodeDial);
      void Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: `Copied ${ussdCodeDial}`,
        timer: 1800,
        showConfirmButton: false,
      });
    } catch {
      // ignore clipboard errors
    }
  };

  return (
    <>
      <Header />

      <main className="container py-5">
        {loading ? (
          <div className="text-center py-5" role="status">
            <span className="spinner-border text-primary" aria-hidden="true"></span>
            <p className="text-muted small mt-2 mb-0">Loading your order confirmation...</p>
          </div>
        ) : !order ? (
          <div className="text-center py-5">
            <i className="fas fa-exclamation-circle text-warning mb-3" style={{ fontSize: '3rem' }} aria-hidden="true"></i>
            <h1 className="h4 fw-bold mb-2">Order Details Unavailable</h1>
            <p className="text-muted mb-3">{error || 'Order could not be loaded.'}</p>
            <Link href={trackHref} className="btn btn-primary rounded-pill px-4">
              Track Your Order
            </Link>
          </div>
        ) : (
          <>
            {/* Confirmation Header matching order_success.php */}
            <div className="text-center mb-5">
              <i className="fas fa-check-circle text-success mb-3" style={{ fontSize: '4rem' }} aria-hidden="true"></i>
              <h1 className="section-title mb-2" style={{ color: '#032b66', fontWeight: 800 }}>
                Thank you for shopping with us!
              </h1>
              <p className="text-muted-custom mb-2" style={{ fontSize: '1.05rem' }}>
                We truly appreciate your business. Your order is now being processed.
              </p>
              <p className="text-muted-custom small mb-0" style={{ maxWidth: '600px', margin: '0 auto', lineHeight: 1.55 }}>
                A confirmation email has been sent to <strong>{emailDisplay}</strong> with your product details.
                <br />
                You can always check the status of your order by clicking the <strong>Track Your Order</strong> button below and entering your Order Number.
              </p>
            </div>

            <div className="row justify-content-center">
              <div className="col-md-8 col-lg-6">
                {/* Order Details */}
                <section
                  className="admin-card p-4 mb-4"
                  style={{
                    background: 'var(--card, #ffffff)',
                    borderRadius: '14px',
                    border: '1px solid var(--border, #e5e7eb)',
                    boxShadow: '0 4px 18px rgba(15, 23, 42, 0.05)',
                  }}
                >
                  <h2
                    className="mb-3"
                    style={{ fontSize: '0.95rem', fontWeight: 700, color: '#2563eb' }}
                  >
                    Order Details
                  </h2>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="text-muted-custom" style={{ fontSize: '0.95rem' }}>Order Number:</span>
                    <span className="fw-bold" style={{ color: 'var(--text, #032b66)' }}>
                      {order.order_number || orderNumber}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className="text-muted-custom" style={{ fontSize: '0.95rem' }}>Email:</span>
                    <span className="text-break text-end ms-3" style={{ color: 'var(--text, #032b66)' }}>
                      {emailDisplay}
                    </span>
                  </div>
                  <div className="d-flex justify-content-between align-items-center mb-0">
                    <span className="text-muted-custom" style={{ fontSize: '0.95rem' }}>Status:</span>
                    <span
                      className={`badge px-3 py-2 fw-bold ${getStatusBadgeClass(order.status)}`}
                      style={{ borderRadius: '50px', fontSize: '0.78rem' }}
                    >
                      {order.status || 'Pending'}
                    </span>
                  </div>
                </section>

                {/* Ordered Products */}
                <section
                  className="admin-card p-4 mb-4"
                  style={{
                    background: 'var(--card, #ffffff)',
                    borderRadius: '14px',
                    border: '1px solid var(--border, #e5e7eb)',
                    boxShadow: '0 4px 18px rgba(15, 23, 42, 0.05)',
                  }}
                >
                  <h2
                    className="mb-3"
                    style={{ fontSize: '0.95rem', fontWeight: 700, color: '#2563eb' }}
                  >
                    Ordered Products
                  </h2>
                  {items.length > 0 ? (
                    <div className="table-responsive">
                      <table className="table table-borderless align-middle mb-0" style={{ color: 'var(--text)' }}>
                        <thead
                          style={{
                            borderBottom: '1px solid var(--border, #e5e7eb)',
                            fontSize: '0.74rem',
                            textTransform: 'uppercase',
                            letterSpacing: '0.5px',
                            color: 'var(--text, #0f172a)',
                          }}
                        >
                          <tr>
                            <th className="ps-0 py-2 fw-bold">Product</th>
                            <th className="text-center py-2 fw-bold">Qty</th>
                            <th className="text-end py-2 fw-bold">Price</th>
                            <th className="text-end pe-0 py-2 fw-bold">Total</th>
                          </tr>
                        </thead>
                        <tbody>
                          {items.map((item, idx) => {
                            const { color, size } = splitVariantLabels(item.color, item.size);
                            const qty = Math.max(1, Number(item.quantity || 1));
                            const unitPrice = Number(item.price || 0);
                            const lineTotal = qty * unitPrice;
                            const name = item.product_name || item.name || `Product #${item.product_id || idx + 1}`;
                            const prodHref = item.product_id ? productUrl(item.product_id) : '/shop';

                            return (
                              <tr
                                key={`${item.id || idx}-${item.product_id}`}
                                style={{ borderBottom: idx < items.length - 1 ? '1px solid var(--border, #f1f5f9)' : 'none' }}
                              >
                                <td className="ps-0 py-3">
                                  <div className="d-flex align-items-center gap-2">
                                    <Link
                                      href={prodHref}
                                      style={{
                                        width: '44px',
                                        height: '44px',
                                        flexShrink: 0,
                                        borderRadius: '8px',
                                        overflow: 'hidden',
                                        border: '1px solid var(--border, #e5e7eb)',
                                        background: '#fff',
                                        display: 'flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                      }}
                                    >
                                      <img
                                        src={getUploadUrl(item.image)}
                                        alt={name}
                                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                                        onError={e => {
                                          if (!e.currentTarget.src.endsWith('/uploads/default_product.jpg')) {
                                            e.currentTarget.src = '/uploads/default_product.jpg';
                                          }
                                        }}
                                      />
                                    </Link>
                                    <div className="min-w-0">
                                      <Link
                                        href={prodHref}
                                        className="fw-bold notranslate text-decoration-none d-block"
                                        style={{ fontSize: '0.88rem', lineHeight: 1.25, color: 'var(--text, #0f172a)' }}
                                      >
                                        {name}
                                      </Link>
                                      {(color || size) && (
                                        <div className="text-muted-custom" style={{ fontSize: '0.74rem' }}>
                                          {color}
                                          {color && size ? ' · ' : ''}
                                          {size}
                                        </div>
                                      )}
                                    </div>
                                  </div>
                                </td>
                                <td className="text-center py-3 fw-bold" style={{ fontSize: '0.86rem', whiteSpace: 'nowrap' }}>
                                  {qty}
                                </td>
                                <td className="text-end py-3 text-muted-custom" style={{ fontSize: '0.84rem', whiteSpace: 'nowrap' }}>
                                  {formatMoney(unitPrice)}
                                </td>
                                <td className="text-end pe-0 py-3 fw-bold" style={{ fontSize: '0.88rem', whiteSpace: 'nowrap', color: 'var(--text, #0f172a)' }}>
                                  {formatMoney(lineTotal)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <p className="text-muted-custom small mb-0">No items found for this order.</p>
                  )}
                </section>

                {/* Payment Summary */}
                <section
                  className="admin-card p-4 mb-4"
                  style={{
                    background: 'var(--card, #ffffff)',
                    borderRadius: '14px',
                    border: '1px solid var(--border, #e5e7eb)',
                    boxShadow: '0 4px 18px rgba(15, 23, 42, 0.05)',
                  }}
                >
                  <h2
                    className="mb-3"
                    style={{ fontSize: '0.95rem', fontWeight: 700, color: '#2563eb' }}
                  >
                    Payment Summary
                  </h2>
                  <div className="d-flex justify-content-between mb-2">
                    <span className="text-muted-custom">Subtotal:</span>
                    <span style={{ color: 'var(--text, #032b66)' }}>{formatMoney(itemsSubtotal)}</span>
                  </div>
                  {discountAmount > 0 && (
                    <div className="d-flex justify-content-between mb-2 text-success">
                      <span>Discount{order.coupon_code ? ` (${order.coupon_code})` : ''}:</span>
                      <span>-{formatMoney(discountAmount)}</span>
                    </div>
                  )}
                  <div
                    className="d-flex justify-content-between mb-3 pb-3"
                    style={{ borderBottom: '1px solid var(--text3, #64748b)' }}
                  >
                    <span className="text-muted-custom">Shipping &amp; Fees:</span>
                    <span style={{ color: 'var(--text, #032b66)' }}>{formatMoney(shippingAndFees)}</span>
                  </div>
                  <div className="d-flex justify-content-between align-items-center">
                    <span className="fw-bold fs-5" style={{ color: 'var(--text, #032b66)' }}>Total to Pay:</span>
                    <span className="fw-bold fs-4" style={{ color: '#2563eb' }}>{formatMoney(totalAmount)}</span>
                  </div>
                </section>

                {/* Pay with Mobile Money (always shown, matching order_success.php 1:1) */}
                <section
                  className="admin-card p-4 text-center"
                  style={{
                    background: 'var(--card, #ffffff)',
                    borderRadius: '14px',
                    border: '1px solid var(--border, #e5e7eb)',
                    boxShadow: '0 4px 18px rgba(15, 23, 42, 0.05)',
                  }}
                >
                  <div className="mb-2">
                    <i
                      className="fas fa-mobile-alt text-warning"
                      style={{ fontSize: '2rem' }}
                      aria-hidden="true"
                    ></i>
                  </div>
                  <h2 className="h4 mb-3 fw-semibold" style={{ color: 'var(--text, #032b66)' }}>
                    Pay with Mobile Money
                  </h2>
                  <a
                    href={ussdLink}
                    className="d-inline-flex align-items-center justify-content-center gap-2 text-white fw-bold mb-4"
                    style={{
                      background: '#2563eb',
                      borderRadius: '50px',
                      padding: '13px 40px',
                      fontSize: '1.05rem',
                      textDecoration: 'underline',
                      textUnderlineOffset: '3px',
                      boxShadow: '0 6px 18px rgba(37, 99, 235, 0.25)',
                      minWidth: '240px',
                    }}
                  >
                    <i className="fas fa-hand-pointer" aria-hidden="true"></i>
                    CLICK TO PAY
                  </a>

                  <div
                    className="p-3 mt-1 mb-0"
                    onClick={handleCopyUssd}
                    role="button"
                    tabIndex={0}
                    onKeyDown={e => { if (e.key === 'Enter' || e.key === ' ') void handleCopyUssd(); }}
                    title="Click to copy USSD code"
                    style={{
                      backgroundColor: 'rgba(255, 193, 7, 0.12)',
                      border: '1px dashed rgba(255, 193, 7, 0.65)',
                      borderRadius: '10px',
                      color: 'var(--text, #032b66)',
                      cursor: 'pointer',
                    }}
                  >
                    <strong style={{ fontSize: '0.92rem' }}>Manual Dial Instruction:</strong>
                    <br />
                    <span className="text-muted-custom small">If the button doesn&apos;t work, manually dial:</span>
                    <br />
                    <span
                      className="fs-5 fw-bold mt-2 d-inline-block"
                      style={{ color: '#2563eb', letterSpacing: '0.3px' }}
                    >
                      {ussdCodeDisplay}
                    </span>
                  </div>
                  {isCashOnDelivery && (
                    <p className="text-muted-custom small mt-3 mb-0">
                      <i className="fas fa-money-bill-wave text-success me-1" aria-hidden="true"></i>
                      Or pay <strong>{formatMoney(totalAmount)}</strong> in cash when your order arrives.
                    </p>
                  )}
                </section>

                {/* Bottom Track Button */}
                <div className="text-center mt-4 pt-2">
                  <Link
                    href={trackHref}
                    className="d-inline-flex align-items-center justify-content-center text-white fw-bold"
                    style={{
                      background: '#2563eb',
                      borderRadius: '50px',
                      padding: '10px 28px',
                      fontSize: '0.95rem',
                      textDecoration: 'underline',
                      textUnderlineOffset: '2px',
                      boxShadow: '0 4px 14px rgba(37, 99, 235, 0.25)',
                    }}
                  >
                    Track Your Order
                  </Link>
                </div>
              </div>
            </div>

            {/* Appreciation Modal matching screenshot 1:1 */}
            {showAppreciation && (
              <div
                className="modal-overlay open"
                onClick={() => setShowAppreciation(false)}
                style={{ zIndex: 1080, backgroundColor: 'rgba(15, 23, 42, 0.55)' }}
              >
                <div
                  className="modal-box"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="appreciationModalLabel"
                  onClick={event => event.stopPropagation()}
                  style={{
                    padding: 0,
                    overflow: 'hidden',
                    background: '#fff',
                    border: 'none',
                    borderRadius: '16px',
                    boxShadow: '0 14px 36px rgba(0, 0, 0, 0.22)',
                    maxWidth: '500px',
                    width: '92%',
                  }}
                >
                  <div
                    className="position-relative text-center"
                    style={{
                      background: '#2563eb',
                      color: '#ffffff',
                      padding: '26px 24px 22px',
                    }}
                  >
                    <button
                      type="button"
                      className="btn-close btn-close-white position-absolute"
                      style={{ top: '16px', right: '16px', opacity: 0.85 }}
                      onClick={() => setShowAppreciation(false)}
                      aria-label="Close"
                    ></button>
                    <i className="fas fa-gift mb-2 d-block" style={{ fontSize: '2.5rem', color: '#ffffff' }} aria-hidden="true"></i>
                    <h2 id="appreciationModalLabel" className="fw-bold mb-0" style={{ fontSize: '1.5rem', color: '#ffffff' }}>
                      Thank You!
                    </h2>
                  </div>
                  <div className="text-center bg-white" style={{ padding: '28px 30px 30px' }}>
                    <p className="fw-bold mb-3" style={{ fontSize: '1.22rem', color: '#111827' }}>
                      We truly appreciate your order!
                    </p>
                    <p className="mb-4" style={{ color: '#4b5563', lineHeight: 1.65, fontSize: '0.96rem' }}>
                      Your order{' '}
                      <strong style={{ color: '#2563eb' }}>
                        {order.order_number || `#${order.id}`}
                      </strong>{' '}
                      has been successfully placed.
                      <br />
                      <br />
                      You can easily track its status using the{' '}
                      <strong>&quot;Track Your Order&quot;</strong> button on this page, or through your User Panel active orders list at any time.
                    </p>
                    <button
                      type="button"
                      className="text-white fw-bold border-0"
                      style={{
                        background: '#2563eb',
                        borderRadius: '30px',
                        padding: '10px 36px',
                        fontSize: '0.92rem',
                        letterSpacing: '0.4px',
                        textTransform: 'uppercase',
                        cursor: 'pointer',
                        boxShadow: '0 4px 12px rgba(37, 99, 235, 0.25)',
                      }}
                      onClick={() => setShowAppreciation(false)}
                    >
                      GOT IT!
                    </button>
                  </div>
                </div>
              </div>
            )}
          </>
        )}
      </main>

      <Footer />
    </>
  );
}
