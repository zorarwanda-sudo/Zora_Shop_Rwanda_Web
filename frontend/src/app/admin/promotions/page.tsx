'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Swal from 'sweetalert2';
import type { Coupon, Product } from '@/types';
import { ActionMenu } from '@/components/admin/ActionMenu';
import { AdminPagination, usePagination } from '@/components/admin/AdminPagination';

interface CustomerRow {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  order_count?: number;
}

interface PromotionRow {
  id: number;
  title: string;
  message: string;
  badge_text: string;
  coupon_id: number | null;
  coupon_code: string;
  live_coupon_code?: string | null;
  discount_type?: 'percentage' | 'fixed' | string | null;
  discount_value?: number | null;
  min_spend?: number | null;
  expiry_date?: string | null;
  coupon_is_active?: boolean | null;
  coupon_product_id?: number | null;
  coupon_product_name?: string | null;
  product_ids?: number[];
  image_product_ids?: number[];
  apply_all_products?: boolean;
  restrict_to_recipients?: boolean;
  target_mode: 'selected' | 'all';
  recipient_user_ids?: number[];
  recipient_count: number;
  sent_count: number;
  status: 'draft' | 'sent' | string;
  created_by_name?: string | null;
  created_at: string;
  sent_at?: string | null;
}

interface RecipientLogRow {
  id: number;
  user_id: number | null;
  email: string;
  full_name: string;
  email_sent: boolean;
  sent_at: string;
}

const imgUrl = (img?: string | null) => {
  if (!img) return '/uploads/default_product.jpg';
  const v = img.trim();
  if (!v) return '/uploads/default_product.jpg';
  if (v.startsWith('http') || v.startsWith('/')) return v;
  return `/uploads/${v.replace(/^\/?uploads\//i, '')}`;
};

const formatDateTime = (d?: string | null) => {
  if (!d) return '—';
  const dt = new Date(d);
  if (Number.isNaN(dt.getTime())) return String(d);
  return dt.toLocaleString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
};

const isCouponExpired = (d?: string | null) => {
  if (!d) return false;
  const dt = new Date(d);
  return !Number.isNaN(dt.getTime()) && dt.getTime() <= Date.now();
};

