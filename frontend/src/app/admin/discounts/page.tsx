'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import type { Coupon, Product } from '@/types';
import Swal from 'sweetalert2';
import ActionMenu from '@/components/admin/ActionMenu';
import { AdminPagination, usePagination } from '@/components/admin/AdminPagination';

const imgUrl = (img?: string | null) => {
  if (!img) return '';
  if (img.startsWith('http') || img.startsWith('/')) return img;
  return `/uploads/${img}`;
};

export default function AdminDiscountsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Modal state (add or edit)
  const [modalMode, setModalMode] = useState<'add' | 'edit' | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [code, setCode] = useState('');
  const [appliesTo, setAppliesTo] = useState<'all' | 'product'>('all');
  const [productId, setProductId] = useState<number | null>(null);
  const [productSearch, setProductSearch] = useState('');
  const [showProductSearch, setShowProductSearch] = useState(true);
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState<string>('10');
  const [minSpend, setMinSpend] = useState<string>('0');
  const [expiryDate, setExpiryDate] = useState('');
  const [saving, setSaving] = useState(false);
  const [broadcastingOffers, setBroadcastingOffers] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [cRes, pRes] = await Promise.all([
        fetch('/api/coupons'),
        fetch('/api/products?limit=300&status=all'),
      ]);
      const cData = await cRes.json();
      const pData = await pRes.json();
      if (cData.coupons) setCoupons(cData.coupons);
      if (pData.products) setProducts(pData.products);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const productMap = useMemo(() => {
    const map = new Map<number, Product>();
    products.forEach((p) => map.set(p.id, p));
    return map;
  }, [products]);

  const codeError = useMemo(() => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) return '';
    const dup = coupons.find(
      (c) => c.code.toUpperCase() === trimmed && (modalMode !== 'edit' || c.id !== editingId)
    );
    return dup
      ? `A coupon with the name "${trimmed}" already exists! Duplicates are not allowed.`
      : '';
  }, [code, coupons, modalMode, editingId]);

  const filteredModalProducts = useMemo(() => {
    const q = productSearch.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        p.name.toLowerCase().includes(q) ||
        (p.cat_name || p.category_name || '').toLowerCase().includes(q) ||
        String(p.price).includes(q)
    );
  }, [products, productSearch]);

  const selectedProduct = productId ? productMap.get(productId) ?? null : null;

  const openAddModal = () => {
    setModalMode('add');
    setEditingId(null);
    setCode('');
    setAppliesTo('all');
    setProductId(null);
    setProductSearch('');
    setShowProductSearch(true);
    setDiscountType('percentage');
    setDiscountValue('10');
    setMinSpend('0');
    setExpiryDate('');
  };

  const openEditModal = (c: Coupon) => {
    setModalMode('edit');
    setEditingId(c.id);
    setCode(c.code);
    setAppliesTo(c.product_id ? 'product' : 'all');
    setProductId(c.product_id ?? null);
    setProductSearch('');
    setShowProductSearch(!c.product_id);
    setDiscountType(c.discount_type);
    setDiscountValue(String(c.discount_value));
    setMinSpend(String(c.min_spend || 0));
    setExpiryDate(c.expiry_date ? c.expiry_date.slice(0, 16).replace(' ', 'T') : '');
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || codeError) return;
    if (appliesTo === 'product' && !productId) {
      Swal.fire('Select Product', 'Please search and select a product for this coupon.', 'warning');
      return;
    }

    setSaving(true);
    try {
      const payload: Record<string, unknown> = {
        code: code.toUpperCase().replace(/[^A-Z0-9_-]/g, ''),
        discount_type: discountType,
        discount_value: Number(discountValue),
        min_spend: Number(minSpend) || 0,
        product_id: appliesTo === 'product' ? productId : null,
        expiry_date: expiryDate || null,
        is_active: true,
      };
      if (modalMode === 'edit' && editingId) payload.id = editingId;

      const res = await fetch('/api/coupons', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === 'success') {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: modalMode === 'edit' ? 'Coupon updated' : 'Coupon created',
          timer: 1500,
          showConfirmButton: false,
        });
        setModalMode(null);
        loadData();
      } else {
        Swal.fire('Error', data.message || 'Failed to save coupon', 'error');
      }
    } catch {
      Swal.fire('Error', 'An error occurred', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (coupon: Coupon) => {
    const confirm = await Swal.fire({
      title: 'Toggle status for this coupon?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: coupon.is_active ? 'Disable' : 'Enable',
    });
    if (!confirm.isConfirmed) return;
    try {
      const res = await fetch('/api/coupons', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: coupon.id,
          code: coupon.code,
          discount_type: coupon.discount_type,
          discount_value: coupon.discount_value,
          min_spend: coupon.min_spend || 0,
          product_id: coupon.product_id ?? null,
          expiry_date: coupon.expiry_date || null,
          is_active: !coupon.is_active,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === 'success') {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: `${coupon.code} ${!coupon.is_active ? 'enabled' : 'disabled'}`,
          timer: 1300,
          showConfirmButton: false,
        });
        loadData();
      } else {
        Swal.fire('Error', data.message || 'Failed to toggle coupon', 'error');
      }
    } catch {
      Swal.fire('Error', 'Failed to toggle coupon', 'error');
    }
  };

  const handleDelete = async (coupon: Coupon) => {
    const res = await Swal.fire({
      title: 'Move this coupon to Trash?',
      text: `Coupon "${coupon.code}" will be deleted.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Yes, Delete',
    });
    if (!res.isConfirmed) return;
    try {
      const delRes = await fetch(`/api/coupons?id=${coupon.id}`, { method: 'DELETE', credentials: 'include' });
      const d = await delRes.json();
      if (d.status === 'success') {
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Coupon deleted', timer: 1200, showConfirmButton: false });
        setSelectedIds((prev) => prev.filter((x) => x !== coupon.id));
        loadData();
      }
    } catch {
      Swal.fire('Error', 'Failed to delete coupon', 'error');
    }
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    const confirm = await Swal.fire({
      title: 'Move selected coupons to Trash?',
      text: `${selectedIds.length} coupon(s) will be removed.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Delete Selected',
    });
    if (!confirm.isConfirmed) return;
    await Promise.all(selectedIds.map((id) => fetch(`/api/coupons?id=${id}`, { method: 'DELETE', credentials: 'include' })));
    setSelectedIds([]);
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Selected coupons deleted', timer: 1400, showConfirmButton: false });
    loadData();
  };

  const couponsPager = usePagination(coupons, 12);
  const allChecked = coupons.length > 0 && selectedIds.length === coupons.length;
  const toggleAll = (checked: boolean) => setSelectedIds(checked ? coupons.map((c) => c.id) : []);
  const toggleOne = (id: number) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  const isExpiredDate = (d?: string | null) => {
    if (!d || d === '0000-00-00 00:00:00') return false;
    return new Date(d).getTime() <= Date.now();
  };

  const handleEmailActiveOffers = async () => {
    const activeDealsCount = products.filter((p) => {
      if (p.status && p.status !== 'active') return false;
      const price = Number(p.price || 0);
      const disc = Number(p.discount_price || 0);
      if (!(price > 0 && disc > 0 && disc < price)) return false;
      if (p.discount_expiry && new Date(p.discount_expiry).getTime() <= Date.now()) return false;
      return Number(p.stock || 0) > 0;
    }).length;

    if (activeDealsCount === 0) {
      Swal.fire('No Active Offers', 'There are no active discounted products in stock to email right now.', 'info');
      return;
    }

    const confirm = await Swal.fire({
      title: `Email ${activeDealsCount} Active Offer${activeDealsCount === 1 ? '' : 's'}?`,
      text: activeDealsCount === 1
        ? 'Customers will receive one email with this product’s full details and image.'
        : `All ${activeDealsCount} active offers will be combined into ONE single email with images and sent to registered customers.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#02387e',
      confirmButtonText: 'Send Offers Email',
    });
    if (!confirm.isConfirmed) return;

    setBroadcastingOffers(true);
    try {
      const res = await fetch('/api/products/deals/notify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        credentials: 'include',
        body: JSON.stringify({}),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') {
        throw new Error(data.message || 'Failed to send offers email.');
      }
      Swal.fire('Offers Email Sent', data.message || 'Combined offers email sent successfully.', 'success');
    } catch (err: any) {
      Swal.fire('Error', err?.message || 'Unable to send offers email.', 'error');
    } finally {
      setBroadcastingOffers(false);
    }
  };

  return (
    <div>
      <div className="d-flex justify-content-end align-items-center gap-2 mb-2 flex-wrap">
        <Link href="/admin/promotions" className="btn btn-sm btn-outline-secondary">
          <i className="fas fa-bullhorn me-1"></i> Send Promotion
        </Link>
        <button
          className="btn btn-sm btn-outline-primary"
          onClick={handleEmailActiveOffers}
          disabled={broadcastingOffers || loading}
        >
          <i className={`fas ${broadcastingOffers ? 'fa-spinner fa-spin' : 'fa-envelope-open-text'} me-1`}></i>
          {broadcastingOffers ? 'Sending...' : 'Email Active Offers'}
        </button>
        <button className="btn btn-sm btn-primary" onClick={openAddModal}>
          <i className="fas fa-plus me-1"></i> New Coupon
        </button>
      </div>

      {selectedIds.length > 0 && (
        <div className="bulk-action-bar d-flex align-items-center justify-content-between p-2 px-3 mb-3 rounded-3 shadow-sm">
          <div className="d-flex align-items-center gap-2">
            <i className="fas fa-check-square text-primary"></i>
            <span className="fw-bold count-selected">{selectedIds.length} selected</span>
          </div>
          <button type="button" className="btn btn-sm btn-danger rounded-pill px-3" onClick={handleBulkDelete}>
            <i className="fas fa-trash-alt me-1"></i> Delete Selected
          </button>
        </div>
      )}

      <div className="admin-card admin-table-card p-3 p-md-4">
        <div className="table-responsive">
          <table className="table admin-table align-middle mb-0">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={allChecked}
                    onChange={(e) => toggleAll(e.target.checked)}
                    title="Select All"
                  />
                </th>
                <th style={{ width: '50px' }}>No</th>
                <th>Code</th>
                <th>Discount</th>
                <th>Applies To</th>
                <th>Expiry</th>
                <th>Status</th>
                <th style={{ width: '70px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-4 text-muted">
                    <div className="spinner-border spinner-border-sm text-primary me-2"></div> Loading coupons...
                  </td>
                </tr>
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center text-muted py-4">
                    No coupons created yet.
                  </td>
                </tr>
              ) : (
                couponsPager.paginatedItems.map((row, idx) => {
                  const rowNum = couponsPager.startIndex + idx + 1;
                  const expired = isExpiredDate(row.expiry_date);
                  const prod = row.product_id ? productMap.get(row.product_id) : undefined;
                  return (
                    <tr key={row.id}>
                      <td>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={selectedIds.includes(row.id)}
                          onChange={() => toggleOne(row.id)}
                        />
                      </td>
                      <td className="text-muted fw-bold">{rowNum}</td>
                      <td className="fw-bold">
                        <div className="d-flex flex-column align-items-start gap-1">
                          <span className="badge bg-dark px-3 py-2" style={{ fontSize: '0.82rem', letterSpacing: '0.5px' }}>
                            {row.code}
                          </span>
                          {Array.isArray(row.allowed_emails) && row.allowed_emails.length > 0 && (
                            <span
                              className="badge bg-warning bg-opacity-10 text-warning border border-warning border-opacity-25"
                              style={{ fontSize: '0.66rem' }}
                              title={`Restricted to: ${row.allowed_emails.join(', ')}`}
                            >
                              <i className="fas fa-lock me-1"></i>
                              {row.allowed_emails.length} email{row.allowed_emails.length > 1 ? 's' : ''} only
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="text-success fw-bold">
                        {row.discount_type === 'percentage'
                          ? `${row.discount_value}%`
                          : `${Number(row.discount_value).toLocaleString()} RWF`}
                      </td>
                      <td>
                        {prod ? (
                          <div className="d-flex align-items-center gap-2">
                            {prod.image ? (
                              <img
                                src={imgUrl(prod.image)}
                                alt={prod.name}
                                className="border rounded"
                                style={{ width: '36px', height: '36px', objectFit: 'cover', flexShrink: 0 }}
                                onError={(e: any) => { e.currentTarget.src = '/uploads/Logo.png'; }}
                              />
                            ) : (
                              <div
                                className="d-flex align-items-center justify-content-center border rounded text-muted"
                                style={{ width: '36px', height: '36px', background: 'var(--bg3)', flexShrink: 0 }}
                              >
                                <i className="fas fa-box"></i>
                              </div>
                            )}
                            <div className="text-truncate" style={{ maxWidth: '180px' }}>
                              <div className="fw-semibold text-truncate" style={{ fontSize: '0.84rem' }} title={prod.name}>
                                {prod.name}
                              </div>
                              <small className="text-muted" style={{ fontSize: '0.72rem' }}>
                                {Number(prod.price).toLocaleString()} RWF
                              </small>
                            </div>
                          </div>
                        ) : row.product_id ? (
                          <span className="badge bg-info-subtle text-info border border-info-subtle px-2 py-1">
                            <i className="fas fa-box me-1"></i> Product #{row.product_id}
                          </span>
                        ) : (
                          <span className="badge bg-primary-subtle text-primary border border-primary-subtle px-2 py-1">
                            <i className="fas fa-boxes me-1"></i> All Products
                          </span>
                        )}
                      </td>
                      <td className="text-muted small">
                        {row.expiry_date && row.expiry_date !== '0000-00-00 00:00:00'
                          ? new Date(row.expiry_date).toLocaleString('en-US', {
                              month: 'short',
                              day: '2-digit',
                              year: 'numeric',
                              hour: '2-digit',
                              minute: '2-digit',
                            })
                          : 'Never'}
                      </td>
                      <td>
                        {expired ? (
                          <span className="badge bg-secondary">Expired</span>
                        ) : row.is_active ? (
                          <span className="badge bg-success">Active</span>
                        ) : (
                          <span className="badge bg-danger">Disabled</span>
                        )}
                      </td>
                      <td>
                        <ActionMenu
                          items={[
                            {
                              label: 'Copy Code',
                              icon: 'fas fa-copy',
                              iconClass: 'text-info',
                              onClick: () => {
                                navigator.clipboard?.writeText(row.code);
                                Swal.fire({
                                  toast: true,
                                  position: 'top-end',
                                  icon: 'success',
                                  title: `Copied ${row.code}`,
                                  timer: 1300,
                                  showConfirmButton: false,
                                });
                              },
                            },
                            {
                              label: 'Edit Coupon',
                              icon: 'fas fa-edit',
                              iconClass: 'text-primary',
                              className: 'text-primary',
                              onClick: () => openEditModal(row),
                            },
                            {
                              label: row.is_active ? 'Disable Coupon' : 'Enable Coupon',
                              icon: row.is_active ? 'fas fa-pause-circle' : 'fas fa-play-circle',
                              iconClass: row.is_active ? 'text-warning' : 'text-success',
                              className: row.is_active ? 'text-warning' : 'text-success',
                              disabled: expired,
                              onClick: () => handleToggle(row),
                            },
                            {
                              label: 'Delete Coupon',
                              icon: 'fas fa-trash',
                              iconClass: 'text-danger',
                              className: 'text-danger',
                              dividerBefore: true,
                              onClick: () => handleDelete(row),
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
          page={couponsPager.page}
          pageSize={couponsPager.pageSize}
          totalItems={couponsPager.totalItems}
          onPageChange={couponsPager.setPage}
          onPageSizeChange={couponsPager.setPageSize}
        />
      </div>

      {/* Add / Edit Coupon Modal */}
      {modalMode && (
        <div
          className="modal d-block"
          style={{ background: 'rgba(15,23,42,0.55)', zIndex: 1055 }}
          onClick={() => setModalMode(null)}
        >
          <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 shadow" style={{ borderRadius: '12px', background: 'var(--card)', color: 'var(--text)' }}>
              <div className="modal-header border-bottom-0 pb-0">
                <h5 className="modal-title fw-bold">
                  <i className={`fas ${modalMode === 'edit' ? 'fa-edit' : 'fa-ticket-alt'} me-2 text-primary`}></i>
                  {modalMode === 'edit' ? 'Edit Coupon' : 'New Coupon'}
                </h5>
                <button type="button" className="btn-close" onClick={() => setModalMode(null)}></button>
              </div>
              <div className="modal-body">
                <form onSubmit={handleSave}>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Coupon Code / Name <span className="text-danger">*</span></label>
                    <div className="input-group">
                      <span className="input-group-text" style={{ background: 'var(--bg3)', borderColor: 'var(--border)', color: 'var(--text3)' }}>
                        <i className="fas fa-tag"></i>
                      </span>
                      <input
                        type="text"
                        className={`form-control ${codeError ? 'is-invalid' : ''}`}
                        placeholder="e.g. SUMMER2026"
                        value={code}
                        onChange={(e) => setCode(e.target.value.toUpperCase().replace(/[^A-Z0-9_-]/g, ''))}
                        required
                        autoComplete="off"
                      />
                    </div>
                    {codeError && (
                      <div className="text-danger small mt-1 fw-semibold">
                        <i className="fas fa-exclamation-triangle me-1"></i> {codeError}
                      </div>
                    )}
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold d-block">Applies To <span className="text-danger">*</span></label>
                    <div className="row g-2">
                      <div className="col-6">
                        <button
                          type="button"
                          onClick={() => {
                            setAppliesTo('all');
                            setProductId(null);
                          }}
                          className={`btn w-100 py-2 d-flex flex-column align-items-center gap-1 ${appliesTo === 'all' ? 'btn-primary' : 'btn-outline-primary'}`}
                          style={{ borderRadius: '8px' }}
                        >
                          <i className="fas fa-boxes fs-6"></i>
                          <span className="fw-bold" style={{ fontSize: '0.82rem' }}>All Products</span>
                        </button>
                      </div>
                      <div className="col-6">
                        <button
                          type="button"
                          onClick={() => {
                            setAppliesTo('product');
                            if (!productId) setShowProductSearch(true);
                          }}
                          className={`btn w-100 py-2 d-flex flex-column align-items-center gap-1 ${appliesTo === 'product' ? 'btn-primary' : 'btn-outline-primary'}`}
                          style={{ borderRadius: '8px' }}
                        >
                          <i className="fas fa-box fs-6"></i>
                          <span className="fw-bold" style={{ fontSize: '0.82rem' }}>Selected Product</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {appliesTo === 'product' && (
                    <div className="mb-3">
                      <label className="form-label fw-semibold d-flex justify-content-between align-items-center">
                        <span>Select Applicable Product <span className="text-danger">*</span></span>
                        <span className="text-muted small fw-normal">{products.length} available</span>
                      </label>

                      {selectedProduct && !showProductSearch ? (
                        <div className="p-2 px-3 rounded-3 mb-2" style={{ background: 'var(--bg3)', border: '1.5px solid var(--accent)' }}>
                          <div className="d-flex align-items-center justify-content-between gap-2">
                            <div className="d-flex align-items-center gap-2 overflow-hidden">
                              {selectedProduct.image ? (
                                <img
                                  src={imgUrl(selectedProduct.image)}
                                  alt={selectedProduct.name}
                                  className="rounded border"
                                  style={{ width: '38px', height: '38px', objectFit: 'cover', flexShrink: 0 }}
                                />
                              ) : (
                                <div className="d-flex align-items-center justify-content-center rounded border text-muted" style={{ width: '38px', height: '38px', background: 'var(--card)' }}>
                                  <i className="fas fa-box"></i>
                                </div>
                              )}
                              <div className="text-truncate">
                                <div className="fw-bold text-truncate small">{selectedProduct.name}</div>
                                <div className="d-flex gap-1 mt-1">
                                  <span className="badge bg-primary-subtle text-primary">{Number(selectedProduct.price).toLocaleString()} RWF</span>
                                  <span className={`badge ${selectedProduct.stock > 0 ? 'bg-success-subtle text-success' : 'bg-danger-subtle text-danger'}`}>
                                    {selectedProduct.stock > 0 ? `${selectedProduct.stock} in stock` : 'Out of stock'}
                                  </span>
                                </div>
                              </div>
                            </div>
                            <button type="button" className="btn btn-sm btn-outline-primary flex-shrink-0" onClick={() => setShowProductSearch(true)}>
                              <i className="fas fa-sync-alt me-1"></i> Change
                            </button>
                          </div>
                        </div>
                      ) : (
                        <div>
                          <div className="position-relative mb-2">
                            <i className="fas fa-search position-absolute top-50 start-0 translate-middle-y ms-3 text-muted" style={{ pointerEvents: 'none' }}></i>
                            <input
                              type="text"
                              className="form-control ps-5"
                              placeholder="Search product by name, category, or price..."
                              value={productSearch}
                              onChange={(e) => setProductSearch(e.target.value)}
                            />
                          </div>
                          <div style={{ maxHeight: '200px', overflowY: 'auto', border: '1px solid var(--border)', borderRadius: '8px', background: 'var(--card)' }}>
                            {filteredModalProducts.length === 0 ? (
                              <div className="p-3 text-center text-muted small">No products match &quot;{productSearch}&quot;</div>
                            ) : (
                              filteredModalProducts.slice(0, 40).map((p) => (
                                <div
                                  key={p.id}
                                  onClick={() => {
                                    setProductId(p.id);
                                    setShowProductSearch(false);
                                  }}
                                  className="d-flex align-items-center justify-content-between gap-2 px-3 py-2 border-bottom"
                                  style={{ cursor: 'pointer', background: p.id === productId ? 'var(--bg3)' : undefined }}
                                >
                                  <div className="d-flex align-items-center gap-2 overflow-hidden">
                                    {p.image ? (
                                      <img src={imgUrl(p.image)} alt="" className="rounded border" style={{ width: '34px', height: '34px', objectFit: 'cover', flexShrink: 0 }} />
                                    ) : (
                                      <div className="d-flex align-items-center justify-content-center rounded border text-muted" style={{ width: '34px', height: '34px', background: 'var(--bg3)', flexShrink: 0 }}>
                                        <i className="fas fa-box"></i>
                                      </div>
                                    )}
                                    <div className="text-truncate">
                                      <div className="fw-semibold text-truncate small">{p.name}</div>
                                      <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                                        {p.stock > 0 ? `${p.stock} in stock` : 'Out of stock'}
                                      </div>
                                    </div>
                                  </div>
                                  <div className="fw-bold text-primary small flex-shrink-0">{Number(p.price).toLocaleString()} RWF</div>
                                </div>
                              ))
                            )}
                          </div>
                        </div>
                      )}
                      <div className="form-text text-muted mt-1 small">
                        <i className="fas fa-info-circle me-1"></i> Discount will apply exclusively when this product is purchased.
                      </div>
                    </div>
                  )}

                  <div className="row g-2 mb-3">
                    <div className="col-6">
                      <label className="form-label fw-semibold">Discount Type</label>
                      <select
                        className="form-select"
                        value={discountType}
                        onChange={(e) => setDiscountType(e.target.value as 'percentage' | 'fixed')}
                        required
                      >
                        <option value="percentage">Percentage (%)</option>
                        <option value="fixed">Fixed Amount (RWF)</option>
                      </select>
                    </div>
                    <div className="col-6">
                      <label className="form-label fw-semibold">Discount Value <span className="text-danger">*</span></label>
                      <input
                        type="number"
                        className="form-control"
                        placeholder="10"
                        min="1"
                        step="any"
                        value={discountValue}
                        onChange={(e) => setDiscountValue(e.target.value)}
                        required
                      />
                    </div>
                  </div>

                  <div className="mb-3">
                    <label className="form-label fw-semibold">Expiry Date &amp; Time (Optional)</label>
                    <input
                      type="datetime-local"
                      className="form-control"
                      value={expiryDate}
                      onChange={(e) => setExpiryDate(e.target.value)}
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={saving || !!codeError}
                    className={`btn w-100 fw-bold py-2 ${modalMode === 'edit' ? 'btn-primary' : 'btn-success'}`}
                  >
                    <i className="fas fa-save me-1"></i>{' '}
                    {saving ? 'Saving...' : modalMode === 'edit' ? 'Update Coupon' : 'Save Coupon'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
