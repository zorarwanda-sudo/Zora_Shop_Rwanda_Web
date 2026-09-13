'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useAuth } from '@/context/AuthContext';
import { useWishlist } from '@/context/WishlistContext';
import { useCart } from '@/context/CartContext';
import { useLanguage } from '@/context/LanguageContext';
import { Order, Product } from '@/types';

function UserPanelContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') || 'orders';

  const { user, logout } = useAuth();
  const { wishlist, toggleWishlist } = useWishlist();
  const { addToCart } = useCart();
  const { t } = useLanguage();

  const [activeTab, setActiveTab] = useState<'orders' | 'wishlist' | 'profile'>(
    initialTab === 'wishlist' ? 'wishlist' : 'orders'
  );
  const [orders, setOrders] = useState<Order[]>([]);
  const [wishlistProducts, setWishlistProducts] = useState<Product[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(false);

  useEffect(() => {
    setLoadingOrders(true);
    fetch('/api/orders')
      .then(res => res.json())
      .then(data => {
        if (data.status === 'success') {
          setOrders(data.orders);
        }
      })
      .catch(() => {})
      .finally(() => setLoadingOrders(false));

    fetch('/api/products')
      .then(res => res.json())
      .then(data => {
        if (data.status === 'success') {
          setWishlistProducts(data.products.filter((p: Product) => wishlist.includes(p.id)));
        }
      })
      .catch(() => {});
  }, [wishlist]);

  return (
    <>
      <Header />

      <div className="container py-5">
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
          <div>
            <h1 className="section-title mb-1" style={{ fontSize: '1.75rem', fontWeight: 800 }}>
              {t('my_account_orders')}
            </h1>
            <p className="text-muted small">
              Welcome back, <strong>{user?.first_name || 'Customer'}</strong> ({user?.email || 'user@zora.rw'})
            </p>
          </div>
          <button
            onClick={logout}
            className="btn btn-sm btn-outline-danger px-3 py-1 fw-bold"
            style={{ borderRadius: '50px' }}
          >
            <i className="fas fa-sign-out-alt me-1"></i> {t('logout')}
          </button>
        </div>

        {/* Navigation Tabs */}
        <ul className="nav nav-pills mb-4 border-bottom pb-2 gap-2" id="orderTabs">
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link px-4 py-2 ${activeTab === 'orders' ? 'active' : ''}`}
              onClick={() => setActiveTab('orders')}
              style={{
                borderRadius: '50px',
                background: activeTab === 'orders' ? 'var(--accent)' : 'var(--bg3)',
                color: activeTab === 'orders' ? '#fff' : 'var(--text)',
                fontWeight: 700
              }}
            >
              <i className="fas fa-box me-2"></i> {t('active_orders')} ({orders.length})
            </button>
          </li>
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link px-4 py-2 ${activeTab === 'wishlist' ? 'active' : ''}`}
              onClick={() => setActiveTab('wishlist')}
              style={{
                borderRadius: '50px',
                background: activeTab === 'wishlist' ? 'var(--accent)' : 'var(--bg3)',
                color: activeTab === 'wishlist' ? '#fff' : 'var(--text)',
                fontWeight: 700
              }}
            >
              <i className="fas fa-heart me-2 text-danger"></i> {t('wishlist')} ({wishlist.length})
            </button>
          </li>
          <li className="nav-item">
            <button
              type="button"
              className={`nav-link px-4 py-2 ${activeTab === 'profile' ? 'active' : ''}`}
              onClick={() => setActiveTab('profile')}
              style={{
                borderRadius: '50px',
                background: activeTab === 'profile' ? 'var(--accent)' : 'var(--bg3)',
                color: activeTab === 'profile' ? '#fff' : 'var(--text)',
                fontWeight: 700
              }}
            >
              <i className="fas fa-user-cog me-2"></i> {t('profile_settings')}
            </button>
          </li>
        </ul>

        {/* Tab 1: Orders */}
        {activeTab === 'orders' && (
          <div>
            {loadingOrders ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" role="status"></div>
              </div>
            ) : orders.length === 0 ? (
              <div className="text-center py-5">
                <i className="fas fa-box-open fa-3x text-muted mb-3"></i>
                <h4>{t('no_active_orders')}</h4>
                <p className="text-muted">{t('no_active_orders_desc')}</p>
                <Link href="/shop" className="btn-hero btn-sm mt-2">
                  {t('start_shopping')}
                </Link>
              </div>
            ) : (
              <div className="row g-3">
                {orders.map(order => (
                  <div key={order.id} className="col-12">
                    <div
                      className="admin-card p-4 shadow-sm"
                      style={{ background: 'var(--card)', borderRadius: '14px', border: '1px solid var(--border)' }}
                    >
                      <div className="d-flex justify-content-between align-items-center flex-wrap gap-2 pb-3 border-bottom mb-3">
                        <div>
                          <span className="fw-bold fs-5 text-primary">#{order.order_number}</span>
                          <span className="text-muted small ms-2">
                            {new Date(order.created_at).toLocaleDateString()}
                          </span>
                        </div>
                        <div className="d-flex align-items-center gap-3">
                          <span className="badge px-3 py-2 bg-primary">
                            {order.status}
                          </span>
                          <span className="fw-bold" style={{ color: '#3b82f6', fontSize: '1.1rem' }}>
                            {order.total_amount.toLocaleString()} RFW
                          </span>
                        </div>
                      </div>

                      <div className="row g-3 align-items-center">
                        <div className="col-md-7">
                          <div className="small text-muted mb-1">
                            <i className="fas fa-map-marker-alt me-1 text-danger"></i> {order.shipping_address}
                          </div>
                          <div className="small text-muted">
                            <i className="fas fa-truck me-1 text-primary"></i> {order.shipping_method} &bull; Payment: {order.payment_method.toUpperCase()}
                          </div>
                          <div className="mt-2">
                            <span className="small text-muted fw-bold">Items: </span>
                            {order.items.map((it, idx) => (
                              <span key={idx} className="badge bg-light text-dark border me-1 small">
                                {it.product_name} x{it.quantity}
                              </span>
                            ))}
                          </div>
                        </div>

                        <div className="col-md-5 text-md-end">
                          <Link
                            href={`/order-track?order=${order.order_number}`}
                            className="btn btn-sm btn-outline-primary rounded-pill px-4 fw-bold"
                          >
                            <i className="fas fa-search-location me-1"></i> {t('track_package')}
                          </Link>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Wishlist */}
        {activeTab === 'wishlist' && (
          <div>
            {wishlistProducts.length === 0 ? (
              <div className="text-center py-5">
                <i className="fas fa-heart-broken fa-3x text-muted mb-3"></i>
                <h4>Your Wishlist is Empty</h4>
                <p className="text-muted">Save your favorite products to buy them later.</p>
                <Link href="/shop" className="btn-hero btn-sm mt-2">
                  Explore Products
                </Link>
              </div>
            ) : (
              <div className="row g-3">
                {wishlistProducts.map(p => (
                  <div key={p.id} className="col-6 col-sm-4 col-md-3">
                    <div
                      className="product-card h-100 shadow-sm d-flex flex-column"
                      style={{ borderRadius: '14px', overflow: 'hidden', background: 'var(--card)', border: '1px solid var(--border)' }}
                    >
                      <div className="position-relative" style={{ aspectRatio: '1 / 1', overflow: 'hidden' }}>
                        <img src={`/uploads/${p.image}`} alt={p.name} style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                        <button
                          type="button"
                          onClick={() => toggleWishlist(p.id)}
                          className="btn btn-sm btn-danger position-absolute"
                          style={{ top: '10px', right: '10px', borderRadius: '50%', width: '32px', height: '32px', padding: 0 }}
                          title="Remove from wishlist"
                        >
                          <i className="fas fa-trash"></i>
                        </button>
                      </div>
                      <div className="p-3 d-flex flex-column justify-content-between flex-grow-1">
                        <div>
                          <div className="small fw-bold text-truncate">{p.name}</div>
                          <div className="fw-bold text-primary mt-1">{p.price.toLocaleString()} RFW</div>
                        </div>
                        <button
                          type="button"
                          onClick={() => addToCart(p, 1)}
                          className="btn btn-sm btn-primary w-100 mt-2 fw-bold"
                          style={{ borderRadius: '6px' }}
                        >
                          <i className="fas fa-shopping-cart me-1"></i> Add to Cart
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Profile */}
        {activeTab === 'profile' && (
          <div className="admin-card p-4 shadow-sm" style={{ maxWidth: '600px', background: 'var(--card)', borderRadius: '14px', border: '1px solid var(--border)' }}>
            <h5 className="fw-bold mb-3">{t('profile_settings')}</h5>
            <div className="mb-3">
              <label className="form-label small fw-bold text-muted">{t('full_name')}</label>
              <input type="text" className="form-control" defaultValue={`${user?.first_name || 'Steven'} ${user?.last_name || 'Mwizerwa'}`} />
            </div>
            <div className="mb-3">
              <label className="form-label small fw-bold text-muted">{t('email_address')}</label>
              <input type="email" className="form-control" defaultValue={user?.email || 'customer@zora.rw'} readOnly disabled />
            </div>
            <div className="mb-3">
              <label className="form-label small fw-bold text-muted">{t('phone_number')}</label>
              <input type="tel" className="form-control" defaultValue={user?.phone || '+250788990011'} />
            </div>
            <button type="button" className="btn btn-primary px-4 fw-bold" style={{ borderRadius: '50px' }}>
              {t('save_changes')}
            </button>
          </div>
        )}
      </div>

      <Footer />
    </>
  );
}

export default function UserPanelPage() {
  return (
    <Suspense fallback={<div className="container py-5 text-center"><div className="spinner-border text-primary" role="status"></div></div>}>
      <UserPanelContent />
    </Suspense>
  );
}
