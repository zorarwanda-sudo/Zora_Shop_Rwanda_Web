'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useAuth } from '@/context/AuthContext';
import { useWishlist } from '@/context/WishlistContext';
import { useLanguage } from '@/context/LanguageContext';
import { Order, Product } from '@/types';
import { ProductCard } from '@/components/product/ProductCard';

function UserPanelContent() {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get('tab') || 'orders';

  const { user, loading: authLoading, logout, updateProfile } = useAuth();
  const { wishlist } = useWishlist();
  const { t } = useLanguage();

  const [activeTab, setActiveTab] = useState<'orders' | 'wishlist' | 'profile'>(
    initialTab === 'wishlist' ? 'wishlist' : 'orders'
  );
  const [orders, setOrders] = useState<Order[]>([]);
  const [wishlistProducts, setWishlistProducts] = useState<Product[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState('');
  const [wishlistError, setWishlistError] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setOrders([]);
      setLoadingOrders(false);
      return;
    }

    let active = true;
    setLoadingOrders(true);
    setOrdersError('');
    fetch('/api/orders')
      .then(async response => {
        const data = await response.json();
        if (!response.ok || data.status !== 'success' || !Array.isArray(data.orders)) {
          throw new Error(data.message || 'Unable to load your orders.');
        }
        if (active) setOrders(data.orders);
      })
      .catch(error => {
        if (active) setOrdersError(error instanceof Error ? error.message : 'Unable to load your orders.');
      })
      .finally(() => {
        if (active) setLoadingOrders(false);
      });

    return () => { active = false; };
  }, [authLoading, user?.id]);

  useEffect(() => {
    if (authLoading || !user) return;
    let active = true;
    setWishlistError('');
    fetch('/api/products')
      .then(async response => {
        const data = await response.json();
        if (!response.ok || data.status !== 'success' || !Array.isArray(data.products)) {
          throw new Error(data.message || 'Unable to load wishlist products.');
        }
        if (active) setWishlistProducts(data.products.filter((p: Product) => wishlist.includes(p.id)));
      })
      .catch(error => {
        if (active) setWishlistError(error instanceof Error ? error.message : 'Unable to load wishlist products.');
      });
    return () => { active = false; };
  }, [authLoading, user?.id, wishlist]);

  useEffect(() => {
    setFirstName(user?.first_name || '');
    setLastName(user?.last_name || '');
    setPhone(user?.phone || '');
  }, [user?.id, user?.first_name, user?.last_name, user?.phone]);

  const handleSaveProfile = async () => {
    setProfileSaving(true);
    setProfileMessage('');
    const result = await updateProfile(firstName, lastName, phone);
    setProfileSaving(false);
    setProfileMessage(result.success ? 'Profile saved.' : result.error || 'Unable to update your profile.');
  };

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
            {ordersError ? (
              <div className="alert alert-danger" role="alert">{ordersError}</div>
            ) : loadingOrders ? (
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
            {wishlistError ? (
              <div className="alert alert-danger" role="alert">{wishlistError}</div>
            ) : wishlistProducts.length === 0 ? (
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
                  <div key={p.id} className="col-6 col-sm-4 col-md-3 d-flex">
                    <ProductCard product={p} />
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
              <div className="row g-2">
                <div className="col-sm-6">
                  <input type="text" className="form-control" value={firstName} onChange={event => setFirstName(event.target.value)} aria-label="First name" />
                </div>
                <div className="col-sm-6">
                  <input type="text" className="form-control" value={lastName} onChange={event => setLastName(event.target.value)} aria-label="Last name" />
                </div>
              </div>
            </div>
            <div className="mb-3">
              <label className="form-label small fw-bold text-muted">{t('email_address')}</label>
              <input type="email" className="form-control" defaultValue={user?.email || 'customer@zora.rw'} readOnly disabled />
            </div>
            <div className="mb-3">
              <label className="form-label small fw-bold text-muted">{t('phone_number')}</label>
              <input type="tel" className="form-control" value={phone} onChange={event => setPhone(event.target.value)} />
            </div>
            {profileMessage && <p className={`small ${profileMessage === 'Profile saved.' ? 'text-success' : 'text-danger'}`} role="status">{profileMessage}</p>}
            <button type="button" onClick={() => void handleSaveProfile()} disabled={profileSaving} className="btn btn-primary px-4 fw-bold" style={{ borderRadius: '50px' }}>
              {profileSaving ? 'Saving...' : t('save_changes')}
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
