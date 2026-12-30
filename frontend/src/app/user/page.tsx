'use client';

import React, { Suspense, useCallback, useEffect, useMemo, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import Swal from 'sweetalert2';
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
  const [clearingHistory, setClearingHistory] = useState(false);
  const [clearingNotifications, setClearingNotifications] = useState(false);
  const [markingAllRead, setMarkingAllRead] = useState(false);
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
    if (authLoading || !user) return;
    const controller = new AbortController();
    setLoadingNotifications(true);
    setNotificationsError('');
    fetch('/api/notifications', { signal: controller.signal, cache: 'no-store' })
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
  }, [authLoading, user?.id]);

  useEffect(() => {
    setFirstName(user?.first_name || '');
    setLastName(user?.last_name || '');
    setPhone(user?.phone || '');
  }, [user?.id, user?.first_name, user?.last_name, user?.phone]);

  const HISTORY_STATUSES = ['Delivered', 'Cancelled', 'Declined', 'Failed'];

  const activeOrders = useMemo(
    () => orders.filter(order => !HISTORY_STATUSES.includes(order.status)),
    [orders]
  );
  const historyOrders = useMemo(
    () => orders.filter(order => HISTORY_STATUSES.includes(order.status)),
    [orders]
  );
  const unreadNotifCount = useMemo(
    () => notifications.filter(n => !n.is_read).length,
    [notifications]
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
    const confirm = await Swal.fire({
      title: 'Delete Account?',
      text: 'Are you sure you want to permanently delete your account? This cannot be undone. Your past orders will be preserved.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Yes, Delete',
      cancelButtonText: 'Cancel',
      reverseButtons: true,
      focusCancel: true,
    });
    if (!confirm.isConfirmed) {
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
    const confirm = await Swal.fire({
      title: 'Cancel Order?',
      text: 'Please tell us why you want to cancel this order.',
      input: 'textarea',
      inputPlaceholder: 'e.g. Ordered by mistake, changed my mind, wrong delivery address...',
      inputAttributes: {
        'aria-label': 'Reason for cancellation',
        maxlength: '500',
        rows: '3',
      },
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Yes, Cancel Order',
      cancelButtonText: 'Keep Order',
      reverseButtons: true,
      focusCancel: true,
      inputValidator: (value) => {
        if (!value || !value.trim()) {
          return 'Please enter a reason for cancelling your order.';
        }
        return null;
      },
    });
    if (!confirm.isConfirmed) return;
    const reason = String(confirm.value || '').trim();
    setCancelingOrder(orderId);
    setOrdersError('');
    try {
      const response = await fetch(`/api/orders/${orderId}/cancel`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ reason }),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success' || !data.order) {
        throw new Error(data.message || 'Unable to cancel this order.');
      }
      setOrders(current => current.map(order => order.id === orderId ? data.order : order));
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Order cancelled', timer: 1600, showConfirmButton: false });
    } catch (error) {
      setOrdersError(error instanceof Error ? error.message : 'Unable to cancel this order.');
    } finally {
      setCancelingOrder(null);
    }
  }, []);

  const handleRemoveOrder = useCallback(async (orderId: number) => {
    const confirm = await Swal.fire({
      title: 'Remove Order?',
      text: 'Are you sure you want to remove this order from your history?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Yes, Remove',
      cancelButtonText: 'Cancel',
      reverseButtons: true,
      focusCancel: true,
    });
    if (!confirm.isConfirmed) return;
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

  const handleClearOrderHistory = useCallback(async () => {
    if (historyOrders.length === 0) return;
    const confirm = await Swal.fire({
      title: 'Clear All Order History?',
      text: `This will remove ${historyOrders.length} finished order(s) from your account view only. They will stay safely preserved in Zora Admin records.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Yes, Clear All',
      cancelButtonText: 'Keep History',
      reverseButtons: true,
      focusCancel: true,
    });
    if (!confirm.isConfirmed) return;
    setClearingHistory(true);
    setOrdersError('');
    try {
      const response = await fetch('/api/orders/clear-history', {
        method: 'POST',
        credentials: 'include',
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') {
        throw new Error(data.message || 'Unable to clear your order history.');
      }
      setOrders(current => current.filter(order => !['Delivered', 'Cancelled', 'Declined', 'Failed'].includes(order.status)));
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: 'Order history cleared from your view',
        timer: 1800,
        showConfirmButton: false,
      });
    } catch (error) {
      Swal.fire('Error', error instanceof Error ? error.message : 'Unable to clear your order history.', 'error');
    } finally {
      setClearingHistory(false);
    }
  }, [historyOrders.length]);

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
      window.dispatchEvent(new Event('zora:notifications-updated'));
    } catch (error) {
      setNotificationsError(error instanceof Error ? error.message : 'Unable to update this notification.');
    }
  };

  const handleMarkAllNotificationsRead = async () => {
    if (unreadNotifCount === 0) return;
    setMarkingAllRead(true);
    setNotificationsError('');
    try {
      const response = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ markAllRead: true }),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') {
        throw new Error(data.message || 'Unable to mark notifications as read.');
      }
      setNotifications(current => current.map(item => ({ ...item, is_read: true })));
      window.dispatchEvent(new Event('zora:notifications-updated'));
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'All marked as read', timer: 1400, showConfirmButton: false });
    } catch (error) {
      setNotificationsError(error instanceof Error ? error.message : 'Unable to mark notifications as read.');
    } finally {
      setMarkingAllRead(false);
    }
  };

  const handleClearAllNotifications = async () => {
    if (notifications.length === 0) return;
    const confirm = await Swal.fire({
      title: 'Clear All Notifications?',
      text: 'This will remove all notifications from your account view only. Admin and store notifications remain untouched.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Yes, Clear All',
      cancelButtonText: 'Keep Notifications',
      reverseButtons: true,
      focusCancel: true,
    });
    if (!confirm.isConfirmed) return;
    setClearingNotifications(true);
    setNotificationsError('');
    try {
      const response = await fetch('/api/notifications', {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') {
        throw new Error(data.message || 'Unable to clear notifications.');
      }
      setNotifications([]);
      window.dispatchEvent(new Event('zora:notifications-updated'));
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Notifications cleared', timer: 1600, showConfirmButton: false });
    } catch (error) {
      Swal.fire('Error', error instanceof Error ? error.message : 'Unable to clear notifications.', 'error');
    } finally {
      setClearingNotifications(false);
    }
  };

  const getOrderBadgeStyle = (status: string): React.CSSProperties => {
    switch ((status || '').toLowerCase()) {
      case 'delivered':
        return { background: '#dcfce7', color: '#166534', border: '1px solid #bbf7d0' };
      case 'cancelled':
      case 'auto-cancelled':
      case 'declined':
      case 'failed':
        return { background: '#fee2e2', color: '#b91c1c', border: '1px solid #fecaca' };
      case 'shipped':
      case 'delivery requested':
        return { background: '#dbeafe', color: '#1d4ed8', border: '1px solid #bfdbfe' };
      case 'processing':
        return { background: '#e0f2fe', color: '#0369a1', border: '1px solid #bae6fd' };
      default:
        return { background: '#fef3c7', color: '#b45309', border: '1px solid #fde68a' };
    }
  };

  const renderOrderList = (items: Order[], history: boolean) => {
    if (ordersError) return <div className="alert alert-danger rounded-3" role="alert">{ordersError}</div>;
    if (loadingOrders || authLoading) {
      return <div className="text-center py-5"><span className="spinner-border text-primary" role="status" /></div>;
    }
    if (items.length === 0) {
      return (
        <div
          className="text-center py-5 px-4 shadow-sm"
          style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '16px' }}
        >
          <div
            className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-circle"
            style={{ width: 64, height: 64, background: 'var(--bg2)', color: 'var(--text3)' }}
          >
            <i className={`fas ${history ? 'fa-history' : 'fa-box-open'} fa-lg`} aria-hidden="true"></i>
          </div>
          <h5 className="fw-bold mb-1" style={{ color: 'var(--text)' }}>
            {history ? t('no_order_history') : t('no_active_orders')}
          </h5>
          <p className="text-muted small mb-3">
            {history ? t('no_order_history_desc') : t('no_active_orders_desc')}
          </p>
          {!history && (
            <Link href="/shop" className="btn btn-primary rounded-pill px-4 fw-semibold">
              <i className="fas fa-shopping-bag me-2"></i>{t('start_shopping')}
            </Link>
          )}
        </div>
      );
    }
    return (
      <>
      <div>
        <div
          className="d-flex justify-content-between align-items-center mb-3 p-3 px-4 flex-wrap gap-2 shadow-sm"
          style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '14px' }}
        >
          <div>
            <h2 className="h6 fw-bold mb-0 d-flex align-items-center gap-2" style={{ color: 'var(--text)' }}>
              <i className={`fas ${history ? 'fa-history' : 'fa-box-open'} text-primary`} aria-hidden="true"></i>
              <span>{history ? t('order_history') : t('active_orders')}</span>
            </h2>
            <small className="text-muted">{items.length} {history ? 'finished order(s) in your view' : 'ongoing order(s)'}</small>
          </div>
          <div className="d-flex align-items-center gap-2 flex-wrap">
            {history && (
              <button
                type="button"
                onClick={() => void handleClearOrderHistory()}
                disabled={clearingHistory}
                className="btn btn-sm btn-outline-danger px-3 py-2 rounded-pill fw-semibold d-inline-flex align-items-center gap-1"
              >
                <i className="fas fa-trash-alt" aria-hidden="true"></i>
                <span>{clearingHistory ? 'Clearing...' : 'Clear All History'}</span>
              </button>
            )}
            <Link href={`/print-order${history ? '?history=1' : ''}`} target="_blank" className="btn btn-sm btn-primary px-3 py-2 rounded-pill fw-semibold d-inline-flex align-items-center gap-1">
              <i className="fas fa-print" aria-hidden="true"></i>
              <span>Print {history ? 'History' : 'Orders'}</span>
            </Link>
          </div>
        </div>

        <div className="d-flex flex-column gap-3">
          {items.map(order => (
            <article
              key={order.id}
              className="shadow-sm overflow-hidden"
              style={{ borderRadius: '16px', background: 'var(--card)', border: '1px solid var(--border)' }}
            >
              <div
                className="px-4 py-3 d-flex justify-content-between align-items-center flex-wrap gap-2"
                style={{ background: 'var(--bg2)', borderBottom: '1px solid var(--border)' }}
              >
                <div>
                  <h3 className="h6 fw-bold mb-1" style={{ color: 'var(--text)', fontSize: '0.98rem' }}>
                    Order {order.order_number || `#${order.id}`}
                  </h3>
                  <small className="text-muted" style={{ fontSize: '0.76rem' }}>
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
                <span
                  className="px-3 py-1 rounded-pill fw-bold"
                  style={{ ...getOrderBadgeStyle(order.status), fontSize: '0.72rem', letterSpacing: '0.02em' }}
                >
                  {order.status}
                </span>
              </div>

              <div className="p-4">
                <div>
                  {(order.items || []).map(item => {
                    const image = item.image?.startsWith('http') || item.image?.startsWith('/')
                      ? item.image
                      : `/uploads/${item.image || ''}`;
                    return (
                      <div key={item.id} className="d-flex align-items-center mb-3 pb-3 border-bottom" style={{ borderColor: 'var(--border)' }}>
                        <div className="me-3 flex-shrink-0 rounded-3 overflow-hidden" style={{ width: 62, height: 62, background: 'var(--bg2)', border: '1px solid var(--border)' }}>
                          {item.image ? (
                            <img src={image} alt={item.product_name || item.name || ''} className="w-100 h-100" style={{ objectFit: 'cover' }} />
                          ) : (
                            <div className="w-100 h-100 d-flex align-items-center justify-content-center">
                              <i className="fas fa-box text-muted" aria-hidden="true"></i>
                            </div>
                          )}
                        </div>
                        <div className="flex-grow-1 min-w-0">
                          <h4 className="fw-bold mb-1 text-truncate" style={{ color: 'var(--text)', fontSize: '0.88rem' }}>{item.product_name || item.name}</h4>
                          <div className="text-muted d-flex flex-wrap align-items-center gap-2" style={{ fontSize: '0.76rem' }}>
                            <span>Qty: <strong>{item.quantity}</strong></span>
                            {item.color && <span className="badge py-1 px-2 rounded-pill bg-light text-dark border">Color: <strong>{item.color}</strong></span>}
                            {item.size && <span className="badge py-1 px-2 rounded-pill bg-light text-dark border">Size: <strong>{item.size}</strong></span>}
                            <span>Price: {Number(item.price).toLocaleString()} RWF</span>
                          </div>
                        </div>
                        <strong className="ms-3 text-end text-nowrap" style={{ color: 'var(--text)', fontSize: '0.88rem' }}>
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
                  {['Cancelled', 'Auto-Cancelled', 'Declined', 'Failed'].includes(order.status) && (
                    <div>
                      <span className="text-muted d-block mb-1 small">Status &amp; Reason</span>
                      <strong className="text-danger d-block" style={{ fontSize: '0.95rem' }}>
                        <i className="fas fa-times-circle me-1" aria-hidden="true"></i>
                        {order.status} {order.cancelled_at ? `on ${new Date(order.cancelled_at).toLocaleDateString()}` : ''}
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
                    {history && ['Delivered', 'Cancelled', 'Declined', 'Failed'].includes(order.status) && (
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
      <div className="container py-4 py-md-5" style={{ maxWidth: '1080px' }}>
        {authLoading ? (
          <div className="text-center py-5"><span className="spinner-border text-primary" role="status" /></div>
        ) : !user ? (
          <div
            className="text-center py-5 px-4 shadow-sm mx-auto"
            style={{ maxWidth: '520px', background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '18px' }}
          >
            {accountDeleteSuccess ? (
              <>
                <div className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-circle" style={{ width: 64, height: 64, background: '#dcfce7', color: '#166534' }}>
                  <i className="fas fa-check fa-lg" aria-hidden="true"></i>
                </div>
                <h2 className="h5 fw-bold text-success">Account deleted</h2>
                <p className="text-muted small">{accountDeleteMessage}</p>
                <Link href="/" className="btn btn-primary rounded-pill px-4 fw-semibold">Continue to store</Link>
              </>
            ) : (
              <>
                <div className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-circle" style={{ width: 64, height: 64, background: 'rgba(37,99,235,0.1)', color: '#2563eb' }}>
                  <i className="fas fa-user fa-lg" aria-hidden="true"></i>
                </div>
                <h2 className="h5 fw-bold">Sign in to your account</h2>
                <p className="text-muted small">View your orders, history, notifications, and account settings.</p>
                <Link href="/login?redirect=%2Fuser" className="btn btn-primary rounded-pill px-4 fw-semibold">Sign In</Link>
              </>
            )}
          </div>
        ) : (
          <>
            {/* ===== PROFILE HERO SUMMARY CARD ===== */}
            <div
              className="p-4 mb-4 shadow-sm position-relative overflow-hidden"
              style={{
                borderRadius: '18px',
                background: 'linear-gradient(135deg, #0f172a 0%, #1e3a8a 60%, #2563eb 100%)',
                color: '#ffffff',
              }}
            >
              <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 position-relative" style={{ zIndex: 1 }}>
                <div className="d-flex align-items-center gap-3">
                  <div
                    className="rounded-circle d-flex align-items-center justify-content-center overflow-hidden flex-shrink-0"
                    style={{
                      width: 68,
                      height: 68,
                      background: 'rgba(255,255,255,0.16)',
                      border: '2px solid rgba(255,255,255,0.35)',
                      fontSize: '1.45rem',
                      fontWeight: 800,
                    }}
                  >
                    {user.profile_picture ? (
                      <img
                        src={user.profile_picture.startsWith('/') ? user.profile_picture : `/uploads/${user.profile_picture}`}
                        alt=""
                        style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                      />
                    ) : (
                      <span>{(user.first_name?.[0] || 'U').toUpperCase()}{(user.last_name?.[0] || '').toUpperCase()}</span>
                    )}
                  </div>
                  <div>
                    <div className="text-uppercase fw-bold" style={{ fontSize: '0.68rem', letterSpacing: '0.08em', color: '#bfdbfe' }}>
                      {t('welcome_back')}
                    </div>
                    <h1 className="h4 fw-bold mb-1 text-white">
                      {user.first_name} {user.last_name}
                    </h1>
                    <div className="d-flex flex-wrap align-items-center gap-3" style={{ fontSize: '0.8rem', color: 'rgba(255,255,255,0.82)' }}>
                      <span><i className="fas fa-envelope me-1" aria-hidden="true"></i>{user.email}</span>
                      {user.phone && <span><i className="fas fa-phone-alt me-1" aria-hidden="true"></i>{user.phone}</span>}
                    </div>
                  </div>
                </div>
                <div className="d-flex align-items-center gap-2">
                  <Link
                    href="/shop"
                    className="btn btn-sm fw-semibold px-3 py-2 rounded-pill text-decoration-none"
                    style={{ background: 'rgba(255,255,255,0.16)', color: '#fff', border: '1px solid rgba(255,255,255,0.28)' }}
                  >
                    <i className="fas fa-shopping-bag me-1" aria-hidden="true"></i> Shop
                  </Link>
                  <button
                    type="button"
                    onClick={() => void logout()}
                    className="btn btn-sm fw-bold px-4 py-2 rounded-pill"
                    style={{ background: '#ffffff', color: '#dc2626', border: 'none' }}
                  >
                    {t('logout')}
                  </button>
                </div>
              </div>

              {/* Quick Stats Strip */}
              <div className="row g-2 mt-4">
                <div className="col-4">
                  <button
                    type="button"
                    onClick={() => setActiveTab('active')}
                    className="w-100 text-start border-0 rounded-3 p-3"
                    style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', cursor: 'pointer' }}
                  >
                    <div style={{ fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#bfdbfe' }}>Active Orders</div>
                    <div className="fs-4 fw-bold lh-1 mt-1">{activeOrders.length}</div>
                  </button>
                </div>
                <div className="col-4">
                  <button
                    type="button"
                    onClick={() => setActiveTab('history')}
                    className="w-100 text-start border-0 rounded-3 p-3"
                    style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', cursor: 'pointer' }}
                  >
                    <div style={{ fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#bfdbfe' }}>Order History</div>
                    <div className="fs-4 fw-bold lh-1 mt-1">{historyOrders.length}</div>
                  </button>
                </div>
                <div className="col-4">
                  <button
                    type="button"
                    onClick={() => setActiveTab('notifications')}
                    className="w-100 text-start border-0 rounded-3 p-3"
                    style={{ background: 'rgba(255,255,255,0.12)', color: '#fff', cursor: 'pointer' }}
                  >
                    <div style={{ fontSize: '0.68rem', textTransform: 'uppercase', letterSpacing: '0.05em', color: '#bfdbfe' }}>Unread Alerts</div>
                    <div className="fs-4 fw-bold lh-1 mt-1">{unreadNotifCount}</div>
                  </button>
                </div>
              </div>
            </div>

            {/* ===== TAB NAVIGATION ===== */}
            <div className="mb-4 overflow-auto pb-1">
              <nav
                className="nav nav-pills flex-nowrap gap-1"
                aria-label="Account sections"
                style={{
                  background: 'var(--card)',
                  border: '1px solid var(--border)',
                  padding: '6px',
                  borderRadius: '14px',
                  display: 'inline-flex',
                  minWidth: 'min(100%, max-content)',
                }}
              >
                {([
                  ['active', <><i className="fas fa-box me-2" aria-hidden="true"></i>{t('active_orders')} <span className={`badge rounded-pill ms-1 ${activeTab === 'active' ? 'bg-white text-primary' : 'bg-secondary-subtle text-secondary'}`} style={{ fontSize: '0.68rem' }}>{activeOrders.length}</span></>],
                  ['history', <><i className="fas fa-history me-2" aria-hidden="true"></i>{t('order_history')} <span className={`badge rounded-pill ms-1 ${activeTab === 'history' ? 'bg-white text-primary' : 'bg-secondary-subtle text-secondary'}`} style={{ fontSize: '0.68rem' }}>{historyOrders.length}</span></>],
                  ['notifications', <><i className="fas fa-bell me-2" aria-hidden="true"></i>Notifications {notifications.length > 0 && <span className={`badge rounded-pill ms-1 ${activeTab === 'notifications' ? 'bg-white text-primary' : unreadNotifCount > 0 ? 'bg-danger text-white' : 'bg-secondary-subtle text-secondary'}`} style={{ fontSize: '0.68rem' }}>{unreadNotifCount || notifications.length}</span>}</>],
                  ['profile', <><i className="fas fa-user-cog me-2" aria-hidden="true"></i>{t('profile_settings')}</>],
                ] as [AccountTab, React.ReactNode][]).map(([tab, label]) => (
                  <button
                    key={tab}
                    type="button"
                    className={`nav-link fw-semibold px-3 px-md-4 py-2 text-nowrap ${activeTab === tab ? 'active' : ''}`}
                    onClick={() => setActiveTab(tab)}
                    aria-current={activeTab === tab ? 'page' : undefined}
                    style={{
                      borderRadius: '10px',
                      fontSize: '0.84rem',
                      color: activeTab === tab ? '#fff' : 'var(--text)',
                      background: activeTab === tab ? '#2563eb' : 'transparent',
                    }}
                  >
                    {label}
                  </button>
                ))}
              </nav>
            </div>

            {activeTab === 'active' && renderOrderList(activeOrders, false)}
            {activeTab === 'history' && renderOrderList(historyOrders, true)}

            {activeTab === 'notifications' && (
              <section>
                <div
                  className="d-flex justify-content-between align-items-center mb-3 p-3 px-4 flex-wrap gap-2 shadow-sm"
                  style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '14px' }}
                >
                  <div>
                    <h2 className="h6 fw-bold mb-0 d-flex align-items-center gap-2" style={{ color: 'var(--text)' }}>
                      <i className="fas fa-bell text-primary" aria-hidden="true"></i>
                      <span>Notifications</span>
                    </h2>
                    <small className="text-muted">
                      {notifications.length} notification(s) · {unreadNotifCount} unread
                    </small>
                  </div>
                  <div className="d-flex align-items-center gap-2 flex-wrap">
                    {unreadNotifCount > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleMarkAllNotificationsRead()}
                        disabled={markingAllRead}
                        className="btn btn-sm btn-outline-primary px-3 py-2 rounded-pill fw-semibold d-inline-flex align-items-center gap-1"
                      >
                        <i className="fas fa-check-double" aria-hidden="true"></i>
                        <span>{markingAllRead ? 'Updating...' : 'Mark All Read'}</span>
                      </button>
                    )}
                    {notifications.length > 0 && (
                      <button
                        type="button"
                        onClick={() => void handleClearAllNotifications()}
                        disabled={clearingNotifications}
                        className="btn btn-sm btn-outline-danger px-3 py-2 rounded-pill fw-semibold d-inline-flex align-items-center gap-1"
                      >
                        <i className="fas fa-trash-alt" aria-hidden="true"></i>
                        <span>{clearingNotifications ? 'Clearing...' : 'Clear All'}</span>
                      </button>
                    )}
                  </div>
                </div>

                {notificationsError && <div className="alert alert-danger rounded-3" role="alert">{notificationsError}</div>}
                {loadingNotifications ? (
                  <div className="text-center py-5"><span className="spinner-border text-primary" role="status" /></div>
                ) : notifications.length === 0 && !notificationsError ? (
                  <div
                    className="text-center py-5 px-4 shadow-sm"
                    style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '16px' }}
                  >
                    <div
                      className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-circle"
                      style={{ width: 64, height: 64, background: 'var(--bg2)', color: 'var(--text3)' }}
                    >
                      <i className="fas fa-bell-slash fa-lg" aria-hidden="true"></i>
                    </div>
                    <h2 className="h5 fw-bold mb-1" style={{ color: 'var(--text)' }}>No notifications</h2>
                    <p className="text-muted small mb-0">New product and store updates will appear here.</p>
                  </div>
                ) : (
                  <div
                    className="shadow-sm overflow-hidden"
                    style={{ background: 'var(--card)', border: '1px solid var(--border)', borderRadius: '16px' }}
                  >
                    {notifications.map((notification, idx) => {
                      const safeLink = getSafeNotificationLink(notification.link);
                      return (
                        <article
                          key={notification.id}
                          className={`p-3 px-4 d-flex flex-wrap justify-content-between align-items-center gap-3${idx < notifications.length - 1 ? ' border-bottom' : ''}`}
                          style={{
                            borderColor: 'var(--border)',
                            background: notification.is_read ? 'transparent' : 'rgba(37, 99, 235, 0.05)',
                          }}
                        >
                          <div className="d-flex align-items-start gap-3">
                            <div
                              className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                              style={{
                                width: 38,
                                height: 38,
                                background: notification.is_read ? 'var(--bg2)' : 'rgba(37, 99, 235, 0.12)',
                                color: notification.is_read ? 'var(--text3)' : '#2563eb',
                              }}
                            >
                              <i className="fas fa-bell" aria-hidden="true"></i>
                            </div>
                            <div>
                              <p className="mb-1 fw-semibold" style={{ fontSize: '0.88rem', color: 'var(--text)' }}>{notification.message}</p>
                              <small className="text-muted" style={{ fontSize: '0.75rem' }}>{new Date(notification.created_at).toLocaleString()}</small>
                              {!notification.is_read && <span className="badge bg-primary ms-2 rounded-pill" style={{ fontSize: '0.62rem' }}>New</span>}
                            </div>
                          </div>
                          <div className="d-flex gap-2">
                            <a href={safeLink} className="btn btn-sm btn-outline-primary rounded-pill px-3 fw-semibold" target={safeLink.startsWith(window.location.origin) ? undefined : '_blank'} rel="noopener noreferrer">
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
              <div className="row g-4">
                <div className="col-lg-7">
                  <section className="p-4 shadow-sm h-100" style={{ background: 'var(--card)', borderRadius: '16px', border: '1px solid var(--border)' }}>
                    <div className="d-flex align-items-center gap-3 mb-4 pb-3 border-bottom" style={{ borderColor: 'var(--border)' }}>
                      <div className="rounded-circle d-flex align-items-center justify-content-center overflow-hidden flex-shrink-0" style={{ width: 64, height: 64, background: 'var(--bg2)', border: '1px solid var(--border)' }}>
                        {user.profile_picture ? <img src={user.profile_picture.startsWith('/') ? user.profile_picture : `/uploads/${user.profile_picture}`} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <i className="fas fa-user fa-lg text-muted" aria-hidden="true"></i>}
                      </div>
                      <div>
                        <h2 className="h6 fw-bold mb-1" style={{ color: 'var(--text)' }}>{t('profile_settings')}</h2>
                        <p className="small text-muted mb-0">Update your name and contact phone number.</p>
                      </div>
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
                    <button type="button" onClick={() => void handleSaveProfile()} disabled={profileSaving || !firstName.trim() || !lastName.trim()} className="btn btn-primary mt-4 px-4 fw-bold rounded-pill">
                      {profileSaving ? 'Saving...' : t('save_changes')}
                    </button>
                  </section>
                </div>

                <div className="col-lg-5 d-flex flex-column gap-4">
                  <section className="p-4 shadow-sm" aria-labelledby="profile-picture-heading" style={{ background: 'var(--card)', borderRadius: '16px', border: '1px solid var(--border)' }}>
                    <h2 id="profile-picture-heading" className="h6 fw-bold mb-1" style={{ color: 'var(--text)' }}>
                      <i className="fas fa-camera text-primary me-2" aria-hidden="true"></i>Profile picture
                    </h2>
                    <p className="small text-muted mb-3">JPEG, PNG, GIF, or WebP (max 5 MB).</p>
                    <input
                      key={user.profile_picture || 'profile-picture-file'}
                      id="profile-picture-file"
                      type="file"
                      className="form-control form-control-sm"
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
                      <p className={`small mt-2 mb-0 ${profilePictureSaved ? 'text-success' : 'text-danger'}`} role={profilePictureSaved ? 'status' : 'alert'}>
                        {profilePictureMessage}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleUploadProfilePicture()}
                      disabled={!profilePictureFile || profilePictureSaving}
                      className="btn btn-sm btn-primary mt-3 px-4 fw-bold rounded-pill"
                    >
                      {profilePictureSaving ? 'Uploading...' : 'Upload picture'}
                    </button>
                  </section>

                  <section className="p-4 shadow-sm" aria-labelledby="password-heading" style={{ background: 'var(--card)', borderRadius: '16px', border: '1px solid var(--border)' }}>
                    <h2 id="password-heading" className="h6 fw-bold mb-1" style={{ color: 'var(--text)' }}>
                      <i className="fas fa-lock text-primary me-2" aria-hidden="true"></i>Change password
                    </h2>
                    <p className="small text-muted mb-3">Min 8 chars with uppercase, number, and symbol.</p>
                    <input
                      id="account-new-password"
                      type="password"
                      className="form-control form-control-sm"
                      placeholder="Enter new password"
                      value={newPassword}
                      onChange={event => setNewPassword(event.target.value)}
                      autoComplete="new-password"
                    />
                    {passwordMessage && (
                      <p className={`small mt-2 mb-0 ${passwordSaved ? 'text-success' : 'text-danger'}`} role={passwordSaved ? 'status' : 'alert'}>
                        {passwordMessage}
                      </p>
                    )}
                    <button
                      type="button"
                      onClick={() => void handleChangePassword()}
                      disabled={passwordSaving || !newPassword}
                      className="btn btn-sm btn-primary mt-3 px-4 fw-bold rounded-pill"
                    >
                      {passwordSaving ? 'Updating...' : 'Change password'}
                    </button>
                  </section>
                </div>

                <div className="col-12">
                  <section className="p-4 shadow-sm" aria-labelledby="delete-account-heading" style={{ borderRadius: '16px', background: 'var(--card)', border: '1px solid var(--border)', borderLeft: '4px solid #ef4444' }}>
                    <div className="d-flex flex-wrap justify-content-between align-items-end gap-3">
                      <div style={{ maxWidth: '520px' }}>
                        <h2 id="delete-account-heading" className="h6 fw-bold text-danger mb-1">
                          <i className="fas fa-exclamation-triangle me-2" aria-hidden="true"></i>Delete account
                        </h2>
                        <p className="small text-muted mb-0">
                          Permanently delete your account and personal profile. Past orders remain preserved for store fulfillment and accounting.
                        </p>
                      </div>
                      <div className="d-flex flex-wrap align-items-end gap-2">
                        <div>
                          <label htmlFor="delete-account-password" className="form-label small fw-bold text-muted mb-1">Current password</label>
                          <input
                            id="delete-account-password"
                            type="password"
                            className="form-control form-control-sm"
                            placeholder="Confirm password"
                            value={confirmDeletePassword}
                            onChange={event => setConfirmDeletePassword(event.target.value)}
                            autoComplete="current-password"
                            style={{ minWidth: '210px' }}
                          />
                        </div>
                        <button
                          type="button"
                          onClick={() => void handleDeleteAccount()}
                          disabled={deletingAccount || !confirmDeletePassword}
                          className="btn btn-sm btn-outline-danger px-4 fw-bold rounded-pill"
                          style={{ height: '34px' }}
                        >
                          {deletingAccount ? 'Deleting...' : 'Delete my account'}
                        </button>
                      </div>
                    </div>
                    {accountDeleteMessage && (
                      <p className={`small mt-2 mb-0 ${accountDeleteSuccess ? 'text-success' : 'text-danger'}`} role={accountDeleteSuccess ? 'status' : 'alert'}>
                        {accountDeleteMessage}
                      </p>
                    )}
                  </section>
                </div>
              </div>
            )}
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
