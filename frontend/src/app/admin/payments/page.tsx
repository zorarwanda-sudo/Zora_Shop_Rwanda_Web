'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Swal from 'sweetalert2';
import ActionMenu from '@/components/admin/ActionMenu';
import { AdminPagination, usePagination } from '@/components/admin/AdminPagination';

interface PaymentOrderItem {
  name: string;
  quantity: number;
  color?: string;
  size?: string;
}

interface Payment {
  id: number;
  order_id: number;
  order_number?: string;
  amount: number;
  payment_method: string;
  transaction_id?: string;
  status: string;
  payment_date?: string;
  created_at: string;
  customer_name?: string;
  customer_email?: string;
  items?: PaymentOrderItem[];
}

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [search, setSearch] = useState('');
  const [methodFilter, setMethodFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [viewPayment, setViewPayment] = useState<Payment | null>(null);

  const loadPayments = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/admin/payments', { credentials: 'include', cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !Array.isArray(data.payments)) {
        throw new Error(data?.message || 'Unable to load payment records.');
      }
      setPayments(data.payments);
    } catch (e) {
      setLoadError(e instanceof Error ? e.message : 'Unable to load payment records.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPayments();
  }, [loadPayments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter(p => {
      if (methodFilter !== 'all' && !(p.payment_method || '').toLowerCase().includes(methodFilter)) return false;
      if (q) {
        const itemsText = Array.isArray(p.items) ? p.items.map(i => `${i.name} ${i.color || ''}`).join(' ') : '';
        const hay = `${p.id} ${p.order_number || ''} ${p.customer_name || ''} ${p.customer_email || ''} ${p.transaction_id || ''} ${p.payment_method || ''} ${itemsText}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payments, search, methodFilter]);

  const paidRows = payments.filter(p => (p.status || '').toLowerCase() === 'paid');
  const totalRevenue = (paidRows.length ? paidRows : payments).reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const paidCount = paidRows.length || payments.length;
  const avgPayment = paidCount > 0 ? totalRevenue / paidCount : 0;

  const payPager = usePagination(filtered, 12);

  const toggleAll = (checked: boolean) => setSelectedIds(checked ? filtered.map(p => p.id) : []);
  const toggleOne = (id: number) =>
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

  const deletePayment = async (id: number) => {
    const confirm = await Swal.fire({
      title: `Delete payment #${id}?`,
      text: 'This removes the payment record permanently.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Delete',
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch(`/api/admin/payments/${id}`, { method: 'DELETE', credentials: 'include' });
    const data = await res.json();
    if (res.ok && data.status === 'success') {
      setSelectedIds(prev => prev.filter(x => x !== id));
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Payment deleted', timer: 1300, showConfirmButton: false });
      void loadPayments();
    } else {
      Swal.fire('Error', data.message || 'Unable to delete payment.', 'error');
    }
  };

  const bulkDelete = async () => {
    if (!selectedIds.length) return;
    const confirm = await Swal.fire({
      title: `Delete ${selectedIds.length} payment record(s)?`,
      text: 'This action cannot be undone.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Delete Selected',
    });
    if (!confirm.isConfirmed) return;
    await Promise.all(selectedIds.map(id => fetch(`/api/admin/payments/${id}`, { method: 'DELETE', credentials: 'include' })));
    setSelectedIds([]);
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Selected payments deleted', timer: 1400, showConfirmButton: false });
    void loadPayments();
  };

  const methodPill = (method: string) => {
    const m = (method || '').toLowerCase();
    if (m.includes('momo') || m.includes('airtel') || m.includes('mobile')) {
      return (
        <span className="pay-method-pill is-momo">
          <i className="fas fa-mobile-alt"></i> {method}
        </span>
      );
    }
    return (
      <span className="pay-method-pill is-cash">
        <i className="fas fa-money-bill-wave"></i> {method || 'Cash on Delivery'}
      </span>
    );
  };

  return (
    <div>
      {loadError && (
        <div className="alert alert-danger border-0 shadow-sm rounded-3 mb-3 d-flex align-items-center justify-content-between gap-2">
          <span><i className="fas fa-exclamation-circle me-2"></i>{loadError}</span>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => void loadPayments()}>Retry</button>
        </div>
      )}

      {/* 3 KPI Cards (1:1 from screenshot) */}
      <div className="row g-3 mb-3">
        <div className="col-md-4">
          <div className="ord-kpi-card">
            <div className="inv-kpi-icon bg-success bg-opacity-10 text-success">
              <i className="fas fa-wallet"></i>
            </div>
            <div>
              <div className="ord-kpi-label">Delivered Revenue</div>
              <div className="ord-kpi-value text-success">{totalRevenue.toLocaleString()} RWF</div>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="ord-kpi-card">
            <div className="inv-kpi-icon bg-primary bg-opacity-10 text-primary">
              <i className="fas fa-file-invoice-dollar"></i>
            </div>
            <div>
              <div className="ord-kpi-label">Paid Orders</div>
              <div className="ord-kpi-value">{paidCount.toLocaleString()}</div>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="ord-kpi-card">
            <div className="inv-kpi-icon bg-info bg-opacity-10 text-info">
              <i className="fas fa-chart-line"></i>
            </div>
            <div>
              <div className="ord-kpi-label">Average Payment</div>
              <div className="ord-kpi-value">{Math.round(avgPayment).toLocaleString()} RWF</div>
            </div>
          </div>
        </div>
      </div>

      {/* Payment Records Table Card (1:1 from screenshot) */}
      <div className="admin-card admin-table-card overflow-hidden">
        <div className="pay-toolbar">
          <div className="d-flex align-items-center gap-3">
            <div className="inv-kpi-icon bg-success bg-opacity-10 text-success">
              <i className="fas fa-list-ul"></i>
            </div>
            <div>
              <div className="d-flex align-items-center gap-2">
                <span className="fw-bold" style={{ fontSize: '0.92rem', color: 'var(--text)' }}>Payment Records</span>
                <span className="badge rounded-pill" style={{ background: 'var(--bg3)', color: 'var(--text2)', border: '1px solid var(--border)', fontSize: '0.68rem' }}>
                  {filtered.length} records
                </span>
              </div>
              <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                Verified settlements linked to delivered orders
              </div>
            </div>
          </div>

          <div className="d-flex flex-wrap flex-lg-nowrap align-items-center gap-2 no-print">
            <button
              type="button"
              disabled={selectedIds.length === 0}
              onClick={() => void bulkDelete()}
              className="btn btn-sm btn-outline-danger fw-semibold px-3 text-nowrap flex-shrink-0"
              style={{ borderRadius: '8px', height: '36px' }}
            >
              <i className="fas fa-trash-alt me-1"></i> Delete selected
            </button>
            <select
              className="form-select flex-shrink-0"
              style={{ width: '132px', height: '36px', minHeight: '36px' }}
              value={methodFilter}
              onChange={e => setMethodFilter(e.target.value)}
            >
              <option value="all">All Methods</option>
              <option value="momo">Momo Pay</option>
              <option value="airtel">Airtel Money</option>
              <option value="cash">Cash on Delivery</option>
            </select>
            <div className="inv-search-wrap" style={{ flex: '0 0 215px', maxWidth: '215px', minWidth: '170px' }}>
              <i className="fas fa-search inv-search-icon" aria-hidden="true"></i>
              <input
                type="search"
                className="inv-search-input"
                placeholder="Search order ID, customer, product..."
                value={search}
                onChange={e => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table admin-table align-middle mb-0">
            <thead>
              <tr>
                <th className="no-print" style={{ width: '38px' }}>
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={filtered.length > 0 && selectedIds.length === filtered.length}
                    onChange={e => toggleAll(e.target.checked)}
                  />
                </th>
                <th style={{ width: '48px' }}>No</th>
                <th>Customer</th>
                <th>Product(s)</th>
                <th>Payment Date</th>
                <th>Method</th>
                <th>Amount</th>
                <th>Status</th>
                <th className="text-end no-print" style={{ width: '125px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={9} className="text-center py-5 text-muted">Loading payments...</td></tr>
              ) : filtered.length === 0 ? (
                <tr><td colSpan={9} className="text-center py-5 text-muted">No payment records found.</td></tr>
              ) : (
                payPager.paginatedItems.map((p, idx) => {
                  const name = p.customer_name || 'Customer';
                  const initial = name.trim().charAt(0).toUpperCase() || 'C';
                  const dt = new Date(p.payment_date || p.created_at);
                  const dateStr = dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
                  const timeStr = `${pad2(dt.getHours())}:${pad2(dt.getMinutes())}`;
                  const statusLower = (p.status || 'Paid').toLowerCase();

                  return (
                    <tr key={p.id}>
                      <td className="no-print">
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={selectedIds.includes(p.id)}
                          onChange={() => toggleOne(p.id)}
                        />
                      </td>
                      <td className="text-muted">{pad2(payPager.startIndex + idx + 1)}</td>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <div className="pay-avatar">{initial}</div>
                          <div className="min-w-0">
                            <div className="fw-bold text-truncate" style={{ color: 'var(--text)' }}>{name}</div>
                            {p.customer_email && (
                              <div className="text-muted text-truncate">{p.customer_email}</div>
                            )}
                          </div>
                        </div>
                      </td>
                      <td style={{ maxWidth: '210px' }}>
                        {Array.isArray(p.items) && p.items.length > 0 ? (
                          <div className="d-flex flex-column gap-1">
                            {p.items.map((item, iIdx) => (
                              <div key={iIdx}>
                                <span className="fw-semibold" style={{ color: 'var(--text)' }}>{item.name}</span>{' '}
                                <span className="pay-qty-chip">&times;{item.quantity}</span>
                                {item.color && <div className="text-muted">{item.color}</div>}
                              </div>
                            ))}
                          </div>
                        ) : (
                          <span className="text-muted">{p.order_number || `Order #${p.order_id}`}</span>
                        )}
                      </td>
                      <td className="text-nowrap">
                        <div className="fw-bold" style={{ color: 'var(--text)' }}>{dateStr}</div>
                        <div className="text-muted"><i className="far fa-clock me-1"></i>{timeStr}</div>
                      </td>
                      <td>{methodPill(p.payment_method)}</td>
                      <td className="fw-bold text-success text-nowrap tabular-nums">
                        {Number(p.amount || 0).toLocaleString()} RWF
                      </td>
                      <td>
                        <span
                          className={`zora-status-pill ${
                            statusLower === 'paid'
                              ? 'is-active'
                              : statusLower === 'failed'
                              ? 'is-out'
                              : 'is-draft'
                          }`}
                        >
                          <span className="status-dot"></span>
                          {p.status || 'Paid'}
                        </span>
                      </td>
                      <td className="text-end no-print">
                        <div className="d-inline-flex align-items-center gap-1">
                          <button
                            type="button"
                            className="pay-icon-btn is-view"
                            title="View payment details"
                            onClick={() => setViewPayment(p)}
                          >
                            <i className="fas fa-eye"></i>
                          </button>
                          <a
                            href={p.order_number ? `/print-order/${encodeURIComponent(p.order_number)}` : '#'}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="pay-icon-btn"
                            title="Print receipt"
                          >
                            <i className="fas fa-print"></i>
                          </a>
                          <ActionMenu
                            items={[
                              { label: 'View Receipt', icon: 'fas fa-eye', iconClass: 'text-primary', onClick: () => setViewPayment(p) },
                              { label: 'Delete Record', icon: 'fas fa-trash-alt', iconClass: 'text-danger', danger: true, dividerBefore: true, onClick: () => void deletePayment(p.id) },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <AdminPagination
          page={payPager.page}
          pageSize={payPager.pageSize}
          totalItems={payPager.totalItems}
          onPageChange={payPager.setPage}
          onPageSizeChange={payPager.setPageSize}
        />
      </div>

      {/* Inspect Payment Modal */}
      {viewPayment && (
        <div className="modal d-block" style={{ background: 'rgba(15,23,42,0.52)', zIndex: 1055 }} onClick={() => setViewPayment(null)}>
          <div className="modal-dialog modal-dialog-centered" onClick={e => e.stopPropagation()}>
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '14px', background: 'var(--card)', color: 'var(--text)' }}>
              <div className="modal-header border-bottom p-3">
                <h5 className="modal-title fw-bold">
                  <i className="fas fa-receipt text-success me-2"></i>
                  Payment #{viewPayment.id}
                </h5>
                <button type="button" className="btn-close" onClick={() => setViewPayment(null)}></button>
              </div>
              <div className="modal-body p-4 small">
                <div className="mb-2"><strong>Order:</strong> {viewPayment.order_number || `ORD-${viewPayment.order_id}`}</div>
                <div className="mb-2"><strong>Customer:</strong> {viewPayment.customer_name || 'Customer'}</div>
                {viewPayment.customer_email && <div className="mb-2"><strong>Email:</strong> {viewPayment.customer_email}</div>}
                <div className="mb-2"><strong>Method:</strong> {viewPayment.payment_method}</div>
                <div className="mb-2"><strong>Transaction ID:</strong> {viewPayment.transaction_id || 'N/A'}</div>
                <div className="mb-2"><strong>Amount:</strong> <span className="fw-bold text-success">{Number(viewPayment.amount).toLocaleString()} RWF</span></div>
                <div><strong>Status:</strong> {viewPayment.status}</div>
              </div>
              <div className="modal-footer border-top p-3">
                <button type="button" className="btn btn-sm btn-secondary px-3" onClick={() => setViewPayment(null)}>Close</button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
