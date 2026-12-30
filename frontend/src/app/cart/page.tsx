'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ProductCard } from '@/components/product/ProductCard';
import { useCart } from '@/context/CartContext';
import { useLanguage } from '@/context/LanguageContext';
import { Product } from '@/types';
import { productUrl } from '@/lib/productUrl';

export default function CartPage() {
  const {
    cart,
    removeFromCart,
    updateQuantity,
    subtotal,
    total,
    discount,
    appliedCoupon,
    applyCouponCode,
    removeCoupon
  } = useCart();
  const { t } = useLanguage();

  const [couponInput, setCouponInput] = useState('');
  const [couponMsg, setCouponMsg] = useState<{ success: boolean; text: string } | null>(null);
  const [applying, setApplying] = useState(false);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [storeOrderStatus, setStoreOrderStatus] = useState<'enable' | 'disable' | 'schedule'>('enable');
  const [storeOrderMessage, setStoreOrderMessage] = useState('Ordering is temporarily disabled.');

  useEffect(() => {
    fetch('/api/products?limit=5&availableOnly=true')
      .then(res => res.json())
      .then(data => {
        if (data.status === 'success' && data.products) {
          setRelatedProducts(data.products.slice(0, 5));
        }
      })
      .catch(() => {});
    fetch('/api/settings')
      .then(res => res.json())
      .then(data => {
        if (data?.status === 'success' && data.settings) {
          if (data.settings.store_order_status) setStoreOrderStatus(data.settings.store_order_status);
          if (data.settings.store_order_message) setStoreOrderMessage(data.settings.store_order_message);
        }
      })
      .catch(() => {});
  }, []);

  const handleApplyCoupon = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!couponInput.trim()) return;
    setApplying(true);
    setCouponMsg(null);
    const res = await applyCouponCode(couponInput.trim());
    setCouponMsg({ success: res.success, text: res.message });
    setApplying(false);
  };

  return (
    <>
      <Header />

      <div className="container py-5 cart-page">
        {storeOrderStatus !== 'enable' && (
          <div
            className={`alert ${storeOrderStatus === 'disable' ? 'alert-danger' : 'alert-warning'} d-flex align-items-center mb-4 border-0 shadow-sm`}
            role="alert"
          >
            <i className={`fas ${storeOrderStatus === 'disable' ? 'fa-ban' : 'fa-clock'} fs-4 me-3`}></i>
            <div>
              <strong>{t('notice')}</strong> {storeOrderMessage}
            </div>
          </div>
        )}
        <h2 className="section-title mb-4">{t('shopping_cart')}</h2>

        {cart.length === 0 ? (
          <div className="text-center py-5">
            <i className="fas fa-shopping-cart text-muted mb-3" style={{ fontSize: '4rem', opacity: 0.5 }}></i>
            <h3 className="mt-4" style={{ fontWeight: 700, color: 'var(--text)' }}>Your cart is empty</h3>
            <Link href="/shop" className="btn-hero mt-3 text-decoration-none d-inline-block">
              Continue Shopping
            </Link>
          </div>
        ) : (
          <div className="row g-4">
            {/* Left Column: Cart Table */}
            <div className="col-lg-8">
              <div
                className="admin-card p-3 shadow-sm cart-table-card"
                style={{ background: 'var(--card)', borderRadius: '16px', border: '1px solid var(--border)' }}
              >
                <div className="table-responsive">
                  <table className="table align-middle mb-0">
                    <thead>
                      <tr>
                        <th>{t('image')}</th>
                        <th>{t('product')}</th>
                        <th>{t('price')}</th>
                        <th>{t('quantity')}</th>
                        <th>{t('subtotal')}</th>
                        <th>{t('action')}</th>
                      </tr>
                    </thead>
                    <tbody>
                      {cart.map(item => (
                        <tr key={item.cart_key}>
                          <td>
                            <Link href={productUrl(item.product_id)}>
                              <img
                                src={`/uploads/${item.image}`}
                                alt={item.product.name}
                                style={{ width: '50px', height: '50px', objectFit: 'cover', borderRadius: '4px' }}
                                onError={e => {
                                  (e.currentTarget as HTMLImageElement).src = '/uploads/default_product.jpg';
                                }}
                              />
                            </Link>
                          </td>
                          <td>
                            <Link
                              href={productUrl(item.product_id)}
                              className="text-decoration-none notranslate fw-semibold"
                              style={{ color: 'var(--text)', fontSize: '0.88rem' }}
                            >
                              {item.variant_name || item.product.name}
                            </Link>
                            {(item.color || item.size) && (
                              <div className="d-flex flex-wrap gap-1 mt-1">
                                {item.color && (
                                  <span
                                    className="badge py-1 px-2 rounded-pill"
                                    style={{ background: 'var(--bg3)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '0.72rem' }}
                                  >
                                    <i className="fas fa-palette text-accent me-1"></i>Color: <strong className="ms-1">{item.color}</strong>
                                  </span>
                                )}
                                {item.size && (
                                  <span
                                    className="badge py-1 px-2 rounded-pill"
                                    style={{ background: 'var(--bg3)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '0.72rem' }}
                                  >
                                    <i className="fas fa-ruler text-accent me-1"></i>Size: <strong className="ms-1">{item.size}</strong>
                                  </span>
                                )}
                              </div>
                            )}
                          </td>
                          <td className="text-nowrap" style={{ fontSize: '0.88rem' }}>
                            {item.price.toLocaleString()} RWF
                          </td>
                          <td>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                border: '1px solid var(--border)',
                                borderRadius: '50px',
                                overflow: 'hidden',
                                width: '100px',
                                background: 'var(--bg3)',
                                padding: '2px'
                              }}
                            >
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.cart_key, item.quantity - 1)}
                                style={{
                                  border: 'none',
                                  background: 'none',
                                  padding: '3px 9px',
                                  cursor: 'pointer',
                                  color: 'var(--text)',
                                  fontWeight: 700
                                }}
                                aria-label="Decrease quantity"
                              >
                                −
                              </button>
                              <span style={{ flex: 1, textAlign: 'center', fontWeight: 700, fontSize: '0.85rem' }}>
                                {item.quantity}
                              </span>
                              <button
                                type="button"
                                onClick={() => updateQuantity(item.cart_key, item.quantity + 1)}
                                style={{
                                  border: 'none',
                                  background: 'none',
                                  padding: '3px 9px',
                                  cursor: 'pointer',
                                  color: 'var(--text)',
                                  fontWeight: 700
                                }}
                                aria-label="Increase quantity"
                              >
                                +
                              </button>
                            </div>
                          </td>
                          <td className="fw-semibold text-nowrap" style={{ fontSize: '0.88rem' }}>
                            {(item.price * item.quantity).toLocaleString()} RWF
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.cart_key)}
                              className="btn btn-sm btn-danger"
                              title="Remove item"
                            >
                              <i className="fas fa-trash"></i>
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                <div className="d-flex justify-content-between align-items-center mt-3 pt-3 border-top">
                  <Link href="/shop" className="btn btn-sm btn-outline-primary" style={{ borderRadius: '50px', padding: '6px 16px' }}>
                    <i className="fas fa-arrow-left me-1"></i> Continue Shopping
                  </Link>
                </div>
              </div>

              {/* Coupon Code Section */}
              <div
                className="p-3 mt-3 shadow-sm d-flex flex-column flex-sm-row align-items-center justify-content-between gap-3"
                style={{ background: 'var(--card)', borderRadius: '16px', border: '1px solid var(--border)' }}
              >
                <div className="d-flex align-items-center gap-2">
                  <i className="fas fa-ticket-alt fs-4" style={{ color: 'var(--accent)' }}></i>
                  <div>
                    <div className="fw-bold small">Promo Code</div>
                    <div className="text-muted" style={{ fontSize: '0.75rem' }}>Have a discount code? Enter it here</div>
                  </div>
                </div>

                <form onSubmit={handleApplyCoupon} className="d-flex gap-2 w-100 w-sm-auto">
                  <input
                    type="text"
                    className="form-control form-control-sm text-uppercase"
                    placeholder="Coupon code"
                    value={couponInput}
                    onChange={e => setCouponInput(e.target.value)}
                    style={{ maxWidth: '180px', borderRadius: '50px', paddingLeft: '14px' }}
                  />
                  <button
                    type="submit"
                    disabled={applying}
                    className="btn btn-sm btn-primary px-3 fw-bold"
                    style={{ borderRadius: '50px' }}
                  >
                    {applying ? '...' : 'Apply'}
                  </button>
                </form>
              </div>

              {couponMsg && (
                <div className={`alert ${couponMsg.success ? 'alert-success' : 'alert-danger'} py-2 mt-2 small`}>
                  {couponMsg.text}
                </div>
              )}
            </div>

            {/* Right Column: Order Summary Card (1:1 from legacy-php-new/cart_view.php) */}
            <div className="col-lg-4">
              <div className="order-summary-card">
                <div className="admin-card-title mb-3">{t('order_summary')}</div>

                <div className="order-row">
                  <span className="text-muted-custom">{t('subtotal')}</span>
                  <span>{subtotal.toLocaleString()} RWF</span>
                </div>

                {discount > 0 && (
                  <div className="order-row text-success">
                    <span className="d-flex align-items-center gap-1">
                      <span>Discount ({appliedCoupon?.code})</span>
                      <button
                        type="button"
                        onClick={removeCoupon}
                        className="btn btn-sm p-0 text-danger border-0 ms-1"
                        title="Remove coupon"
                      >
                        <i className="fas fa-times-circle"></i>
                      </button>
                    </span>
                    <span className="fw-bold">-{discount.toLocaleString()} RWF</span>
                  </div>
                )}

                <div className="order-row">
                  <span className="text-muted-custom">{t('shipping')}</span>
                  <span className="gold" style={{ fontSize: '0.82rem' }}>Due to selected location</span>
                </div>

                <div className="order-row total">
                  <span>{t('total')}</span>
                  <span>{total.toLocaleString()} RWF</span>
                </div>

                {storeOrderStatus === 'disable' ? (
                  <button
                    type="button"
                    disabled
                    className="btn btn-secondary w-100 mt-4 text-center border-0 py-2"
                    style={{ fontWeight: 600, fontSize: '0.85rem', cursor: 'not-allowed', borderRadius: '50px' }}
                  >
                    {t('checkout_disabled')}
                  </button>
                ) : (
                  <Link
                    href="/checkout"
                    className="btn-hero w-100 mt-4 text-center text-decoration-none d-inline-flex align-items-center justify-content-center"
                    style={{
                      padding: '0.62rem 1.25rem',
                      minHeight: '40px',
                      fontSize: '0.8rem',
                      borderRadius: '50px',
                      letterSpacing: '0.5px',
                    }}
                  >
                    {t('proceed_checkout')}
                  </Link>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Recommended Products */}
        {cart.length > 0 && relatedProducts.length > 0 && (
          <div className="mt-5">
            <h3 className="section-title mb-4" style={{ fontSize: '1.5rem' }}>
              {t('related_products')}
            </h3>
            <div className="row g-3 g-md-4">
              {relatedProducts.map(rp => (
                <div key={rp.id} className="col-6 col-sm-6 col-md-4 col-5th">
                  <ProductCard
                    product={rp}
                    storeOrderStatus={storeOrderStatus === 'disable' ? 'disable' : 'enable'}
                    storeOrderMessage={storeOrderMessage}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <Footer />
    </>
  );
}
