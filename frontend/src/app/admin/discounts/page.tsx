'use client';

import React, { useState, useEffect } from 'react';
import { Coupon } from '@/types';
import Swal from 'sweetalert2';

export default function AdminDiscountsPage() {
  const [coupons, setCoupons] = useState<Coupon[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  // Form state
  const [code, setCode] = useState('');
  const [discountType, setDiscountType] = useState<'percentage' | 'fixed'>('percentage');
  const [discountValue, setDiscountValue] = useState<number>(10);
  const [minSpend, setMinSpend] = useState<number>(10000);
  const [expiryDate, setExpiryDate] = useState('2026-12-31');
  const [saving, setSaving] = useState(false);

  const loadCoupons = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/coupons');
      const data = await res.json();
      if (data.coupons) setCoupons(data.coupons);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCoupons();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim()) return;

    setSaving(true);
    try {
      const res = await fetch('/api/coupons', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          code: code.toUpperCase().trim(),
          discount_type: discountType,
          discount_value: Number(discountValue),
          min_spend: Number(minSpend),
          expiry_date: expiryDate || null,
          is_active: true,
        }),
      });
      const data = await res.json();
      if (data.status === 'success') {
        Swal.fire({
          icon: 'success',
          title: 'Coupon Created',
          text: `Code "${code.toUpperCase()}" is now active for shoppers!`,
          timer: 1600,
          showConfirmButton: false,
        });
        setShowModal(false);
        setCode('');
        setDiscountValue(10);
        loadCoupons();
      } else {
        Swal.fire('Error', data.message || 'Failed to save', 'error');
      }
    } catch {
      Swal.fire('Error', 'An error occurred', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (coupon: Coupon) => {
    const res = await Swal.fire({
      title: `Delete Promo Code "${coupon.code}"?`,
      text: 'Shoppers will no longer be able to apply this discount at checkout.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Yes, Delete',
    });

    if (res.isConfirmed) {
      try {
        const delRes = await fetch(`/api/coupons?id=${coupon.id}`, { method: 'DELETE' });
        const d = await delRes.json();
        if (d.status === 'success') {
          Swal.fire({ icon: 'success', title: 'Deleted', timer: 1200, showConfirmButton: false });
          loadCoupons();
        }
      } catch {
        Swal.fire('Error', 'Failed to delete coupon', 'error');
      }
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h2 className="admin-page-title mb-1 fw-bold" style={{ color: 'var(--primary)', fontFamily: 'Playfair Display, serif' }}>
            Discounts & Promo Codes
          </h2>
          <p className="text-muted small mb-0">
            Create percentage discounts, fixed Rwandan Franc coupons, and minimum spend rules
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="btn btn-primary d-flex align-items-center gap-2 px-3 py-2 fw-semibold"
          style={{ background: 'var(--accent)', borderColor: 'var(--accent)', borderRadius: '8px' }}
        >
          <i className="fas fa-plus"></i>
          <span>Create New Coupon</span>
        </button>
      </div>

      {/* COUPONS TABLE */}
      <div className="dashboard-card p-0 overflow-hidden">
        <div className="table-responsive">
          <table className="table table-hover align-middle table-custom mb-0">
            <thead>
              <tr>
                <th>Code</th>
                <th>Discount Value</th>
                <th>Min Spend</th>
                <th>Expiry</th>
                <th>Usage Count</th>
                <th>Status</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-5">
                    <div className="spinner-border text-primary" role="status"></div>
                  </td>
                </tr>
              ) : coupons.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-5 text-muted">
                    No active discount coupons found.
                  </td>
                </tr>
              ) : (
                coupons.map((coupon) => (
                  <tr key={coupon.id}>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <span className="badge bg-light text-primary border fw-bold px-2 py-1" style={{ letterSpacing: '1px', fontSize: '0.85rem' }}>
                          <i className="fas fa-ticket-alt me-1 text-warning"></i>
                          {coupon.code}
                        </span>
                      </div>
                    </td>
                    <td>
                      <div className="fw-bold" style={{ color: 'var(--accent)' }}>
                        {coupon.discount_type === 'percentage'
                          ? `${coupon.discount_value}% OFF`
                          : `${coupon.discount_value.toLocaleString()} RWF OFF`}
                      </div>
                      <small className="text-muted text-capitalize">
                        {coupon.discount_type} discount
                      </small>
                    </td>
                    <td>
                      <span className="text-muted small">
                        {coupon.min_spend > 0 ? `${coupon.min_spend.toLocaleString()} RWF` : 'None'}
                      </span>
                    </td>
                    <td>
                      <span className="text-muted small">
                        {coupon.expiry_date || 'No expiration'}
                      </span>
                    </td>
                    <td>
                      <span className="badge bg-light text-dark border">
                        {coupon.used_count || 0} times
                      </span>
                    </td>
                    <td>
                      {coupon.is_active ? (
                        <span className="badge bg-success bg-opacity-25 text-success">
                          Active
                        </span>
                      ) : (
                        <span className="badge bg-secondary">Inactive</span>
                      )}
                    </td>
                    <td className="text-end">
                      <button
                        onClick={() => handleDelete(coupon)}
                        className="btn btn-sm btn-outline-danger"
                        title="Delete Coupon"
                      >
                        <i className="fas fa-trash-alt"></i>
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* CREATE COUPON MODAL */}
      {showModal && (
        <div
          className="modal d-block"
          style={{ background: 'rgba(0,0,0,0.5)', zIndex: 1050 }}
          onClick={() => setShowModal(false)}
        >
          <div
            className="modal-dialog modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header p-3 border-bottom">
                <h5 className="modal-title fw-bold" style={{ color: 'var(--primary)' }}>
                  Create Discount Coupon
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowModal(false)}
                ></button>
              </div>
              <form onSubmit={handleCreate}>
                <div className="modal-body p-4">
                  <div className="row g-3">
                    <div className="col-12">
                      <label className="form-label small fw-semibold">Promo Code *</label>
                      <input
                        type="text"
                        className="form-control text-uppercase"
                        placeholder="e.g. RWANDA20"
                        value={code}
                        onChange={(e) => setCode(e.target.value)}
                        required
                      />
                    </div>

                    <div className="col-6">
                      <label className="form-label small fw-semibold">Discount Type</label>
                      <select
                        className="form-select"
                        value={discountType}
                        onChange={(e) => setDiscountType(e.target.value as any)}
                      >
                        <option value="percentage">Percentage (%)</option>
                        <option value="fixed">Fixed Amount (RWF)</option>
                      </select>
                    </div>

                    <div className="col-6">
                      <label className="form-label small fw-semibold">
                        Value ({discountType === 'percentage' ? '%' : 'RWF'}) *
                      </label>
                      <input
                        type="number"
                        className="form-control"
                        min="1"
                        value={discountValue}
                        onChange={(e) => setDiscountValue(Number(e.target.value))}
                        required
                      />
                    </div>

                    <div className="col-6">
                      <label className="form-label small fw-semibold">Minimum Order Spend (RWF)</label>
                      <input
                        type="number"
                        className="form-control"
                        min="0"
                        step="1000"
                        value={minSpend}
                        onChange={(e) => setMinSpend(Number(e.target.value))}
                      />
                    </div>

                    <div className="col-6">
                      <label className="form-label small fw-semibold">Expiration Date</label>
                      <input
                        type="date"
                        className="form-control"
                        value={expiryDate}
                        onChange={(e) => setExpiryDate(e.target.value)}
                      />
                    </div>
                  </div>
                </div>
                <div className="modal-footer p-3 border-top">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving}
                    style={{ background: 'var(--accent)', borderColor: 'var(--accent)' }}
                  >
                    {saving ? 'Creating...' : 'Save Coupon'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
