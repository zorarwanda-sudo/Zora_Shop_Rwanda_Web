'use client';

import React, { useState, useEffect, useMemo, useCallback } from 'react';
import Swal from 'sweetalert2';

interface Payment {
  id: number;
  order_id: number;
  order_number?: string;
  amount: number;
  payment_method: string;
  transaction_id?: string;
  status: string;
  created_at: string;
  customer_name?: string;
}

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('all');
  const [methodFilter, setMethodFilter] = useState('all');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const loadPayments = useCallback(() => {
    setLoading(true);
    fetch('/api/admin/payments')
      .then(r => r.json())
      .then(data => {
        if (data.payments) setPayments(data.payments);
      })
      .catch(e => console.error(e))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadPayments();
  }, [loadPayments]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return payments.filter(p => {
      if (statusFilter !== 'all' && (p.status || '').toLowerCase() !== statusFilter) return false;
      if (methodFilter !== 'all' && !(p.payment_method || '').toLowerCase().includes(methodFilter)) return false;
      if (q) {
        const hay = `${p.id} ${p.order_number || ''} ${p.customer_name || ''} ${p.transaction_id || ''} ${p.payment_method || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [payments, search, statusFilter, methodFilter]);

  const totalRevenue = payments
    .filter(p => (p.status || '').toLowerCase() === 'paid')
    .reduce((sum, p) => sum + Number(p.amount || 0), 0);
  const avgPayment = payments.length > 0
    ? payments.reduce((sum, p) => sum + Number(p.amount || 0), 0) / payments.length
    : 0;

  const toggleAll = (checked: boolean) => {
    setSelectedIds(checked ? filtered.map(p => p.id) : []);
  };
  const toggleOne = (id: number) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const deletePayment = async (id: number) => {
    const confirm = await Swal.fire({
      title: `Delete payment #${id}?`,
      text: 'This action removes the payment record permanently.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Delete',
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch(`/api/admin/payments/${id}`, { method: 'DELETE' });
    const data = await res.json();
    if (res.ok && data.status === 'success') {
      setSelectedIds(prev => prev.filter(x => x !== id));
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Payment deleted', timer: 1400, showConfirmButton: false });
      loadPayments();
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
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Delete Selected',
    });
    if (!confirm.isConfirmed) return;
    let count = 0;
    for (const id of selectedIds) {
      const res = await fetch(`/api/admin/payments/${id}`, { method: 'DELETE' });
      if (res.ok) count++;
    }
    setSelectedIds([]);
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Deleted ${count} record(s)`, timer: 1500, showConfirmButton: false });
    loadPayments();
  };

  const exportCsv = () => {
    const header = ['ID', 'Order', 'Customer', 'Method', 'Transaction ID', 'Amount (RWF)', 'Status', 'Date'];
    const rows = filtered.map(p => [
      p.id,
      p.order_number || `ORD-${p.order_id}`,
      `"${String(p.customer_name || 'Customer').replace(/"/g, '""')}"`,
      `"${String(p.payment_method || '').replace(/"/g, '""')}"`,
      p.transaction_id || '',
      Number(p.amount || 0),
      p.status,
      new Date(p.created_at).toISOString(),
    ]);
    const csv = [header.join(','), ...rows.map(r => r.join(','))].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `zora-payments-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="admin-page-container">
      {/* Metrics Cards matching legacy-php-new/admin/payments.php */}
      <div className="row g-3 mb-3">
        <div className="col-md-4">
          <div className="admin-card p-3 h-100 d-flex align-items-center gap-3 payment-kpi-card">
            <div className="admin-kpi-icon-sm bg-success bg-opacity-10 text-success">
              <i className="fas fa-wallet"></i>
            </div>
            <div>
              <span className="text-muted fw-semibold text-uppercase d-block" style={{ fontSize: '0.66rem', letterSpacing: '0.5px' }}>
                Delivered Revenue
              </span>
              <div className="fw-bold mb-0 text-success tabular-nums" style={{ fontSize: '1.2rem' }}>
                {totalRevenue.toLocaleString()} RWF
              </div>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="admin-card p-3 h-100 d-flex align-items-center gap-3 payment-kpi-card">
            <div className="admin-kpi-icon-sm bg-primary bg-opacity-10 text-primary">
              <i className="fas fa-file-invoice-dollar"></i>
            </div>
            <div>
              <span className="text-muted fw-semibold text-uppercase d-block" style={{ fontSize: '0.66rem', letterSpacing: '0.5px' }}>
                Paid Orders
              </span>
              <div className="fw-bold mb-0 tabular-nums" style={{ fontSize: '1.2rem', color: 'var(--text)' }}>
                {payments.length.toLocaleString()}
              </div>
            </div>
          </div>
        </div>
        <div className="col-md-4">
          <div className="admin-card p-3 h-100 d-flex align-items-center gap-3 payment-kpi-card">
            <div className="admin-kpi-icon-sm bg-info bg-opacity-10 text-info">
              <i className="fas fa-chart-line"></i>
            </div>
            <div>
              <span className="text-muted fw-semibold text-uppercase d-block" style={{ fontSize: '0.66rem', letterSpacing: '0.5px' }}>
                Average Payment
              </span>
              <div className="fw-bold mb-0 tabular-nums" style={{ fontSize: '1.2rem', color: 'var(--text)' }}>
                {Math.round(avgPayment).toLocaleString()} RWF
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="admin-card overflow-hidden payments-table-card">
        <div className="payments-toolbar d-flex flex-wrap justify-content-between align-items-center gap-3 p-3 px-4 no-print">
          <div className="d-flex flex-wrap align-items-center gap-2 flex-grow-1">
            <input
              type="text"
              className="form-control form-control-sm"
              style={{ maxWidth: '280px' }}
              placeholder="Search order #, customer, TXN ID..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            <select
              className="form-select form-select-sm"
              style={{ maxWidth: '150px' }}
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
            >
              <option value="all">All Statuses</option>
              <option value="paid">Paid</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
            <select
              className="form-select form-select-sm"
              style={{ maxWidth: '165px' }}
              value={methodFilter}
              onChange={e => setMethodFilter(e.target.value)}
            >
              <option value="all">All Methods</option>
              <option value="momo">MTN MoMo</option>
              <option value="airtel">Airtel Money</option>
              <option value="cash">Cash on Delivery</option>
            </select>
          </div>
          <div className="d-flex gap-2 flex-wrap">
            {selectedIds.length > 0 && (
              <button type="button" className="btn btn-danger btn-sm fw-semibold" onClick={bulkDelete}>
                <i className="fas fa-trash me-1"></i> Delete ({selectedIds.length})
              </button>
            )}
            <button type="button" className="btn btn-outline-success btn-sm" onClick={exportCsv}>
              <i className="fas fa-file-csv me-1"></i> CSV
            </button>
            <button type="button" className="btn btn-outline-secondary btn-sm" onClick={() => window.print()}>
              <i className="fas fa-print me-1"></i> Print
            </button>
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={loadPayments}>
              <i className="fas fa-sync-alt"></i>
            </button>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table admin-table align-middle mb-0">
            <thead>
              <tr>
                <th className="no-print" style={{ width: '40px' }}>
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={filtered.length > 0 && selectedIds.length === filtered.length}
                    onChange={e => toggleAll(e.target.checked)}
                  />
                </th>
                <th>No</th>
                <th>Order</th>
                <th>Customer</th>
                <th>Payment Method</th>
                <th>Transaction ID</th>
                <th>Amount</th>
                <th>Status</th>
                <th>Date</th>
                <th className="text-end no-print">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={10} className="text-center py-5 text-muted">Loading payments...</td>
                </tr>
              ) : filtered.length > 0 ? (
                filtered.map((p, idx) => (
                  <tr key={p.id}>
                    <td className="no-print">
                      <input
                        type="checkbox"
                        className="form-check-input"
                        checked={selectedIds.includes(p.id)}
                        onChange={() => toggleOne(p.id)}
                      />
                    </td>
                    <td className="text-muted fw-bold">{idx + 1}</td>
                    <td className="fw-bold" style={{ color: 'var(--primary)' }}>
                      #{p.order_number || `ORD-${p.order_id}`}
                    </td>
                    <td>{p.customer_name || 'Customer'}</td>
                    <td>
                      <span className="badge bg-light text-dark border">
                        <i className="fas fa-wallet me-1 text-primary"></i>
                        {p.payment_method}
                      </span>
                    </td>
                    <td className="font-monospace small text-muted">{p.transaction_id || 'N/A'}</td>
                    <td className="fw-bold tabular-nums text-success">
                      {Number(p.amount).toLocaleString()} RWF
                    </td>
                    <td>
                      <span
                        className={`act-pill ${
                          (p.status || '').toLowerCase() === 'paid'
                            ? 'act-pill-success'
                            : (p.status || '').toLowerCase() === 'failed'
                            ? 'act-pill-danger'
                            : 'act-pill-warning'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="small text-muted text-nowrap">
                      {new Date(p.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                    <td className="text-end no-print">
                      <button
                        type="button"
                        className="btn btn-outline-danger btn-sm py-0 px-2"
                        onClick={() => deletePayment(p.id)}
                        title="Delete payment"
                      >
                        <i className="fas fa-trash-alt"></i>
                      </button>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={10} className="text-center py-5 text-muted">No payment records found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
