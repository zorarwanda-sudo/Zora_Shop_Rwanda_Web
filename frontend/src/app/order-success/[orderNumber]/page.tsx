'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { Order } from '@/types';

function formatMoney(amount: number): string {
  return `${Math.round(amount).toLocaleString()} RWF`;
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

  const itemsSubtotal = (order?.items || []).reduce(
    (total, item) => total + Number(item.price) * Number(item.quantity),
    0
  );
  const totalAmount = Number(order?.total_amount || 0);
  const shippingAndFees = totalAmount - itemsSubtotal;
  const mobileMoneyPayment = /momo|mobile/i.test(order?.payment_method || '');
  const ussdCode = `*182*8*1*2121255*${Math.round(totalAmount)}#`;

  return (
    <>
      <Header />

      <main className="container py-5">
        {loading ? (
          <div className="text-center py-5" role="status">
            <span className="spinner-border text-primary" aria-hidden="true"></span>
          </div>
        ) : !order ? (
          <div className="text-center py-5">
            <h1 className="h4 fw-bold mb-2">Order Details Unavailable</h1>
            <p className="text-muted mb-3">{error || 'Order could not be loaded.'}</p>
            <Link href={`/order-track?order=${encodeURIComponent(orderNumber)}`} className="btn btn-primary">
              Track Your Order
            </Link>
          </div>
        ) : (
          <>
            <div className="text-center mb-5">
              <i className="fas fa-check-circle text-success mb-3" style={{ fontSize: '4rem' }} aria-hidden="true"></i>
              <h1 className="section-title">Thank you for shopping with us!</h1>
              <p className="text-muted-custom mb-2" style={{ fontSize: '1.1rem' }}>
                We truly appreciate your business. Your order is now being processed.
              </p>
              <p className="text-muted-custom small" style={{ maxWidth: '600px', margin: '0 auto', lineHeight: 1.5 }}>
                Use the order number below to check your order status with the Track Your Order button.
              </p>
            </div>

            <div className="row justify-content-center">
              <div className="col-md-8 col-lg-6">
                <section className="admin-card p-4 mb-4 shadow-sm" style={{ background: 'var(--bg2)' }}>
                  <h2 className="admin-card-title mb-3">Order Details</h2>
                  <div className="d-flex justify-content-between mb-2">
                    <span className="text-muted-custom">Order Number:</span>
                    <span className="fw-bold">{order.order_number || orderNumber}</span>
                  </div>
                  <div className="d-flex justify-content-between mb-2">
                    <span className="text-muted-custom">Email:</span>
                    <span>{order.customer_email || 'N/A'}</span>
                  </div>
                  <div className="d-flex justify-content-between mb-2">
                    <span className="text-muted-custom">Status:</span>
                    <span className="badge bg-warning text-dark px-3 py-2" style={{ borderRadius: '50px' }}>
                      {order.status || 'Pending'}
                    </span>
                  </div>
                </section>

                <section className="admin-card p-4 mb-4 shadow-sm" style={{ background: 'var(--bg2)' }}>
                  <h2 className="admin-card-title mb-3">Payment Summary</h2>
                  <div className="d-flex justify-content-between mb-2">
                    <span className="text-muted-custom">Subtotal:</span>
                    <span>{formatMoney(itemsSubtotal)}</span>
                  </div>
                  <div className="d-flex justify-content-between mb-3 pb-3 border-bottom border-secondary">
                    <span className="text-muted-custom">Shipping &amp; Fees:</span>
                    <span>{formatMoney(shippingAndFees)}</span>
                  </div>
                  <div className="d-flex justify-content-between align-items-center">
                    <span className="fw-bold fs-5">Total to Pay:</span>
                    <span className="fw-bold fs-4 gold">{formatMoney(totalAmount)}</span>
                  </div>
                </section>

                <section
                  className="admin-card p-4 text-center shadow-sm"
                  style={{ background: 'linear-gradient(135deg, var(--bg2), var(--bg))', border: '1px solid var(--border)' }}
                >
                  <div className="mb-3">
                    <i
                      className={`fas ${mobileMoneyPayment ? 'fa-mobile-alt text-warning' : 'fa-money-bill-wave text-success'}`}
                      style={{ fontSize: '2rem' }}
                      aria-hidden="true"
                    ></i>
                  </div>
                  {mobileMoneyPayment ? (
                    <>
                      <h2 className="h4 mb-3">Pay with Mobile Money</h2>
                      <a
                        href={`tel:${encodeURIComponent(ussdCode)}`}
                        className="btn-primary-full mb-4 py-3 fs-5"
                        style={{ borderRadius: '50px', display: 'block', maxWidth: '300px', margin: '0 auto' }}
                      >
                        <i className="fas fa-hand-pointer me-2" aria-hidden="true"></i>Click to Pay
                      </a>
                      <div
                        className="alert mt-4 p-3"
                        style={{ backgroundColor: 'rgba(255,193,7,0.1)', border: '1px dashed rgba(255,193,7,0.5)', color: 'var(--text)' }}
                      >
                        <strong>Manual Dial Instruction:</strong><br />
                        <span className="text-muted-custom small">If the button doesn&apos;t work, manually dial:</span><br />
                        <span className="fs-5 fw-bold mt-2 d-inline-block gold">{ussdCode}</span>
                      </div>
                    </>
                  ) : (
                    <>
                      <h2 className="h4 mb-3">Cash on Delivery</h2>
                      <p className="text-muted-custom mb-0">Please pay the delivery rider when your order arrives.</p>
                    </>
                  )}
                </section>

                <div className="text-center mt-5">
                  <Link href={`/order-track?order=${encodeURIComponent(order.order_number || orderNumber)}`} className="btn-hero-outline">
                    Track Your Order
                  </Link>
                </div>
              </div>
            </div>

            {showAppreciation && (
              <div className="modal-overlay open" onClick={() => setShowAppreciation(false)}>
                <div
                  className="modal-box"
                  role="dialog"
                  aria-modal="true"
                  aria-labelledby="appreciationModalTitle"
                  onClick={event => event.stopPropagation()}
                  style={{ padding: 0, overflow: 'hidden', background: '#fff', border: 'none' }}
                >
                  <div
                    className="position-relative text-center pt-4 pb-3"
                    style={{ background: 'linear-gradient(135deg, var(--primary), var(--accent))', color: 'white' }}
                  >
                    <button
                      type="button"
                      className="btn-close btn-close-white position-absolute"
                      style={{ top: '15px', right: '15px' }}
                      onClick={() => setShowAppreciation(false)}
                      aria-label="Close"
                    ></button>
                    <i className="fas fa-gift mb-2 d-block" style={{ fontSize: '2.5rem' }} aria-hidden="true"></i>
                    <h2 id="appreciationModalTitle" className="h4 fw-bold mb-0" style={{ color: 'white' }}>Thank You!</h2>
                  </div>
                  <div className="text-center p-4">
                    <p className="fs-5 mb-3 fw-bold text-dark">We truly appreciate your order!</p>
                    <p className="text-muted mb-4" style={{ lineHeight: 1.6 }}>
                      Your order <strong style={{ color: 'var(--primary)' }}>{order.order_number || orderNumber}</strong> has been successfully placed.
                      <br /><br />
                      You can easily track its status using the Track Your Order button on this page.
                    </p>
                    <button
                      type="button"
                      className="btn-primary-full px-5 py-2 fw-bold w-auto"
                      style={{ borderRadius: '30px' }}
                      onClick={() => setShowAppreciation(false)}
                    >
                      Got It!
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
