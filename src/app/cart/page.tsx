'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ProductCard } from '@/components/product/ProductCard';
import { useCart } from '@/context/CartContext';
import { useLanguage } from '@/context/LanguageContext';
import { Product } from '@/types';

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

  useEffect(() => {
    fetch('/api/products?limit=4')
      .then(res => res.json())
      .then(data => {
        if (data.status === 'success' && data.products) {
          setRelatedProducts(data.products);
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

      <div className="container py-4">
        {/* Breadcrumbs */}
        <nav style={{ fontSize: '0.82rem', color: 'var(--text3)', marginBottom: '1.5rem' }}>
          <Link href="/" style={{ color: 'var(--text3)', textDecoration: 'none' }}>Home</Link>
          <span className="mx-2">/</span>
          <span className="gold" style={{ color: 'var(--accent)', fontWeight: 600 }}>Cart</span>
        </nav>

        <h1 className="mb-4" style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--text)' }}>
          Shopping Cart
        </h1>

        {cart.length === 0 ? (
          <div className="text-center py-5">
            <i className="fas fa-shopping-cart text-muted mb-3" style={{ fontSize: '4rem', opacity: 0.5 }}></i>
            <h3 style={{ fontWeight: 700, color: 'var(--text)' }}>Your cart is empty</h3>
            <p className="text-muted">Looks like you have not added anything to your cart yet.</p>
            <Link href="/shop" className="btn-hero mt-3 text-decoration-none d-inline-block">
              Continue Shopping
            </Link>
          </div>
        ) : (
          <div className="row g-4">
            {/* Left Column: Cart Table */}
            <div className="col-lg-8">
              <div
                className="admin-card p-3 shadow-sm"
                style={{ background: 'var(--card)', borderRadius: '16px', border: '1px solid var(--border)' }}
              >
                <div className="table-responsive">
                  <table className="table align-middle mb-0">
                    <thead>
                      <tr className="text-muted small text-uppercase" style={{ letterSpacing: '0.5px' }}>
                        <th>Product</th>
                        <th>Price</th>
                        <th>Quantity</th>
                        <th>Subtotal</th>
                        <th style={{ width: '50px' }}></th>
                      </tr>
                    </thead>
                    <tbody>
                      {cart.map(item => (
                        <tr key={item.cart_key}>
                          <td>
                            <div className="d-flex align-items-center gap-3">
                              <Link href={`/product/${item.product_id}`}>
                                <img
                                  src={`/uploads/${item.image}`}
                                  alt={item.product.name}
                                  style={{
                                    width: '60px',
                                    height: '60px',
                                    objectFit: 'contain',
                                    borderRadius: '8px',
                                    border: '1px solid var(--border)',
                                    background: '#ffffff'
                                  }}
                                  onError={e => {
                                    (e.currentTarget as HTMLImageElement).src = '/uploads/default_product.jpg';
                                  }}
                                />
                              </Link>
                              <div>
                                <Link
                                  href={`/product/${item.product_id}`}
                                  className="text-decoration-none fw-bold"
                                  style={{ color: 'var(--text)', fontSize: '0.9rem' }}
                                >
                                  {item.product.name}
                                </Link>
                                <div className="small text-muted mt-1">
                                  {item.color && <span className="me-2">Color: {item.color}</span>}
                                  {item.size && <span>Size: {item.size}</span>}
                                </div>
                              </div>
                            </div>
                          </td>
                          <td className="fw-semibold" style={{ fontSize: '0.9rem' }}>
                            {item.price.toLocaleString()} RFW
                          </td>
                          <td>
                            <div
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                border: '1px solid var(--border)',
                                borderRadius: '50px',
                                overflow: 'hidden',
                                width: '105px',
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
                                  padding: '4px 10px',
                                  cursor: 'pointer',
                                  color: 'var(--text)',
                                  fontWeight: 700
                                }}
                              >
                                -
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
                                  padding: '4px 10px',
                                  cursor: 'pointer',
                                  color: 'var(--text)',
                                  fontWeight: 700
                                }}
                              >
                                +
                              </button>
                            </div>
                          </td>
                          <td className="fw-bold" style={{ color: '#3b82f6', fontSize: '0.95rem' }}>
                            {(item.price * item.quantity).toLocaleString()} RFW
                          </td>
                          <td>
                            <button
                              type="button"
                              onClick={() => removeFromCart(item.cart_key)}
                              className="btn btn-sm btn-outline-danger"
                              style={{
                                borderRadius: '50%',
                                width: '32px',
                                height: '32px',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                padding: 0
                              }}
                              title="Remove item"
                            >
                              <i className="fas fa-trash-alt" style={{ fontSize: '0.8rem' }}></i>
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

            {/* Right Column: Order Summary Card */}
            <div className="col-lg-4">
              <div className="order-summary-card">
                <h4 className="fw-bold mb-3" style={{ fontSize: '1.25rem', color: 'var(--text)' }}>
                  Order Summary
                </h4>

                <div className="d-flex justify-content-between py-2 border-bottom small">
                  <span className="text-muted">Subtotal</span>
                  <span className="fw-bold">{subtotal.toLocaleString()} RFW</span>
                </div>

                {discount > 0 && (
                  <div className="d-flex justify-content-between py-2 border-bottom small text-success">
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
                    <span className="fw-bold">-{discount.toLocaleString()} RFW</span>
                  </div>
                )}

                <div className="d-flex justify-content-between py-2 border-bottom small">
                  <span className="text-muted">Shipping</span>
                  <span className="text-muted">Calculated at checkout</span>
                </div>

                <div className="d-flex justify-content-between py-3 my-1">
                  <span className="fw-bold fs-5">Total</span>
                  <span className="fw-bold fs-5" style={{ color: '#3b82f6' }}>
                    {total.toLocaleString()} RFW
                  </span>
                </div>

                <Link
                  href="/checkout"
                  className="btn btn-hero w-100 text-center text-decoration-none d-block py-3 fw-bold"
                  style={{ borderRadius: '50px' }}
                >
                  Proceed to Checkout <i className="fas fa-arrow-right ms-2"></i>
                </Link>

                <div className="mt-3 text-center text-muted" style={{ fontSize: '0.78rem' }}>
                  <i className="fas fa-shield-alt text-success me-1"></i> Safe & Encrypted Checkout
                </div>
              </div>
            </div>
          </div>
        )}

        {/* Recommended Products */}
        {relatedProducts.length > 0 && (
          <div className="mt-5 pt-4 border-top">
            <h3 className="section-title mb-4" style={{ fontSize: '1.4rem' }}>
              Discover More
            </h3>
            <div className="row g-3">
              {relatedProducts.map(rp => (
                <div key={rp.id} className="col-6 col-sm-4 col-md-3">
                  <ProductCard product={rp} />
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