export default function AdminPromotionsPage() {
  const [promotions, setPromotions] = useState<PromotionRow[]>([]);
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedPromoIds, setSelectedPromoIds] = useState<number[]>([]);
  const [deletingBulkPromos, setDeletingBulkPromos] = useState(false);

  // Create modal state
  const [modalOpen, setModalOpen] = useState(false);
  const [title, setTitle] = useState('');
  const [badgeText, setBadgeText] = useState('EXCLUSIVE PROMOTION');
  const [message, setMessage] = useState('');
  const [selectedCouponId, setSelectedCouponId] = useState<string>('');
  const [targetMode, setTargetMode] = useState<'selected' | 'all'>('selected');
  const [selectedCustomerIds, setSelectedCustomerIds] = useState<number[]>([]);
  const [customerSearch, setCustomerSearch] = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState<number[]>([]);
  const [imageProductIds, setImageProductIds] = useState<number[]>([]);
  const [applyAllProducts, setApplyAllProducts] = useState(true);
  const [productSearch, setProductSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Recipients modal state
  const [viewingPromo, setViewingPromo] = useState<PromotionRow | null>(null);
  const [recipientLogs, setRecipientLogs] = useState<RecipientLogRow[]>([]);
  const [loadingRecipients, setLoadingRecipients] = useState(false);

  const loadAll = async () => {
    setLoading(true);
    try {
      const [prRes, cRes, uRes, pRes] = await Promise.all([
        fetch('/api/promotions', { credentials: 'include' }),
        fetch('/api/coupons', { credentials: 'include' }),
        fetch('/api/admin/customers', { credentials: 'include' }),
        fetch('/api/products?limit=250&status=active', { credentials: 'include' }),
      ]);
      const [prData, cData, uData, pData] = await Promise.all([
        prRes.json(),
        cRes.json(),
        uRes.json(),
        pRes.json(),
      ]);
      if (Array.isArray(prData.promotions)) setPromotions(prData.promotions);
      if (Array.isArray(cData.coupons)) setCoupons(cData.coupons);
      if (Array.isArray(uData.customers)) setCustomers(uData.customers);
      if (Array.isArray(pData.products)) setProducts(pData.products);
    } catch (err) {
      console.error('Failed loading promotions data:', err);
      Swal.fire('Error', 'Unable to load promotions data.', 'error');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAll();
  }, []);

  const selectedCoupon = useMemo(
    () => coupons.find(c => String(c.id) === String(selectedCouponId)) || null,
    [coupons, selectedCouponId]
  );

  const productMap = useMemo(() => {
    const map = new Map<number, Product>();
    products.forEach(p => map.set(p.id, p));
    return map;
  }, [products]);

  const activeCouponsCount = useMemo(
    () => coupons.filter(c => c.is_active && !isCouponExpired(c.expiry_date)).length,
    [coupons]
  );
  const sentPromosCount = useMemo(
    () => promotions.filter(p => p.status === 'sent').length,
    [promotions]
  );
  const totalEmailsDelivered = useMemo(
    () => promotions.reduce((sum, p) => sum + Number(p.sent_count || 0), 0),
    [promotions]
  );

  const filteredCustomers = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    if (!q) return customers;
    return customers.filter(c =>
      `${c.first_name} ${c.last_name}`.toLowerCase().includes(q)
      || (c.email || '').toLowerCase().includes(q)
      || (c.phone || '').toLowerCase().includes(q)
    );
  }, [customers, customerSearch]);

  const filteredProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products.slice(0, 12);
    return products
      .filter(p =>
        p.name.toLowerCase().includes(q)
        || (p.cat_name || p.category_name || '').toLowerCase().includes(q)
      )
      .slice(0, 12);
  }, [products, productSearch]);

  const openCreateModal = () => {
    const firstActive = coupons.find(c => c.is_active && !isCouponExpired(c.expiry_date)) || coupons[0];
    setTitle('');
    setBadgeText('EXCLUSIVE PROMOTION');
    setMessage('');
    setSelectedCouponId(firstActive ? String(firstActive.id) : '');
    setTargetMode('selected');
    setSelectedCustomerIds([]);
    setCustomerSearch('');
    if (firstActive?.product_id) {
      setApplyAllProducts(false);
      setSelectedProductIds([Number(firstActive.product_id)]);
      setImageProductIds([Number(firstActive.product_id)]);
    } else {
      setApplyAllProducts(true);
      setSelectedProductIds([]);
      setImageProductIds([]);
    }
    setProductSearch('');
    setModalOpen(true);
  };

  const handleCouponChange = (val: string) => {
    setSelectedCouponId(val);
    const chosen = coupons.find(c => String(c.id) === val);
    if (chosen?.product_id) {
      const pid = Number(chosen.product_id);
      setApplyAllProducts(false);
      setSelectedProductIds(prev => (prev.includes(pid) ? prev : [pid, ...prev]));
      setImageProductIds(prev => {
        if (prev.includes(pid)) return prev;
        return prev.length < 2 ? [...prev, pid] : prev;
      });
    }
  };

  const toggleCustomer = (id: number) => {
    setSelectedCustomerIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const selectAllFilteredCustomers = () => {
    const ids = filteredCustomers.map(c => c.id);
    setSelectedCustomerIds(prev => Array.from(new Set([...prev, ...ids])));
  };

  const toggleProduct = (id: number) => {
    setSelectedProductIds(prev => {
      if (prev.includes(id)) {
        setImageProductIds(imgs => imgs.filter(x => x !== id));
        return prev.filter(x => x !== id);
      }
      setImageProductIds(imgs => (imgs.length < 2 && !imgs.includes(id) ? [...imgs, id] : imgs));
      return [...prev, id];
    });
  };

  const toggleImageProduct = (id: number) => {
    setImageProductIds(prev => {
      if (prev.includes(id)) return prev.filter(x => x !== id);
      if (prev.length >= 2) {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'info',
          title: 'Max 2 product images (< 3) allowed per email',
          text: 'Other selected products are sent by name only.',
          timer: 2600,
          showConfirmButton: false,
        });
        return prev;
      }
      return [...prev, id];
    });
  };

  const handleSavePromotion = async (sendNow: boolean) => {
    if (!title.trim()) {
      Swal.fire('Missing Title', 'Please enter a title for this promotion.', 'warning');
      return;
    }
    if (!message.trim()) {
      Swal.fire('Missing Message', 'Please write the promotion message customers will receive.', 'warning');
      return;
    }
    if (!selectedCoupon) {
      Swal.fire('Connect a Coupon', 'Every promotion must be connected to a coupon code.', 'warning');
      return;
    }
    if (targetMode === 'selected' && selectedCustomerIds.length === 0) {
      Swal.fire('Select Customers', 'Please pick at least one customer to receive this promotion.', 'warning');
      return;
    }

    if (sendNow) {
      const targetLabel = targetMode === 'all'
        ? `ALL ${customers.length} registered customer(s)`
        : `${selectedCustomerIds.length} selected customer(s)`;
      const confirm = await Swal.fire({
        title: 'Send Promotion Now?',
        html: `Send <strong>${title.trim()}</strong> with coupon <strong>${selectedCoupon.code}</strong> to <strong>${targetLabel}</strong>?<br><small class="text-muted">Customers will receive both an email and an in-app bell notification.</small>`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#02387e',
        confirmButtonText: 'Yes, Send Now',
        cancelButtonText: 'Cancel',
        reverseButtons: true,
      });
      if (!confirm.isConfirmed) return;
    }

    setSubmitting(true);
    try {
      const res = await fetch('/api/promotions', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({
          title: title.trim(),
          badge_text: badgeText.trim() || 'EXCLUSIVE PROMOTION',
          message: message.trim(),
          coupon_id: selectedCoupon.id,
          apply_all_products: applyAllProducts,
          product_ids: applyAllProducts ? [] : selectedProductIds,
          image_product_ids: applyAllProducts ? [] : imageProductIds,
          target_mode: targetMode,
          recipient_user_ids: targetMode === 'selected' ? selectedCustomerIds : [],
          send_now: sendNow,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') {
        throw new Error(data.message || 'Failed to save promotion.');
      }
      setModalOpen(false);
      await loadAll();
      Swal.fire(
        sendNow ? 'Promotion Sent!' : 'Draft Saved',
        data.message || (sendNow ? 'Promotion dispatched to selected customers.' : 'Promotion saved as draft.'),
        'success'
      );
    } catch (err: any) {
      Swal.fire('Error', err?.message || 'Unable to process promotion.', 'error');
    } finally {
      setSubmitting(false);
    }
  };

  const handleSendExisting = async (promo: PromotionRow) => {
    const confirm = await Swal.fire({
      title: promo.status === 'sent' ? 'Resend Promotion?' : 'Send Draft Promotion?',
      html: `Send <strong>${promo.title}</strong> (coupon <strong>${promo.live_coupon_code || promo.coupon_code}</strong>) to ${promo.target_mode === 'all' ? 'all registered customers' : `${promo.recipient_count || promo.recipient_user_ids?.length || 0} selected customer(s)`}?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#02387e',
      confirmButtonText: promo.status === 'sent' ? 'Resend Now' : 'Send Now',
    });
    if (!confirm.isConfirmed) return;

    try {
      const res = await fetch(`/api/promotions/${promo.id}/send`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') {
        throw new Error(data.message || 'Unable to send promotion.');
      }
      await loadAll();
      Swal.fire('Sent!', data.message || 'Promotion dispatched.', 'success');
    } catch (err: any) {
      Swal.fire('Error', err?.message || 'Unable to send promotion.', 'error');
    }
  };

  const handleViewRecipients = async (promo: PromotionRow) => {
    setViewingPromo(promo);
    setRecipientLogs([]);
    setLoadingRecipients(true);
    try {
      const res = await fetch(`/api/promotions/${promo.id}`, { credentials: 'include' });
      const data = await res.json();
      if (Array.isArray(data.recipients)) setRecipientLogs(data.recipients);
    } catch {
      Swal.fire('Error', 'Unable to load recipient history.', 'error');
    } finally {
      setLoadingRecipients(false);
    }
  };

  const handleDelete = async (promo: PromotionRow) => {
    const confirm = await Swal.fire({
      title: 'Delete Promotion?',
      text: `Remove "${promo.title}" from your promotion history?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Delete',
    });
    if (!confirm.isConfirmed) return;

    try {
      const res = await fetch(`/api/promotions/${promo.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to delete promotion.');
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Promotion deleted', timer: 1400, showConfirmButton: false });
      loadAll();
    } catch (err: any) {
      Swal.fire('Error', err?.message || 'Unable to delete promotion.', 'error');
    }
  };

  const promoPager = usePagination(promotions, 12);
  const visiblePromoIds = promoPager.paginatedItems.map(p => p.id);
  const allVisiblePromosSelected = visiblePromoIds.length > 0 && visiblePromoIds.every(id => selectedPromoIds.includes(id));

  const toggleAllVisiblePromos = (checked: boolean) => {
    setSelectedPromoIds(prev => checked
      ? Array.from(new Set([...prev, ...visiblePromoIds]))
      : prev.filter(id => !visiblePromoIds.includes(id))
    );
  };

  const toggleOnePromo = (id: number) => {
    setSelectedPromoIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const handleBulkDeletePromos = async () => {
    if (!selectedPromoIds.length) return;
    const confirm = await Swal.fire({
      title: `Delete ${selectedPromoIds.length} selected promotion${selectedPromoIds.length === 1 ? '' : 's'}?`,
      text: 'The selected promotions will be removed from your history.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Delete Selected',
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    setDeletingBulkPromos(true);
    try {
      const results = await Promise.all(
        selectedPromoIds.map(id =>
          fetch(`/api/promotions/${id}`, { method: 'DELETE', credentials: 'include' })
            .then(r => r.json())
            .catch(() => null)
        )
      );
      const okCount = results.filter(r => r?.status === 'success').length;
      setSelectedPromoIds([]);
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: `Deleted ${okCount} promotion(s)`,
        timer: 1600,
        showConfirmButton: false,
      });
      await loadAll();
    } catch {
      Swal.fire('Error', 'Unable to delete selected promotions.', 'error');
    } finally {
      setDeletingBulkPromos(false);
    }
  };

  return (
    <div>
      {/* KPI Overview */}
      <div className="row g-3 mb-3">
        <div className="col-6 col-lg-3">
          <div className="admin-card p-3 h-100">
            <div className="text-muted small text-uppercase fw-bold" style={{ fontSize: '0.7rem' }}>Total Promotions</div>
            <div className="h4 fw-bold mb-0 mt-1" style={{ color: 'var(--text)' }}>{promotions.length}</div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="admin-card p-3 h-100">
            <div className="text-muted small text-uppercase fw-bold" style={{ fontSize: '0.7rem' }}>Sent Campaigns</div>
            <div className="h4 fw-bold mb-0 mt-1 text-success">{sentPromosCount}</div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="admin-card p-3 h-100">
            <div className="text-muted small text-uppercase fw-bold" style={{ fontSize: '0.7rem' }}>Emails Delivered</div>
            <div className="h4 fw-bold mb-0 mt-1 text-primary">{totalEmailsDelivered}</div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="admin-card p-3 h-100">
            <div className="text-muted small text-uppercase fw-bold" style={{ fontSize: '0.7rem' }}>Active Coupons</div>
            <div className="h4 fw-bold mb-0 mt-1 text-warning">{activeCouponsCount}</div>
          </div>
        </div>
      </div>

      {/* Action Bar */}
      <div className="d-flex justify-content-end align-items-center gap-2 mb-2 flex-wrap">
        <Link href="/admin/discounts" className="btn btn-sm btn-outline-secondary">
          <i className="fas fa-ticket-alt me-1"></i> Manage Coupons
        </Link>
        <button type="button" className="btn btn-sm btn-primary" onClick={openCreateModal}>
          <i className="fas fa-paper-plane me-1"></i> New Promotion
        </button>
      </div>

      {/* Bulk Action Bar */}
      {selectedPromoIds.length > 0 && (
        <div className="bulk-action-bar d-flex align-items-center justify-content-between p-2 px-3 mb-3 rounded-3 shadow-sm">
          <div className="d-flex align-items-center gap-2">
            <i className="fas fa-check-square text-primary"></i>
            <span className="fw-bold small">{selectedPromoIds.length} promotion(s) selected</span>
          </div>
          <div className="d-flex align-items-center gap-2">
            <button type="button" className="btn btn-sm btn-outline-secondary rounded-pill px-3" onClick={() => setSelectedPromoIds([])}>
              Clear
            </button>
            <button
              type="button"
              className="btn btn-sm btn-danger rounded-pill px-3"
              disabled={deletingBulkPromos}
              onClick={() => void handleBulkDeletePromos()}
            >
              <i className="fas fa-trash-alt me-1"></i> {deletingBulkPromos ? 'Deleting...' : 'Delete Selected'}
            </button>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="admin-card admin-table-card p-3 p-md-4">
        <div className="table-responsive">
          <table className="table admin-table align-middle mb-0">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={allVisiblePromosSelected}
                    onChange={(e) => toggleAllVisiblePromos(e.target.checked)}
                    title="Select All"
                    aria-label="Select all promotions"
                  />
                </th>
                <th style={{ width: '48px' }}>No</th>
                <th>Promotion</th>
                <th>Connected Coupon</th>
                <th>Audience</th>
                <th>Delivery</th>
                <th>Status</th>
                <th>Date</th>
                <th style={{ width: '70px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="text-center py-4 text-muted">
                    <div className="spinner-border spinner-border-sm text-primary me-2"></div> Loading promotions...
                  </td>
                </tr>
              ) : promotions.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-5 text-muted">
                    <i className="fas fa-bullhorn fa-2x mb-2 d-block opacity-50"></i>
                    No promotions created yet. Click <strong>New Promotion</strong> to send a coupon offer to selected customers.
                  </td>
                </tr>
              ) : (
                promoPager.paginatedItems.map((promo, i) => {
                  const code = promo.live_coupon_code || promo.coupon_code;
                  const discountText = promo.discount_value
                    ? promo.discount_type === 'percentage'
                      ? `${promo.discount_value}% OFF`
                      : `${Number(promo.discount_value).toLocaleString()} RWF OFF`
                    : '';
                  const expired = isCouponExpired(promo.expiry_date);
                  const rowNo = promoPager.startIndex + i + 1;
                  return (
                    <tr key={promo.id}>
                      <td>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={selectedPromoIds.includes(promo.id)}
                          onChange={() => toggleOnePromo(promo.id)}
                          aria-label={`Select promotion ${promo.title}`}
                        />
                      </td>
                      <td className="text-muted small">{rowNo}</td>
                      <td>
                        <div className="fw-bold" style={{ color: 'var(--text)', fontSize: '0.84rem' }}>{promo.title}</div>
                        <div className="text-muted text-truncate" style={{ maxWidth: '240px', fontSize: '0.73rem' }}>
                          {promo.message}
                        </div>
                        {promo.apply_all_products ? (
                          <span className="badge bg-success bg-opacity-10 text-success mt-1" style={{ fontSize: '0.66rem' }}>
                            <i className="fas fa-globe me-1"></i>All products (no images)
                          </span>
                        ) : Array.isArray(promo.product_ids) && promo.product_ids.length > 0 ? (
                          <span className="badge bg-info bg-opacity-10 text-info mt-1" style={{ fontSize: '0.66rem' }}>
                            <i className="fas fa-box me-1"></i>
                            {promo.product_ids.length} product{promo.product_ids.length > 1 ? 's' : ''}
                            {Array.isArray(promo.image_product_ids) && promo.image_product_ids.length > 0
                              ? ` · ${Math.min(2, promo.image_product_ids.length)} img`
                              : ' · name only'}
                          </span>
                        ) : null}
                      </td>
                      <td>
                        <div className="d-flex flex-column align-items-start gap-1">
                          <span className="badge bg-primary bg-opacity-10 text-primary border border-primary border-opacity-25 px-2 py-1" style={{ fontSize: '0.74rem', letterSpacing: '0.4px' }}>
                            <i className="fas fa-ticket-alt me-1"></i>{code}
                          </span>
                          {discountText && (
                            <span className="small fw-semibold text-success" style={{ fontSize: '0.72rem' }}>
                              {discountText}
                              {expired && <span className="text-danger ms-1">(Expired)</span>}
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        {promo.target_mode === 'all' ? (
                          <span className="badge bg-dark bg-opacity-10 text-body" style={{ fontSize: '0.72rem' }}>
                            <i className="fas fa-users me-1"></i>All Customers
                          </span>
                        ) : (
                          <span className="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-25" style={{ fontSize: '0.7rem' }} title="Coupon locked strictly to these email(s)">
                            <i className="fas fa-lock me-1"></i>{promo.recipient_count || promo.recipient_user_ids?.length || 0} Email-Locked
                          </span>
                        )}
                      </td>
                      <td className="tabular-nums small" style={{ fontSize: '0.78rem' }}>
                        {promo.status === 'sent' ? (
                          <span className="fw-semibold text-success">
                            {promo.sent_count}/{promo.recipient_count} emailed
                          </span>
                        ) : (
                          <span className="text-muted">Not sent yet</span>
                        )}
                      </td>
                      <td>
                        {promo.status === 'sent' ? (
                          <span className="badge bg-success rounded-pill px-2 py-1" style={{ fontSize: '0.68rem' }}>Sent</span>
                        ) : (
                          <span className="badge bg-warning text-dark rounded-pill px-2 py-1" style={{ fontSize: '0.68rem' }}>Draft</span>
                        )}
                      </td>
                      <td className="text-muted small" style={{ fontSize: '0.74rem', whiteSpace: 'nowrap' }}>
                        {formatDateTime(promo.sent_at || promo.created_at)}
                      </td>
                      <td>
                        <ActionMenu
                          items={[
                            {
                              label: promo.status === 'sent' ? 'Resend Promotion' : 'Send Now',
                              icon: 'fas fa-paper-plane text-primary',
                              onClick: () => handleSendExisting(promo),
                            },
                            {
                              label: 'View Recipients',
                              icon: 'fas fa-users text-info',
                              onClick: () => handleViewRecipients(promo),
                            },
                            {
                              label: 'Delete',
                              icon: 'fas fa-trash-alt',
                              danger: true,
                              dividerBefore: true,
                              onClick: () => handleDelete(promo),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <AdminPagination
          page={promoPager.page}
          pageSize={promoPager.pageSize}
          totalItems={promoPager.totalItems}
          onPageChange={promoPager.setPage}
          onPageSizeChange={promoPager.setPageSize}
        />
      </div>

      {/* Create & Send Promotion Modal */}
      {modalOpen && (
        <div
          className="modal show d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)', zIndex: 1060 }}
          onClick={e => {
            if (e.target === e.currentTarget && !submitting) setModalOpen(false);
          }}
        >
          <div className="modal-dialog modal-lg modal-dialog-scrollable modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg" style={{ background: 'var(--card)', color: 'var(--text)' }}>
              <div className="modal-header border-bottom" style={{ borderColor: 'var(--border)' }}>
                <h5 className="modal-title fw-bold d-flex align-items-center gap-2">
                  <i className="fas fa-bullhorn text-primary"></i>
                  Create &amp; Send Promotion
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  disabled={submitting}
                  onClick={() => setModalOpen(false)}
                  aria-label="Close"
                />
              </div>

              <div className="modal-body p-3 p-md-4">
                {/* 1. Promotion Content */}
                <div className="row g-3 mb-3">
                  <div className="col-md-8">
                    <label className="form-label fw-semibold small">Promotion Title <span className="text-danger">*</span></label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="e.g. Weekend Flash Sale — 20% Off!"
                      value={title}
                      onChange={e => setTitle(e.target.value)}
                    />
                  </div>
                  <div className="col-md-4">
                    <label className="form-label fw-semibold small">Badge Label</label>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      placeholder="EXCLUSIVE PROMOTION"
                      value={badgeText}
                      onChange={e => setBadgeText(e.target.value)}
                    />
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-semibold small">Promotion Message <span className="text-danger">*</span></label>
                    <textarea
                      className="form-control form-control-sm"
                      rows={3}
                      placeholder="Write the message your selected customers will see in their email and notification bell..."
                      value={message}
                      onChange={e => setMessage(e.target.value)}
                    />
                  </div>
                </div>

                {/* 2. Connect to Coupon */}
                <div className="p-3 rounded-3 border mb-3" style={{ background: 'var(--bg3)', borderColor: 'var(--border)' }}>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <label className="form-label fw-bold small mb-0">
                      <i className="fas fa-ticket-alt text-primary me-1"></i>
                      Connect to Coupon <span className="text-danger">*</span>
                    </label>
                    <Link href="/admin/discounts" className="small text-primary text-decoration-none fw-semibold">
                      + Create New Coupon
                    </Link>
                  </div>

                  {coupons.length === 0 ? (
                    <div className="alert alert-warning small mb-0 py-2">
                      No coupons found. Create a coupon first on the <Link href="/admin/discounts">Discounts &amp; Coupons</Link> page.
                    </div>
                  ) : (
                    <>
                      <select
                        className="form-select form-select-sm mb-2"
                        value={selectedCouponId}
                        onChange={e => handleCouponChange(e.target.value)}
                      >
                        <option value="">-- Select a coupon --</option>
                        {coupons.map(c => {
                          const disc = c.discount_type === 'percentage'
                            ? `${c.discount_value}% OFF`
                            : `${Number(c.discount_value).toLocaleString()} RWF OFF`;
                          const exp = isCouponExpired(c.expiry_date) ? ' [Expired]' : '';
                          const inactive = !c.is_active ? ' [Inactive]' : '';
                          return (
                            <option key={c.id} value={String(c.id)}>
                              {c.code} — {disc}{c.product_id ? ' (Product-specific)' : ' (All Products)'}{inactive}{exp}
                            </option>
                          );
                        })}
                      </select>

                      {selectedCoupon && (
                        <div className="p-2 px-3 rounded-2 bg-white border border-primary border-opacity-25 d-flex flex-wrap justify-content-between align-items-center gap-2">
                          <div>
                            <span className="badge bg-primary me-2">{selectedCoupon.code}</span>
                            <span className="fw-bold text-success small">
                              {selectedCoupon.discount_type === 'percentage'
                                ? `${selectedCoupon.discount_value}% OFF`
                                : `${Number(selectedCoupon.discount_value).toLocaleString()} RWF OFF`}
                            </span>
                            {Number(selectedCoupon.min_spend || 0) > 0 && (
                              <span className="text-muted small ms-2">
                                Min spend: {Number(selectedCoupon.min_spend).toLocaleString()} RWF
                              </span>
                            )}
                          </div>
                          <div className="small">
                            {!selectedCoupon.is_active && <span className="badge bg-secondary me-1">Inactive</span>}
                            {isCouponExpired(selectedCoupon.expiry_date) && <span className="badge bg-danger me-1">Expired</span>}
                            <span className="text-muted">
                              {selectedCoupon.expiry_date ? `Ends: ${formatDateTime(selectedCoupon.expiry_date)}` : 'No expiry'}
                            </span>
                          </div>
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* 3. Applicable Products & Image Rules */}
                <div className="p-3 rounded-3 border mb-3" style={{ borderColor: 'var(--border)' }}>
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                    <label className="form-label fw-bold small mb-0">
                      <i className="fas fa-box-open text-info me-1"></i>
                      Applicable Products &amp; Images
                    </label>
                    <div className="btn-group btn-group-sm" role="group">
                      <button
                        type="button"
                        className={`btn ${applyAllProducts ? 'btn-success' : 'btn-outline-secondary'}`}
                        onClick={() => setApplyAllProducts(true)}
                      >
                        <i className="fas fa-globe me-1"></i> All Products (No Images)
                      </button>
                      <button
                        type="button"
                        className={`btn ${!applyAllProducts ? 'btn-primary' : 'btn-outline-secondary'}`}
                        onClick={() => setApplyAllProducts(false)}
                      >
                        <i className="fas fa-check-square me-1"></i> Selected ({selectedProductIds.length})
                      </button>
                    </div>
                  </div>

                  {applyAllProducts ? (
                    <div className="alert alert-success small mb-0 py-2">
                      <i className="fas fa-check-circle me-1"></i>
                      <strong>All Store Products:</strong> No product images will be attached. The email will clearly show that this promotion coupon applies to <strong>all products</strong>.
                    </div>
                  ) : (
                    <>
                      <div className="small text-muted mb-2 d-flex flex-wrap justify-content-between align-items-center gap-1">
                        <span>
                          Pick up to <strong>2 products (&lt; 3)</strong> to include images in the email; extra selected products are sent as <strong>product name only</strong>.
                        </span>
                        <span className="badge bg-light text-dark border">
                          {imageProductIds.length}/2 images · {Math.max(0, selectedProductIds.length - imageProductIds.length)} name only
                        </span>
                      </div>

                      <input
                        type="text"
                        className="form-control form-control-sm mb-2"
                        placeholder="Search products to add to this promotion..."
                        value={productSearch}
                        onChange={e => setProductSearch(e.target.value)}
                      />

                      {selectedProductIds.length > 0 && (
                        <div className="d-flex flex-wrap gap-1 mb-2">
                          {selectedProductIds.map(pid => {
                            const p = productMap.get(pid);
                            if (!p) return null;
                            const sendWithImg = imageProductIds.includes(pid);
                            return (
                              <span
                                key={pid}
                                className={`badge d-inline-flex align-items-center gap-1 py-1 px-2 border ${
                                  sendWithImg
                                    ? 'bg-primary bg-opacity-10 text-primary border-primary border-opacity-25'
                                    : 'bg-light text-dark border-secondary border-opacity-25'
                                }`}
                              >
                                {sendWithImg ? (
                                  <img src={imgUrl(p.image)} alt="" style={{ width: '16px', height: '16px', objectFit: 'cover', borderRadius: '3px' }} />
                                ) : (
                                  <i className="fas fa-font text-muted" style={{ fontSize: '0.65rem' }}></i>
                                )}
                                <span className="text-truncate" style={{ maxWidth: '130px' }}>{p.name}</span>
                                <button
                                  type="button"
                                  onClick={() => toggleImageProduct(pid)}
                                  className={`btn btn-sm py-0 px-1 border-0 ${sendWithImg ? 'text-primary' : 'text-muted'}`}
                                  style={{ fontSize: '0.62rem', fontWeight: 700 }}
                                  title={sendWithImg ? 'Click to switch to Name Only' : 'Click to include Image (max 2)'}
                                >
                                  {sendWithImg ? 'IMG' : 'TEXT'}
                                </button>
                                <button
                                  type="button"
                                  className="btn-close ms-1"
                                  style={{ fontSize: '0.5rem' }}
                                  onClick={() => toggleProduct(pid)}
                                  aria-label={`Remove ${p.name}`}
                                />
                              </span>
                            );
                          })}
                        </div>
                      )}

                      <div className="d-flex flex-wrap gap-1" style={{ maxHeight: '115px', overflowY: 'auto' }}>
                        {filteredProducts.map(p => {
                          const active = selectedProductIds.includes(p.id);
                          return (
                            <button
                              key={p.id}
                              type="button"
                              onClick={() => toggleProduct(p.id)}
                              className={`btn btn-sm d-inline-flex align-items-center gap-1 py-1 px-2 ${active ? 'btn-primary' : 'btn-outline-secondary'}`}
                              style={{ fontSize: '0.72rem' }}
                            >
                              <img src={imgUrl(p.image)} alt="" style={{ width: '18px', height: '18px', objectFit: 'cover', borderRadius: '3px' }} />
                              <span className="text-truncate" style={{ maxWidth: '140px' }}>{p.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>

                {/* 4. Select Customers */}
                <div className="p-3 rounded-3 border" style={{ borderColor: 'var(--border)' }}>
                  <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-2">
                    <label className="form-label fw-bold small mb-0">
                      <i className="fas fa-users text-success me-1"></i>
                      Target Customers <span className="text-danger">*</span>
                    </label>
                    <div className="btn-group btn-group-sm" role="group">
                      <button
                        type="button"
                        className={`btn ${targetMode === 'selected' ? 'btn-primary' : 'btn-outline-secondary'}`}
                        onClick={() => setTargetMode('selected')}
                      >
                        Selected ({selectedCustomerIds.length})
                      </button>
                      <button
                        type="button"
                        className={`btn ${targetMode === 'all' ? 'btn-primary' : 'btn-outline-secondary'}`}
                        onClick={() => setTargetMode('all')}
                      >
                        All Customers ({customers.length})
                      </button>
                    </div>
                  </div>

                  {targetMode === 'all' ? (
                    <div className="alert alert-info small mb-0 py-2">
                      <i className="fas fa-info-circle me-1"></i>
                      This promotion will be sent to all <strong>{customers.length}</strong> registered customer accounts.
                    </div>
                  ) : (
                    <>
                      <div className="alert alert-warning small mb-2 py-2">
                        <i className="fas fa-lock me-1"></i>
                        <strong>Email-Locked Coupon:</strong> Only the selected customer email address(es) below will be allowed to redeem <strong>{selectedCoupon?.code || 'this coupon'}</strong> at cart/checkout.
                      </div>
                      <div className="d-flex gap-2 mb-2 flex-wrap">
                        <input
                          type="text"
                          className="form-control form-control-sm flex-grow-1"
                          placeholder="Search customers by name, email, or phone..."
                          value={customerSearch}
                          onChange={e => setCustomerSearch(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-primary"
                          onClick={selectAllFilteredCustomers}
                        >
                          Select Filtered
                        </button>
                        <button
                          type="button"
                          className="btn btn-sm btn-outline-secondary"
                          onClick={() => setSelectedCustomerIds([])}
                        >
                          Clear
                        </button>
                      </div>
                      <div className="border rounded-2" style={{ maxHeight: '200px', overflowY: 'auto', borderColor: 'var(--border)' }}>
                        {filteredCustomers.length === 0 ? (
                          <div className="text-center text-muted small py-3">No matching customers found.</div>
                        ) : (
                          filteredCustomers.map(c => {
                            const checked = selectedCustomerIds.includes(c.id);
                            return (
                              <label
                                key={c.id}
                                className="d-flex align-items-center justify-content-between gap-2 px-3 py-2 border-bottom mb-0"
                                style={{
                                  cursor: 'pointer',
                                  borderColor: 'var(--border)',
                                  background: checked ? 'rgba(37, 99, 235, 0.08)' : 'transparent',
                                }}
                              >
                                <div className="d-flex align-items-center gap-2 min-w-0">
                                  <input
                                    type="checkbox"
                                    className="form-check-input mt-0 flex-shrink-0"
                                    checked={checked}
                                    onChange={() => toggleCustomer(c.id)}
                                  />
                                  <div className="min-w-0">
                                    <div className="fw-semibold small text-truncate" style={{ color: 'var(--text)' }}>
                                      {`${c.first_name || ''} ${c.last_name || ''}`.trim() || 'Customer'}
                                    </div>
                                    <div className="text-muted text-truncate" style={{ fontSize: '0.72rem' }}>
                                      {c.email}{c.phone ? ` · ${c.phone}` : ''}
                                    </div>
                                  </div>
                                </div>
                                {c.order_count !== undefined && (
                                  <span className="badge bg-light text-dark border flex-shrink-0" style={{ fontSize: '0.68rem' }}>
                                    {c.order_count} order{Number(c.order_count) === 1 ? '' : 's'}
                                  </span>
                                )}
                              </label>
                            );
                          })
                        )}
                      </div>
                    </>
                  )}
                </div>
              </div>

              <div className="modal-footer border-top" style={{ borderColor: 'var(--border)' }}>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-secondary"
                  disabled={submitting}
                  onClick={() => setModalOpen(false)}
                >
                  Cancel
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-primary"
                  disabled={submitting || !coupons.length}
                  onClick={() => handleSavePromotion(false)}
                >
                  <i className="fas fa-save me-1"></i> Save Draft
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-primary fw-bold px-3"
                  disabled={submitting || !coupons.length}
                  onClick={() => handleSavePromotion(true)}
                >
                  <i className={`fas ${submitting ? 'fa-spinner fa-spin' : 'fa-paper-plane'} me-1`}></i>
                  {submitting ? 'Sending...' : 'Save & Send Promotion'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Recipients History Modal */}
      {viewingPromo && (
        <div
          className="modal show d-block"
          tabIndex={-1}
          style={{ backgroundColor: 'rgba(15, 23, 42, 0.55)', zIndex: 1060 }}
          onClick={e => {
            if (e.target === e.currentTarget) setViewingPromo(null);
          }}
        >
          <div className="modal-dialog modal-md modal-dialog-scrollable modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg" style={{ background: 'var(--card)', color: 'var(--text)' }}>
              <div className="modal-header border-bottom" style={{ borderColor: 'var(--border)' }}>
                <div>
                  <h6 className="modal-title fw-bold mb-0">{viewingPromo.title}</h6>
                  <small className="text-muted">Coupon: <strong>{viewingPromo.live_coupon_code || viewingPromo.coupon_code}</strong></small>
                </div>
                <button type="button" className="btn-close" onClick={() => setViewingPromo(null)} aria-label="Close" />
              </div>
              <div className="modal-body p-3">
                {loadingRecipients ? (
                  <div className="text-center py-4 text-muted">
                    <div className="spinner-border spinner-border-sm text-primary me-2"></div> Loading recipients...
                  </div>
                ) : recipientLogs.length === 0 ? (
                  <div className="text-center py-4 text-muted small">
                    This promotion has not been sent yet.
                  </div>
                ) : (
                  <ul className="list-group list-group-flush">
                    {recipientLogs.map(rec => (
                      <li key={rec.id} className="list-group-item bg-transparent d-flex justify-content-between align-items-center px-1 py-2" style={{ borderColor: 'var(--border)' }}>
                        <div className="min-w-0">
                          <div className="fw-semibold small text-truncate" style={{ color: 'var(--text)' }}>{rec.full_name}</div>
                          <div className="text-muted text-truncate" style={{ fontSize: '0.72rem' }}>{rec.email}</div>
                        </div>
                        <span className={`badge rounded-pill ${rec.email_sent ? 'bg-success' : 'bg-warning text-dark'}`} style={{ fontSize: '0.68rem' }}>
                          {rec.email_sent ? 'Delivered' : 'Skipped / Failed'}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
              <div className="modal-footer border-top" style={{ borderColor: 'var(--border)' }}>
                <button type="button" className="btn btn-sm btn-secondary" onClick={() => setViewingPromo(null)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
