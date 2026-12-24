'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import type { Order } from '@/types';

type AccountTab = 'active' | 'history' | 'notifications' | 'profile';

interface UserNotification {
  id: number;
  message: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

interface DeliveryLocation {
  id: number;
  name: string;
  type: 'province' | 'district' | 'sector' | 'cell' | 'village';
  parent_id: number | null;
  delivery_fee: number;
}

const LOCATION_TYPES = ['province', 'district', 'sector', 'cell', 'village'] as const;
type LocationType = typeof LOCATION_TYPES[number];

const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;

function getSafeNotificationLink(link: string) {
  try {
    const parsed = new URL(link, window.location.origin);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') return '/user';
    return parsed.href;
  } catch {
    return '/user';
  }
}

function UserPanelContent() {
  const searchParams = useSearchParams();
  const { user, loading: authLoading, logout, updateProfile, uploadProfilePicture, changePassword, deleteAccount } = useAuth();
  const { t } = useLanguage();
  const requestedTab = searchParams.get('tab');
  const [activeTab, setActiveTab] = useState<AccountTab>(
    requestedTab === 'history' || requestedTab === 'notifications' || requestedTab === 'profile'
      ? requestedTab
      : 'active'
  );
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState('');
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [notificationsLoaded, setNotificationsLoaded] = useState(false);
  const [loadingNotifications, setLoadingNotifications] = useState(false);
  const [notificationsError, setNotificationsError] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [profileSaving, setProfileSaving] = useState(false);
  const [profileMessage, setProfileMessage] = useState('');
  const [profileSaved, setProfileSaved] = useState(false);
  const [profilePictureFile, setProfilePictureFile] = useState<File | null>(null);
  const [profilePictureSaving, setProfilePictureSaving] = useState(false);
  const [profilePictureMessage, setProfilePictureMessage] = useState('');
  const [profilePictureSaved, setProfilePictureSaved] = useState(false);
  const [newPassword, setNewPassword] = useState('');
  const [passwordSaving, setPasswordSaving] = useState(false);
  const [passwordMessage, setPasswordMessage] = useState('');
  const [passwordSaved, setPasswordSaved] = useState(false);
  const [confirmDeletePassword, setConfirmDeletePassword] = useState('');
  const [deletingAccount, setDeletingAccount] = useState(false);
  const [accountDeleteMessage, setAccountDeleteMessage] = useState('');
  const [accountDeleteSuccess, setAccountDeleteSuccess] = useState(false);
  const [cancelingOrder, setCancelingOrder] = useState<number | null>(null);
  const [removingOrder, setRemovingOrder] = useState<number | null>(null);
  const [editingLocationOrder, setEditingLocationOrder] = useState<number | null>(null);
  const [locationOptions, setLocationOptions] = useState<Record<LocationType, DeliveryLocation[]>>({
    province: [], district: [], sector: [], cell: [], village: [],
  });
  const [locationSelection, setLocationSelection] = useState<Record<LocationType, string>>({
    province: '', district: '', sector: '', cell: '', village: '',
  });
  const [locationSaving, setLocationSaving] = useState(false);
  const [locationMessage, setLocationMessage] = useState('');

  const openLocationEditor = async (orderId: number) => {
    setEditingLocationOrder(orderId);
    setLocationMessage('');
    setLocationSelection({ province: '', district: '', sector: '', cell: '', village: '' });
    setLocationOptions({ province: [], district: [], sector: [], cell: [], village: [] });
    try {
      const response = await fetch('/api/locations?type=province');
      const data = await response.json();
      if (!response.ok || data.status !== 'success') throw new Error(data.message || 'Could not load provinces.');
      setLocationOptions(current => ({ ...current, province: data.data || [] }));
    } catch (error) {
      setLocationMessage(error instanceof Error ? error.message : 'Could not load locations.');
    }
  };

  const handleLocationLevelChange = async (type: LocationType, value: string) => {
    const index = LOCATION_TYPES.indexOf(type);
    const nextSelection = { ...locationSelection, [type]: value };
    LOCATION_TYPES.slice(index + 1).forEach(child => {
      nextSelection[child] = '';
    });
    setLocationSelection(nextSelection);
    setLocationOptions(current => {
      const next = { ...current };
      LOCATION_TYPES.slice(index + 1).forEach(child => { next[child] = []; });
      return next;
    });

    const childType = LOCATION_TYPES[index + 1];
    if (!value || !childType) return;
    try {
      const response = await fetch(`/api/locations?type=${childType}&parent_id=${encodeURIComponent(value)}`);
      const data = await response.json();
      if (!response.ok || data.status !== 'success') throw new Error(data.message || `Could not load ${childType}s.`);
      setLocationOptions(current => ({ ...current, [childType]: data.data || [] }));
    } catch (error) {
      setLocationMessage(error instanceof Error ? error.message : 'Could not load locations.');
    }
  };

  const saveOrderLocation = async () => {
    if (!editingLocationOrder) return;
    if (LOCATION_TYPES.some(type => !locationSelection[type])) {
      setLocationMessage('Please select the complete delivery location.');
      return;
    }
    setLocationSaving(true);
    setLocationMessage('');
    try {
      const response = await fetch(`/api/orders/${editingLocationOrder}/location`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          location_ids: Object.fromEntries(LOCATION_TYPES.map(type => [type, Number(locationSelection[type])]))
        }),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') throw new Error(data.message || 'Could not update the delivery location.');
      setOrders(current => current.map(order => order.id === editingLocationOrder ? data.order : order));
      setEditingLocationOrder(null);
    } catch (error) {
      setLocationMessage(error instanceof Error ? error.message : 'Could not update the delivery location.');
    } finally {
      setLocationSaving(false);
    }
  };

  useEffect(() => {
    if (requestedTab === 'history' || requestedTab === 'notifications' || requestedTab === 'profile') {
      setActiveTab(requestedTab);
    } else if (requestedTab === 'active' || requestedTab === 'orders') {
      setActiveTab('active');
    }
  }, [requestedTab]);

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setOrders([]);
      setLoadingOrders(false);
      return;
    }

    const controller = new AbortController();
    setLoadingOrders(true);
    setOrdersError('');
    fetch('/api/orders', { signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok || data.status !== 'success' || !Array.isArray(data.orders)) {
          throw new Error(data.message || 'Unable to load your orders.');
        }
        if (!controller.signal.aborted) setOrders(data.orders);
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setOrdersError(error instanceof Error ? error.message : 'Unable to load your orders.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingOrders(false);
      });

    return () => controller.abort();
  }, [authLoading, user?.id]);

  useEffect(() => {
    if (authLoading || !user || activeTab !== 'notifications' || notificationsLoaded) return;
    const controller = new AbortController();
    setLoadingNotifications(true);
    setNotificationsError('');
    fetch('/api/notifications', { signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok || data.status !== 'success' || !Array.isArray(data.notifications)) {
          throw new Error(data.message || 'Unable to load your notifications.');
        }
        if (!controller.signal.aborted) {
          setNotifications(data.notifications);
          setNotificationsLoaded(true);
        }
      })
      .catch(error => {
        if (!controller.signal.aborted) {
          setNotificationsError(error instanceof Error ? error.message : 'Unable to load your notifications.');
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoadingNotifications(false);
      });
    return () => controller.abort();
  }, [activeTab, authLoading, notificationsLoaded, user?.id]);

  useEffect(() => {
    setFirstName(user?.first_name || '');
    setLastName(user?.last_name || '');
    setPhone(user?.phone || '');
  }, [user?.id, user?.first_name, user?.last_name, user?.phone]);

  const activeOrders = useMemo(
    () => orders.filter(order => !['Delivered', 'Cancelled'].includes(order.status)),
    [orders]
  );
  const historyOrders = useMemo(
    () => orders.filter(order => ['Delivered', 'Cancelled'].includes(order.status)),
    [orders]
  );

  const handleSaveProfile = async () => {
    setProfileSaving(true);
    setProfileMessage('');
    setProfileSaved(false);
    const result = await updateProfile(firstName, lastName, phone);
    setProfileSaving(false);
    setProfileSaved(result.success);
    setProfileMessage(result.success ? 'Profile saved.' : result.error || 'Unable to update your profile.');
  };

  const handleUploadProfilePicture = async () => {
    if (!profilePictureFile) return;
    setProfilePictureSaving(true);
    setProfilePictureMessage('');
    setProfilePictureSaved(false);
    const result = await uploadProfilePicture(profilePictureFile);
    setProfilePictureSaving(false);
    setProfilePictureSaved(result.success);
    setProfilePictureMessage(result.success ? 'Profile picture updated.' : result.error || 'Unable to update your profile picture.');
    if (result.success) setProfilePictureFile(null);
  };

  const handleChangePassword = async () => {
    setPasswordMessage('');
    setPasswordSaved(false);
    if (!STRONG_PASSWORD.test(newPassword)) {
      setPasswordMessage('Password must be at least 8 characters long, and contain at least 1 uppercase letter, 1 number, and 1 special character.');
      return;
    }
    setPasswordSaving(true);
    const result = await changePassword(newPassword);
    setPasswordSaving(false);
    setPasswordSaved(result.success);
    setPasswordMessage(result.success ? 'Your password has been updated.' : result.error || 'Unable to update your password.');
    if (result.success) setNewPassword('');
  };

  const handleDeleteAccount = async () => {
    if (!confirmDeletePassword) {
      setAccountDeleteMessage('Enter your current password to delete your account.');
      return;
    }
    if (!window.confirm('Are you sure you want to permanently delete your account? This cannot be undone. Your past orders will be preserved.')) {
      return;
    }
    setDeletingAccount(true);
    setAccountDeleteMessage('');
    const result = await deleteAccount(confirmDeletePassword);
    setDeletingAccount(false);
    setAccountDeleteSuccess(result.success);
    setAccountDeleteMessage(result.success
      ? 'Your account has been deleted successfully. Your past order history is preserved for store records.'
      : result.error || 'Unable to delete your account.');
    if (result.success) setConfirmDeletePassword('');
  };

  const handleCancelOrder = useCallback(async (orderId: number) => {
    if (!window.confirm('Are you sure you want to cancel this order?')) return;
    setCancelingOrder(orderId);
    setOrdersError('');
    try {
      const response = await fetch(`/api/orders/${orderId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason: 'Cancelled by customer' }),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success' || !data.order) {
        throw new Error(data.message || 'Unable to cancel this order.');
      }
      setOrders(current => current.map(order => order.id === orderId ? data.order : order));
    } catch (error) {
      setOrdersError(error instanceof Error ? error.message : 'Unable to cancel this order.');
    } finally {
      setCancelingOrder(null);
    }
  }, []);

  const handleRemoveOrder = useCallback(async (orderId: number) => {
    if (!window.confirm('Are you sure you want to remove this order from your history?')) return;
    setRemovingOrder(orderId);
    setOrdersError('');
    try {
      const response = await fetch(`/api/orders/${orderId}/remove-from-history`, { method: 'POST' });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') {
        throw new Error(data.message || 'Unable to remove this order from your history.');
      }
      setOrders(current => current.filter(order => order.id !== orderId));
    } catch (error) {
      setOrdersError(error instanceof Error ? error.message : 'Unable to remove this order from your history.');
    } finally {
      setRemovingOrder(null);
    }
  }, []);

  const markNotificationRead = async (notification: UserNotification) => {
    if (notification.is_read) return;
    setNotificationsError('');
    try {
      const response = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: notification.id }),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') {
        throw new Error(data.message || 'Unable to update this notification.');
      }
      setNotifications(current => current.map(item => item.id === notification.id ? { ...item, is_read: true } : item));
    } catch (error) {
      setNotificationsError(error instanceof Error ? error.message : 'Unable to update this notification.');
    }
  };

  const renderOrderList = (items: Order[], history: boolean) => {
    if (ordersError) return <div className="alert alert-danger" role="alert">{ordersError}</div>;
    if (loadingOrders || authLoading) {
      return <div className="text-center py-5"><span className="spinner-border text-primary" role="status" /></div>;
    }
    if (items.length === 0) {
      return (
        <div className="text-center py-5 admin-card">
          <i className={`fas ${history ? 'fa-history' : 'fa-box-open'} text-muted mb-3`} style={{ fontSize: '3rem', opacity: 0.35 }} aria-hidden="true"></i>
          <h5 className="fw-bold">{history ? t('no_order_history') : t('no_active_orders')}</h5>
          <p className="text-muted">{history ? t('no_order_history_desc') : t('no_active_orders_desc')}</p>
          {!history && <Link href="/shop" className="btn-hero btn-sm mt-2">{t('start_shopping')}</Link>}
        </div>
      );
    }
    return (
      <>
      <div>
        <div className="d-flex justify-content-between align-items-center mb-3 p-3 rounded-3 flex-wrap gap-2" style={{ background: 'var(--bg2)', border: '1px solid var(--border)' }}>
          <div>
            <h2 className="h6 fw-bold mb-0"><i className={`fas ${history ? 'fa-history' : 'fa-box-open'} me-2 text-primary`} aria-hidden="true"></i>{history ? t('order_history') : t('active_orders')}</h2>
            <small className="text-muted">{items.length} {history ? 'past orders' : 'ongoing orders'}</small>
          </div>
          <Link href={`/print-order${history ? '?history=1' : ''}`} target="_blank" className="btn btn-sm btn-primary px-3 py-2 rounded-pill">
            <i className="fas fa-print me-2" aria-hidden="true"></i>Print {history ? 'History' : 'Orders'} Table
          </Link>
        </div>

        <div className="d-flex flex-column gap-3">
          {items.map(order => (
            <article key={order.id} className="card mb-4 shadow-sm border-0 overflow-hidden" style={{ borderRadius: '16px', background: 'var(--bg2)' }}>
              <div className="card-header bg-white border-bottom-0 pt-3 pb-2 px-4 d-flex justify-content-between align-items-center flex-wrap gap-2">
                <div>
                  <h3 className="h6 fw-bold mb-1" style={{ color: 'var(--text1)', fontSize: '1.1rem' }}>Order {order.order_number || `#${order.id}`}</h3>
                  <small className="text-muted" style={{ fontSize: '0.8rem' }}>
                    <i className="far fa-calendar-alt me-1" aria-hidden="true"></i>
                    {new Date(order.created_at).toLocaleDateString('en-US', {
                      month: 'short',
                      day: '2-digit',
                      year: 'numeric',
                    })} at {new Date(order.created_at).toLocaleTimeString('en-US', {
                      hour: '2-digit',
                      minute: '2-digit',
                    })}
                  </small>
                </div>
                <div className="d-flex align-items-center gap-2">
                  <span className={`badge px-3 py-2 rounded-pill ${order.status === 'Delivered' ? 'bg-success' : order.status === 'Cancelled' ? 'bg-danger' : order.status === 'Shipped' ? 'bg-info text-dark' : 'bg-warning text-dark'}`}>
                    {order.status}
                  </span>
                </div>
              </div>

              <div className="card-body px-4 pt-2 pb-3">
                <div className="mt-3">
                  {(order.items || []).map(item => {
                    const image = item.image?.startsWith('http') || item.image?.startsWith('/')
                      ? item.image
                      : `/uploads/${item.image || ''}`;
                    return (
                      <div key={item.id} className="d-flex align-items-center mb-3 pb-3 border-bottom" style={{ borderColor: 'var(--border)' }}>
                        <div className="me-3 flex-shrink-0 rounded-3 p-1" style={{ width: 70, height: 70, background: '#fff', boxShadow: '0 2px 5px rgba(0,0,0,0.05)' }}>
                          {item.image ? (
                            <img src={image} alt={item.product_name || item.name || ''} className="w-100 h-100 rounded-3" style={{ objectFit: 'cover' }} />
                          ) : (
                            <div className="w-100 h-100 d-flex align-items-center justify-content-center bg-light rounded-3">
                              <i className="fas fa-box text-muted" aria-hidden="true"></i>
                            </div>
                          )}
                        </div>
                        <div className="flex-grow-1">
                          <h4 className="h6 fw-bold mb-1" style={{ color: 'var(--text1)' }}>{item.product_name || item.name}</h4>
                          <div className="text-muted d-flex flex-wrap align-items-center gap-2 mt-1" style={{ fontSize: '0.85rem' }}>
                            <span>Qty: <strong>{item.quantity}</strong></span>
                            {item.color && <span className="badge py-1 px-2 rounded-pill bg-light text-dark border">Color: <strong>{item.color}</strong></span>}
                            {item.size && <span className="badge py-1 px-2 rounded-pill bg-light text-dark border">Size: <strong>{item.size}</strong></span>}
                            <span>Price: {Number(item.price).toLocaleString()} RWF</span>
                          </div>
                        </div>
                        <strong className="ms-3 text-end text-nowrap" style={{ color: 'var(--text1)' }}>
                          {(Number(item.quantity) * Number(item.price)).toLocaleString()} RWF
                        </strong>
                      </div>
                    );
                  })}
                </div>

                <div className="d-flex justify-content-between align-items-center mt-4 pt-2 flex-wrap gap-3">
                  <div>
                    <span className="text-muted d-block mb-1 small">{t('order_total')}</span>
                    <strong className="fs-5" style={{ color: 'var(--accent)' }}>{Number(order.total_amount).toLocaleString()} RWF</strong>
                  </div>
                  <div className="flex-grow-1">
                    <span className="text-muted d-block mb-1 small">{t('delivery_location_lbl')}</span>
                    <strong style={{ color: 'var(--text1)', fontSize: '0.95rem' }}>
                      {order.shipping_address || [order.shipping_village, order.shipping_cell, order.shipping_sector, order.shipping_district, order.shipping_province]
                        .filter(Boolean).join(', ')}
                    </strong>
                  </div>
                  {['Cancelled', 'Auto-Cancelled', 'Declined'].includes(order.status) && (
                    <div>
                      <span className="text-muted d-block mb-1 small">Status &amp; Reason</span>
                      <strong className="text-danger d-block" style={{ fontSize: '0.95rem' }}>
                        <i className="fas fa-times-circle me-1" aria-hidden="true"></i>
                        Cancelled {order.cancelled_at ? `on ${new Date(order.cancelled_at).toLocaleDateString()}` : ''}
                      </strong>
                      {order.cancel_reason && <span className="badge bg-danger-subtle text-danger border border-danger-subtle mt-1 text-wrap text-start">{order.cancel_reason}</span>}
                    </div>
                  )}
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    <Link href={`/print-order/${encodeURIComponent(order.order_number)}`} target="_blank" className="btn btn-sm btn-outline-primary px-3 py-2 rounded-pill">
                      <i className="fas fa-print me-2" aria-hidden="true"></i>Print Details
                    </Link>
                    <Link href={`/order-track?order=${encodeURIComponent(order.order_number)}`} className="btn btn-sm btn-primary px-3 py-2 rounded-pill">
                      <i className={`fas ${order.status === 'Cancelled' ? 'fa-info-circle' : 'fa-map-marker-alt'} me-2`} aria-hidden="true"></i>
                      {history || order.status === 'Cancelled' ? 'View Details' : t('track_package')}
                    </Link>
                    {!history && order.status === 'Pending' && (
                      <>
                        <button
                          type="button"
                          onClick={() => void openLocationEditor(order.id)}
                          className="btn btn-sm btn-outline-secondary px-3 py-2 rounded-pill"
                        >
                          <i className="fas fa-map-marker-alt me-1" aria-hidden="true"></i>Edit Location
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleCancelOrder(order.id)}
                          disabled={cancelingOrder === order.id}
                          className="btn btn-sm btn-outline-danger px-3 py-2 rounded-pill"
                        >
                          {cancelingOrder === order.id ? 'Cancelling...' : <><i className="fas fa-trash me-1" aria-hidden="true"></i>{t('cancel_order')}</>}
                        </button>
                      </>
                    )}
                    {history && ['Delivered', 'Cancelled'].includes(order.status) && (
                      <button
                        type="button"
                        onClick={() => void handleRemoveOrder(order.id)}
                        disabled={removingOrder === order.id}
                        className="btn btn-sm btn-outline-danger px-3 py-2 rounded-pill"
                      >
                        {removingOrder === order.id ? 'Removing...' : <><i className="fas fa-trash-alt me-1" aria-hidden="true"></i>{t('remove_order')}</>}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            </article>
          ))}
        </div>
      </div>
      {editingLocationOrder && (
        <div className="modal d-block" tabIndex={-1} role="dialog" aria-modal="true" style={{ background: 'rgba(15,23,42,.65)' }}>
          <div className="modal-dialog modal-dialog-centered modal-lg">
            <div className="modal-content border-0 shadow-lg" style={{ background: 'var(--card)', color: 'var(--text)' }}>
              <div className="modal-header">
                <h2 className="modal-title fs-5 fw-bold">Edit pending order location</h2>
                <button type="button" className="btn-close" aria-label="Close" onClick={() => setEditingLocationOrder(null)}></button>
              </div>
              <div className="modal-body">
                {locationMessage && <div className="alert alert-danger py-2" role="alert">{locationMessage}</div>}
                <div className="row g-3">
                  {LOCATION_TYPES.map((type, index) => (
                    <div className="col-12 col-md-6" key={type}>
                      <label className="form-label fw-semibold text-capitalize" htmlFor={`edit-location-${type}`}>{type}</label>
                      <select
                        id={`edit-location-${type}`}
                        className="form-select"
                        value={locationSelection[type]}
                        disabled={index > 0 && !locationSelection[LOCATION_TYPES[index - 1]]}
                        onChange={event => void handleLocationLevelChange(type, event.target.value)}
                      >
                        <option value="">Select {type}</option>
                        {locationOptions[type].map(location => (
                          <option key={location.id} value={location.id}>{location.name}</option>
                        ))}
                      </select>
                    </div>
                  ))}
                </div>
              </div>
              <div className="modal-footer">
                <button type="button" className="btn btn-outline-secondary" onClick={() => setEditingLocationOrder(null)}>Cancel</button>
                <button type="button" className="btn btn-primary" disabled={locationSaving} onClick={() => void saveOrderLocation()}>
                  {locationSaving ? 'Updating...' : 'Update Location'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      </>
    );
  };

  return (
    <>
      <Header />
      <div className="container py-5">
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
          <div>
            <div className="section-eyebrow">{t('welcome_back')}, {user?.first_name || 'Customer'}</div>
            <h1 className="section-title mb-0">{t('my_account_orders')}</h1>
          </div>
          {user && (
            <button
              onClick={() => void logout()}
              className="btn btn-outline-danger fw-bold text-decoration-none"
              style={{ minWidth: 120, padding: '.65rem 1.25rem', borderRadius: 9, fontSize: '.82rem' }}
            >
              <i className="fas fa-sign-out-alt me-1" aria-hidden="true"></i>{t('logout')}
            </button>
          )}
        </div>

        {authLoading ? (
          <div className="text-center py-5"><span className="spinner-border text-primary" role="status" /></div>
        ) : !user ? (
          <div className="text-center py-5 admin-card">
            {accountDeleteSuccess ? (
              <>
                <h2 className="h5 fw-bold text-success">Account deleted</h2>
                <p className="text-muted">{accountDeleteMessage}</p>
                <Link href="/" className="btn btn-primary rounded-pill px-4">Continue to store</Link>
              </>
            ) : (
              <>
                <h2 className="h5 fw-bold">Sign in to your account</h2>
                <p className="text-muted">View your orders, history, and account settings.</p>
                <Link href="/login?redirect=%2Fuser" className="btn btn-primary rounded-pill px-4">Sign In</Link>
              </>
            )}
          </div>
        ) : (
          <>
            <div className="row">
              <div className="col-lg-8 mx-auto">
            <nav className="nav nav-pills mb-4" aria-label="Account sections" style={{ background: 'var(--bg2)', padding: '5px', borderRadius: '12px', display: 'inline-flex' }}>
              {([
                ['active', <><i className="fas fa-box me-2" aria-hidden="true"></i>{t('active_orders')} ({activeOrders.length})</>],
                ['history', <><i className="fas fa-history me-2" aria-hidden="true"></i>{t('order_history')} ({historyOrders.length})</>],
                ['notifications', <><i className="fas fa-bell me-2" aria-hidden="true"></i>Notifications</>],
                ['profile', <><i className="fas fa-user-cog me-2" aria-hidden="true"></i>{t('profile_settings')}</>],
              ] as [AccountTab, React.ReactNode][]).map(([tab, label]) => (
                <button
                  key={tab}
                  type="button"
                  className={`nav-link fw-bold px-3 px-md-4 py-2 ${activeTab === tab ? 'active' : ''}`}
                  onClick={() => setActiveTab(tab)}
                  aria-current={activeTab === tab ? 'page' : undefined}
                  style={{
                    borderRadius: '8px',
                    color: activeTab === tab ? '#fff' : 'var(--text)',
                  }}
                >
                  {label}
                </button>
              ))}
            </nav>

            {activeTab === 'active' && renderOrderList(activeOrders, false)}
            {activeTab === 'history' && renderOrderList(historyOrders, true)}

            {activeTab === 'notifications' && (
              <section>
                {notificationsError && <div className="alert alert-danger" role="alert">{notificationsError}</div>}
                {loadingNotifications ? (
                  <div className="text-center py-5"><span className="spinner-border text-primary" role="status" /></div>
                ) : notifications.length === 0 && !notificationsError ? (
                  <div className="text-center py-5 admin-card">
                    <i className="fas fa-bell-slash text-muted mb-3" style={{ fontSize: '3rem', opacity: 0.35 }} aria-hidden="true"></i>
                    <h2 className="h5 fw-bold">No notifications</h2>
                    <p className="text-muted mb-0">New product and store updates will appear here.</p>
                  </div>
                ) : (
                  <div className="admin-card p-0 overflow-hidden">
                    {notifications.map(notification => {
                      const safeLink = getSafeNotificationLink(notification.link);
                      return (
                        <article key={notification.id} className="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-3" style={{ background: notification.is_read ? 'transparent' : 'rgba(251,124,0,0.06)' }}>
                          <div className="d-flex align-items-start gap-3">
                            <i className="fas fa-bell text-primary mt-1" aria-hidden="true"></i>
                            <div>
                              <p className="mb-1 fw-semibold">{notification.message}</p>
                              <small className="text-muted">{new Date(notification.created_at).toLocaleString()}</small>
                              {!notification.is_read && <span className="badge bg-primary ms-2">New</span>}
                            </div>
                          </div>
                          <div className="d-flex gap-2">
                            <a href={safeLink} className="btn btn-sm btn-outline-primary rounded-pill px-3" target={safeLink.startsWith(window.location.origin) ? undefined : '_blank'} rel="noopener noreferrer">
                              View
                            </a>
                            {!notification.is_read && (
                              <button type="button" onClick={() => void markNotificationRead(notification)} className="btn btn-sm btn-outline-secondary rounded-pill px-3">
                                Mark read
                              </button>
                            )}
                          </div>
                        </article>
                      );
                    })}
                  </div>
                )}
              </section>
            )}

            {activeTab === 'profile' && (
              <div>
              <section className="admin-card p-4 shadow-sm" style={{ background: 'var(--card)', borderRadius: '14px', border: '1px solid var(--border)' }}>
                <div className="d-flex align-items-center gap-3 mb-4">
                  <div className="rounded-circle d-flex align-items-center justify-content-center overflow-hidden bg-light" style={{ width: 72, height: 72, flexShrink: 0 }}>
                    {user.profile_picture ? <img src={user.profile_picture.startsWith('/') ? user.profile_picture : `/uploads/${user.profile_picture}`} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <i className="fas fa-user fa-2x text-muted" aria-hidden="true"></i>}
                  </div>
                  <div><h2 className="h5 fw-bold mb-1">{t('profile_settings')}</h2><p className="small text-muted mb-0">Manage your profile picture and account contact information.</p></div>
                </div>
                <div className="row g-3">
                  <div className="col-sm-6">
                    <label htmlFor="profile-first-name" className="form-label small fw-bold text-muted">{t('first_name')}</label>
                    <input id="profile-first-name" type="text" className="form-control" value={firstName} onChange={event => setFirstName(event.target.value)} required />
                  </div>
                  <div className="col-sm-6">
                    <label htmlFor="profile-last-name" className="form-label small fw-bold text-muted">{t('last_name')}</label>
                    <input id="profile-last-name" type="text" className="form-control" value={lastName} onChange={event => setLastName(event.target.value)} required />
                  </div>
                  <div className="col-12">
                    <label htmlFor="profile-email" className="form-label small fw-bold text-muted">{t('email_address')}</label>
                    <input id="profile-email" type="email" className="form-control" value={user.email} readOnly disabled />
                  </div>
                  <div className="col-12">
                    <label htmlFor="profile-phone" className="form-label small fw-bold text-muted">{t('phone_number')}</label>
                    <input id="profile-phone" type="tel" className="form-control" value={phone} onChange={event => setPhone(event.target.value)} />
                  </div>
                </div>
                {profileMessage && <p className={`small mt-3 mb-0 ${profileSaved ? 'text-success' : 'text-danger'}`} role="status">{profileMessage}</p>}
                <button type="button" onClick={() => void handleSaveProfile()} disabled={profileSaving || !firstName.trim() || !lastName.trim()} className="btn btn-primary mt-3 px-4 fw-bold" style={{ borderRadius: '50px' }}>
                  {profileSaving ? 'Saving...' : t('save_changes')}
                </button>
              </section>

              <section className="admin-card p-4 shadow-sm mt-4" aria-labelledby="profile-picture-heading">
                <h2 id="profile-picture-heading" className="h5 fw-bold mb-2">Profile picture</h2>
                <p className="small text-muted">Upload a JPEG, PNG, GIF, or WebP image (5 MB maximum).</p>
                <label htmlFor="profile-picture-file" className="form-label small fw-bold text-muted">Choose an image</label>
                <input
                  key={user.profile_picture || 'profile-picture-file'}
                  id="profile-picture-file"
                  type="file"
                  className="form-control"
                  accept="image/jpeg,image/png,image/gif,image/webp"
                  onChange={event => {
                    const file = event.target.files?.[0] || null;
                    setProfilePictureMessage('');
                    setProfilePictureSaved(false);
                    if (file && file.size > 5 * 1024 * 1024) {
                      setProfilePictureFile(null);
                      setProfilePictureMessage('Profile pictures must be 5 MB or smaller.');
                    } else if (file && !['image/jpeg', 'image/png', 'image/gif', 'image/webp'].includes(file.type)) {
                      setProfilePictureFile(null);
                      setProfilePictureMessage('Choose a valid JPEG, PNG, GIF, or WebP image.');
                    } else {
                      setProfilePictureFile(file);
                    }
                  }}
                />
                {profilePictureMessage && (
                  <p className={`small mt-3 mb-0 ${profilePictureSaved ? 'text-success' : 'text-danger'}`} role={profilePictureSaved ? 'status' : 'alert'}>
                    {profilePictureMessage}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => void handleUploadProfilePicture()}
                  disabled={!profilePictureFile || profilePictureSaving}
                  className="btn btn-primary mt-3 px-4 fw-bold"
                  style={{ borderRadius: '50px' }}
                >
                  {profilePictureSaving ? 'Uploading...' : 'Upload picture'}
                </button>
              </section>

              <section className="admin-card p-4 shadow-sm mt-4" aria-labelledby="password-heading">
                <h2 id="password-heading" className="h5 fw-bold mb-2">Change password</h2>
                <p className="small text-muted">Use at least 8 characters, including an uppercase letter, a number, and a special character.</p>
                <label htmlFor="account-new-password" className="form-label small fw-bold text-muted">New password</label>
                <input
                  id="account-new-password"
                  type="password"
                  className="form-control"
                  value={newPassword}
                  onChange={event => setNewPassword(event.target.value)}
                  autoComplete="new-password"
                />
                {passwordMessage && (
                  <p className={`small mt-3 mb-0 ${passwordSaved ? 'text-success' : 'text-danger'}`} role={passwordSaved ? 'status' : 'alert'}>
                    {passwordMessage}
                  </p>
                )}
                <button
                  type="button"
                  onClick={() => void handleChangePassword()}
                  disabled={passwordSaving || !newPassword}
                  className="btn btn-primary mt-3 px-4 fw-bold"
                  style={{ borderRadius: '50px' }}
                >
                  {passwordSaving ? 'Updating...' : 'Change password'}
                </button>
              </section>

              <section className="card mt-4 border-0 shadow-sm" aria-labelledby="delete-account-heading" style={{ borderRadius: '16px', background: 'var(--bg2)', borderLeft: '4px solid #ef4444' }}>
                <div className="card-body p-4">
                  <h2 id="delete-account-heading" className="h5 fw-bold text-danger mb-2">
                    <i className="fas fa-exclamation-triangle me-2" aria-hidden="true"></i>Delete account
                  </h2>
                  <p className="small text-muted">
                    Permanently delete your account and personal profile. Your past orders will remain preserved for fulfillment and accounting.
                  </p>
                  <label htmlFor="delete-account-password" className="form-label small fw-bold text-muted">Current password</label>
                  <input
                    id="delete-account-password"
                    type="password"
                    className="form-control"
                    value={confirmDeletePassword}
                    onChange={event => setConfirmDeletePassword(event.target.value)}
                    autoComplete="current-password"
                  />
                  {accountDeleteMessage && (
                    <p className={`small mt-3 mb-0 ${accountDeleteSuccess ? 'text-success' : 'text-danger'}`} role={accountDeleteSuccess ? 'status' : 'alert'}>
                      {accountDeleteMessage}
                    </p>
                  )}
                  <button
                    type="button"
                    onClick={() => void handleDeleteAccount()}
                    disabled={deletingAccount || !confirmDeletePassword}
                    className="btn btn-outline-danger mt-3 px-4 fw-bold"
                    style={{ borderRadius: '50px' }}
                  >
                    {deletingAccount ? 'Deleting account...' : 'Delete my account'}
                  </button>
                </div>
              </section>
              </div>
            )}
              </div>
            </div>
          </>
        )}
      </div>
      <Footer />
    </>
  );
}

export default function UserPanelPage() {
  return (
    <Suspense fallback={<div className="container py-5 text-center"><span className="spinner-border text-primary" role="status" /></div>}>
      <UserPanelContent />
    </Suspense>
  );
}
