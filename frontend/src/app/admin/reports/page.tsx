'use client';

import React, { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line } from 'react-chartjs-2';
import Swal from 'sweetalert2';
import { AdminPagination, usePagination } from '@/components/admin/AdminPagination';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler);

interface ReportRecord {
  order_id: number;
  order_number: string;
  status: string;
  created_at: string;
  shipping_name: string;
  shipping_phone: string;
  guest_email?: string;
  user_email?: string;
  payment_method: string;
  product_name: string;
  color?: string;
  size?: string;
  quantity: number;
  price: number;
  subtotal: number;
}

interface SalesReport {
  total_sales: number;
  total_orders: number;
  total_customers: number;
  sales_data: { label: string; sales: number }[];
  top_products: { name: string; sold: number }[];
  records: ReportRecord[];
}

const todayDate = () => {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
};

const monthStart = () => `${todayDate().slice(0, 7)}-01`;

const STATUS_OPTIONS = ['Pending', 'Processing', 'Delivery Requested', 'Shipped', 'Delivered', 'Cancelled', 'Declined'];

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function fmtReadableDate(ymd: string) {
  const d = new Date(`${ymd}T00:00:00`);
  if (Number.isNaN(d.getTime())) return ymd;
  return d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' });
}

function escapeHtml(value: unknown) {
  return String(value ?? '').replace(/[&<>"']/g, character => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;',
  })[character] || character);
}

async function parseResponse(response: Response) {
  const data = await response.json().catch(() => null);
  if (!response.ok || !data || data.status !== 'success') {
    throw new Error(data?.message || 'The request could not be completed.');
  }
  return data;
}

export default function AdminReportsPage() {
  const [startDate, setStartDate] = useState(monthStart);
  const [endDate, setEndDate] = useState(todayDate);
  const [status, setStatus] = useState('');
  const [report, setReport] = useState<SalesReport | null>(null);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadReport = useCallback(async (start: string, end: string, orderStatus: string) => {
    const params = new URLSearchParams({ start_date: start, end_date: end });
    if (orderStatus) params.set('status', orderStatus);
    const data = await parseResponse(
      await fetch(`/api/admin/reports?${params.toString()}`, { credentials: 'include', cache: 'no-store' })
    );
    setReport(data);
    setSearch('');
  }, []);

  useEffect(() => {
    let active = true;
    loadReport(monthStart(), todayDate(), '')
      .catch((loadError: unknown) => {
        if (active) setError(loadError instanceof Error ? loadError.message : 'Unable to load the sales report.');
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [loadReport]);

  const filterReport = async (event: FormEvent) => {
    event.preventDefault();
    if (startDate > endDate) {
      setError('Start date must be on or before the end date.');
      return;
    }
    setLoading(true);
    setError('');
    try {
      await loadReport(startDate, endDate, status);
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Unable to load the sales report.');
    } finally {
      setLoading(false);
    }
  };

  const filteredRecords = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return report?.records || [];
    return (report?.records || []).filter(record => [
      record.shipping_name,
      record.guest_email,
      record.user_email,
      record.shipping_phone,
      record.payment_method,
      record.product_name,
      record.order_number,
      record.status,
    ].join(' ').toLowerCase().includes(query));
  }, [report, search]);

  const grandTotal = useMemo(
    () => filteredRecords.reduce((sum, r) => sum + Number(r.subtotal || 0), 0),
    [filteredRecords]
  );

  const reportPager = usePagination(filteredRecords, 12);
  const [selectedOrderIds, setSelectedOrderIds] = useState<number[]>([]);
  const [deletingOrders, setDeletingOrders] = useState(false);

  const visibleOrderIds = useMemo(
    () => Array.from(new Set(reportPager.paginatedItems.map(r => r.order_id))),
    [reportPager.paginatedItems]
  );
  const allVisibleOrdersSelected = visibleOrderIds.length > 0 && visibleOrderIds.every(id => selectedOrderIds.includes(id));

  const toggleAllVisibleOrders = (checked: boolean) => {
    setSelectedOrderIds(prev => checked
      ? Array.from(new Set([...prev, ...visibleOrderIds]))
      : prev.filter(id => !visibleOrderIds.includes(id))
    );
  };

  const toggleOneOrder = (orderId: number) => {
    setSelectedOrderIds(prev => (prev.includes(orderId) ? prev.filter(x => x !== orderId) : [...prev, orderId]));
  };

  const handleBulkTrashReportOrders = async () => {
    if (!selectedOrderIds.length) return;
    const confirm = await Swal.fire({
      title: `Move ${selectedOrderIds.length} selected order${selectedOrderIds.length === 1 ? '' : 's'} to Trash?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Move to Trash',
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    setDeletingOrders(true);
    try {
      const results = await Promise.all(
        selectedOrderIds.map(id => fetch(`/api/orders/${id}`, { method: 'DELETE' }).then(r => r.json()).catch(() => null))
      );
      const okCount = results.filter(r => r?.status === 'success').length;
      setSelectedOrderIds([]);
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: `Moved ${okCount} order(s) to Trash`,
        timer: 1600,
        showConfirmButton: false,
      });
      await loadReport(startDate, endDate, status);
    } catch {
      Swal.fire('Error', 'Unable to move selected orders to Trash.', 'error');
    } finally {
      setDeletingOrders(false);
    }
  };

  const lineData = {
    labels: report?.sales_data.map(item => item.label) || [],
    datasets: [{
      label: 'Daily Revenue (RFW)',
      data: report?.sales_data.map(item => item.sales) || [],
      borderColor: '#012a5e',
      backgroundColor: 'rgba(1, 42, 94, 0.12)',
      borderWidth: 2.5,
      pointBackgroundColor: '#012a5e',
      pointBorderColor: '#ffffff',
      pointBorderWidth: 1.5,
      pointRadius: report?.sales_data.length === 1 ? 3 : 3.5,
      fill: true,
      tension: 0.35,
    }],
  };

  const lineOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        callbacks: {
          label: (ctx: any) => `${Number(ctx.parsed.y || 0).toLocaleString()} RFW`,
        },
      },
    },
    scales: {
      y: {
        grid: { color: 'rgba(148,163,184,0.22)' },
        border: { display: false },
        ticks: {
          color: '#64748b',
          font: { size: 11 },
          callback: (value: any) => `${Number(value).toLocaleString()} RFW`,
        },
      },
      x: {
        grid: { display: false },
        border: { color: 'rgba(148,163,184,0.35)' },
        ticks: { color: '#475569', font: { size: 11 } },
      },
    },
  };

  const exportExcel = () => {
    if (!report?.records.length) return;
    const rows = report.records.map(record => `
      <tr>
        <td>${escapeHtml(record.shipping_name || 'Guest')}</td>
        <td>${escapeHtml(record.shipping_phone || '-')}</td>
        <td>${escapeHtml(record.guest_email || record.user_email || 'N/A')}</td>
        <td>${escapeHtml(record.payment_method)}</td>
        <td>${escapeHtml(record.product_name)}${record.color ? ` (Color: ${escapeHtml(record.color)})` : ''}${record.size ? ` (Size: ${escapeHtml(record.size)})` : ''}</td>
        <td>${escapeHtml(record.order_number || `#${record.order_id}`)}</td>
        <td>${escapeHtml(record.status)}</td>
        <td>${escapeHtml(new Date(record.created_at).toLocaleString('en-GB'))}</td>
        <td>${record.quantity}</td>
        <td>${Number(record.price).toLocaleString()}</td>
        <td>${Number(record.subtotal).toLocaleString()}</td>
      </tr>`).join('');
    const html = `<html><head><meta charset="utf-8"><style>table{border-collapse:collapse;width:100%;font-family:Arial}th,td{border:1px solid #d1d5db;padding:7px;text-align:left}th{background:#1e3a8a;color:#fff}</style></head><body><h2>ZORA Sales &amp; Orders Report</h2><p>Period: ${escapeHtml(startDate)} to ${escapeHtml(endDate)}${status ? ` | Status: ${escapeHtml(status)}` : ' | All Valid Orders'}</p><table><thead><tr><th>Customer</th><th>Phone</th><th>Email</th><th>Payment</th><th>Product</th><th>Track Code</th><th>Status</th><th>Date</th><th>Qty</th><th>Unit Price (RFW)</th><th>Subtotal (RFW)</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
    const blob = new Blob([html], { type: 'application/vnd.ms-excel;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `Sales_Report_${startDate}_to_${endDate}.xls`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const exportPdf = async () => {
    if (!report?.records.length) return;
    const rows = report.records.map(record => `
      <tr><td>${escapeHtml(record.shipping_name || 'Guest')}</td><td>${escapeHtml(record.shipping_phone || '-')}</td>
      <td>${escapeHtml(record.payment_method)}</td><td>${escapeHtml(record.product_name)}</td>
      <td>${escapeHtml(record.order_number || `#${record.order_id}`)}</td><td>${escapeHtml(record.status)}</td>
      <td>${escapeHtml(new Date(record.created_at).toLocaleDateString())}</td><td>${record.quantity}</td>
      <td>${Number(record.subtotal).toLocaleString()} RFW</td></tr>`).join('');
    const reportWindow = window.open('', '_blank');
    if (!reportWindow) {
      await Swal.fire('Popup blocked', 'Allow popups to print or save this report as PDF.', 'warning');
      return;
    }
    reportWindow.document.write(`<html><head><title>ZORA Sales &amp; Orders Report</title><style>body{font-family:Arial,sans-serif;color:#111827;padding:24px}h1{color:#1e3a8a}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #d1d5db;padding:7px;text-align:left}th{background:#1e3a8a;color:#fff}@media print{body{padding:0}}</style></head><body><h1>ZORA Sales &amp; Orders Report</h1><p>Period: ${escapeHtml(startDate)} to ${escapeHtml(endDate)}${status ? ` (${escapeHtml(status)})` : ''}</p><table><thead><tr><th>Customer</th><th>Contact</th><th>Payment</th><th>Product</th><th>Track Code</th><th>Status</th><th>Date</th><th>Qty</th><th>Total (RFW)</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    reportWindow.document.close();
    reportWindow.focus();
    reportWindow.print();
  };

  const getPayPill = (method: string) => {
    const m = (method || '').toLowerCase();
    if (m.includes('momo') || m.includes('mtn') || m.includes('airtel') || m.includes('mobile')) {
      return { cls: 'pay-method-pill is-momo', icon: 'fas fa-mobile-alt' };
    }
    if (m.includes('cash') || m.includes('cod') || m.includes('delivery')) {
      return { cls: 'pay-method-pill is-cash', icon: 'fas fa-money-bill-wave' };
    }
    return { cls: 'pay-method-pill is-default', icon: 'fas fa-wallet' };
  };

  const getStatusClass = (st: string) => {
    const s = (st || '').toLowerCase();
    if (s === 'delivered') return 'rep-status-pill is-success';
    if (s === 'shipped') return 'rep-status-pill is-info';
    if (s === 'processing' || s === 'delivery requested') return 'rep-status-pill is-warning';
    if (s === 'cancelled' || s === 'declined' || s === 'failed') return 'rep-status-pill is-danger';
    return 'rep-status-pill is-neutral';
  };

  return (
    <div>
      {error && (
        <div className="alert alert-danger border-0 shadow-sm rounded-3 py-2 mb-3 d-flex justify-content-between align-items-center">
          <span><i className="fas fa-exclamation-circle me-2"></i>{error}</span>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => void loadReport(startDate, endDate, status)}>Retry</button>
        </div>
      )}

      {/* Filter & Export Form (1:1 from reports.php) */}
      <div className="admin-card p-3 mb-3">
        <form onSubmit={filterReport} className="d-flex flex-wrap align-items-end gap-3">
          <div>
            <label className="form-label small fw-bold mb-1" htmlFor="report-start-date">Start Date</label>
            <input id="report-start-date" type="date" className="form-control" value={startDate} onChange={event => setStartDate(event.target.value)} required />
          </div>
          <div>
            <label className="form-label small fw-bold mb-1" htmlFor="report-end-date">End Date</label>
            <input id="report-end-date" type="date" className="form-control" value={endDate} onChange={event => setEndDate(event.target.value)} required />
          </div>
          <div style={{ minWidth: '155px' }}>
            <label className="form-label small fw-bold mb-1" htmlFor="report-status">Status</label>
            <select id="report-status" className="form-select" value={status} onChange={event => setStatus(event.target.value)}>
              <option value="">All Statuses</option>
              {STATUS_OPTIONS.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
          </div>
          <div className="d-flex flex-wrap gap-2">
            <button type="submit" className="btn btn-sm btn-primary fw-semibold px-3" style={{ height: '34px' }} disabled={loading}>
              <i className="fas fa-filter me-1" /> Filter
            </button>
            <button type="button" className="btn btn-sm btn-success fw-semibold px-3" style={{ height: '34px' }} onClick={exportExcel} disabled={!report?.records.length}>
              <i className="fas fa-file-excel me-1" /> Export Excel
            </button>
            <button type="button" className="btn btn-sm btn-danger fw-semibold px-3" style={{ height: '34px' }} onClick={exportPdf} disabled={!report?.records.length}>
              <i className="fas fa-file-pdf me-1" /> Export PDF
            </button>
          </div>
        </form>
      </div>

      {loading && !report ? (
        <div className="text-center py-5"><span className="spinner-border text-primary" role="status" /></div>
      ) : (
        <>
          {/* 3 KPI Cards */}
          <div className="row g-3 mb-3">
            <div className="col-md-4">
              <div className="admin-card p-3 text-center h-100">
                <div className="text-muted text-uppercase fw-bold mb-1" style={{ fontSize: '.64rem', letterSpacing: '.6px' }}>Revenue (Filtered)</div>
                <div className="fw-bold text-success" style={{ fontSize: '1.22rem' }}>
                  {Number(report?.total_sales || 0).toLocaleString()} RFW
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="admin-card p-3 text-center h-100">
                <div className="text-muted text-uppercase fw-bold mb-1" style={{ fontSize: '.64rem', letterSpacing: '.6px' }}>Orders (Filtered)</div>
                <div className="fw-bold text-primary" style={{ fontSize: '1.22rem' }}>
                  {Number(report?.total_orders || 0).toLocaleString()}
                </div>
              </div>
            </div>
            <div className="col-md-4">
              <div className="admin-card p-3 text-center h-100">
                <div className="text-muted text-uppercase fw-bold mb-1" style={{ fontSize: '.64rem', letterSpacing: '.6px' }}>Active Customers (Filtered)</div>
                <div className="fw-bold text-info" style={{ fontSize: '1.22rem' }}>
                  {Number(report?.total_customers || 0).toLocaleString()}
                </div>
              </div>
            </div>
          </div>

          {/* Sales Trend Chart + Ranked Top Products (1:1 from reports.php) */}
          <div className="row g-3 mb-3">
            <div className="col-md-8">
              <div className="admin-card p-3 h-100">
                <div className="fw-bold mb-3" style={{ fontSize: '0.92rem', color: 'var(--text)' }}>
                  Sales Trend ({fmtReadableDate(startDate).replace(/,\s*\d{4}$/, '')} – {fmtReadableDate(endDate).replace(/,\s*\d{4}$/, '')})
                </div>
                {report?.sales_data.length ? (
                  <div style={{ minHeight: 220, height: 245 }}>
                    <Line data={lineData} options={lineOptions} />
                  </div>
                ) : (
                  <div className="text-center text-muted py-5">
                    <i className="fas fa-chart-bar fa-2x mb-2 opacity-50 d-block" />
                    No sales data for this period.
                  </div>
                )}
              </div>
            </div>

            <div className="col-md-4">
              <div className="admin-card p-3 h-100">
                <div className="fw-bold mb-3" style={{ fontSize: '0.92rem', color: 'var(--text)' }}>
                  Top Products (Filtered)
                </div>
                {report?.top_products.length ? (
                  <ul className="list-group list-group-flush">
                    {report.top_products.slice(0, 5).map((tp, idx) => {
                      const rank = idx + 1;
                      const icon = rank === 1 ? 'fa-crown' : rank === 2 ? 'fa-medal' : rank === 3 ? 'fa-award' : 'fa-box';
                      const color = rank === 1 ? '#d97706' : rank === 2 ? '#64748b' : rank === 3 ? '#b45309' : 'var(--text)';
                      const badgeStyle: React.CSSProperties =
                        rank === 1
                          ? { background: 'linear-gradient(45deg, #FFD700, #FFA500)', color: '#111' }
                          : rank === 2
                          ? { background: 'linear-gradient(45deg, #E2E8F0, #94A3B8)', color: '#111' }
                          : rank === 3
                          ? { background: 'linear-gradient(45deg, #CD7F32, #A0522D)', color: '#fff' }
                          : { background: 'var(--bg3)', color: 'var(--text)' };
                      return (
                        <li
                          key={`${tp.name}-${idx}`}
                          className="list-group-item bg-transparent px-2 border-0 mb-2 rounded"
                          style={
                            rank === 1
                              ? { background: 'rgba(255,215,0,0.08)', borderLeft: '3px solid #f59e0b' }
                              : undefined
                          }
                        >
                          <div className="d-flex justify-content-between align-items-center gap-2">
                            <span className="text-truncate fw-bold small" style={{ color }}>
                              <i className={`fas ${icon} me-2`}></i>
                              {tp.name}
                            </span>
                            <span className="badge rounded-pill flex-shrink-0" style={{ ...badgeStyle, fontSize: '0.68rem', padding: '5px 10px' }}>
                              {tp.sold} sold
                            </span>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                ) : (
                  <div className="text-muted small py-4 text-center">No products sold in this period.</div>
                )}
              </div>
            </div>
          </div>

          {/* Order Records Table Card (1:1 from screenshot) */}
          <div className="admin-card admin-table-card p-0 overflow-hidden" style={{ borderRadius: '14px' }}>
            <div className="rep-toolbar">
              <div className="d-flex align-items-center gap-3">
                <div className="rep-toolbar-icon">
                  <i className="fas fa-receipt"></i>
                </div>
                <div>
                  <div className="d-flex align-items-center gap-2">
                    <span className="fw-bold" style={{ fontSize: '0.92rem', color: 'var(--text)' }}>Order Records</span>
                    <span className="badge rounded-pill" style={{ background: 'var(--bg3)', color: 'var(--text2)', border: '1px solid var(--border)', fontSize: '0.66rem' }}>
                      {filteredRecords.length} {filteredRecords.length === 1 ? 'item' : 'items'}
                    </span>
                  </div>
                  <div className="text-muted" style={{ fontSize: '0.7rem' }}>
                    {fmtReadableDate(startDate)} — {fmtReadableDate(endDate)} &middot; {status || 'All Valid Orders'}
                  </div>
                </div>
              </div>

              <div className="inv-search-wrap" style={{ maxWidth: '280px' }}>
                <i className="fas fa-search inv-search-icon" aria-hidden="true"></i>
                <input
                  type="search"
                  className="inv-search-input"
                  value={search}
                  onChange={event => setSearch(event.target.value)}
                  placeholder="Search customer, product, track code..."
                />
              </div>
            </div>

            {selectedOrderIds.length > 0 && (
              <div className="bulk-action-bar d-flex align-items-center justify-content-between p-2 px-3 mx-3 mt-3 rounded-3 shadow-sm">
                <div className="d-flex align-items-center gap-2">
                  <i className="fas fa-check-square text-primary"></i>
                  <span className="fw-bold small">{selectedOrderIds.length} order(s) selected</span>
                </div>
                <div className="d-flex align-items-center gap-2">
                  <button type="button" className="btn btn-sm btn-outline-secondary rounded-pill px-3" onClick={() => setSelectedOrderIds([])}>
                    Clear
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger rounded-pill px-3"
                    disabled={deletingOrders}
                    onClick={() => void handleBulkTrashReportOrders()}
                  >
                    <i className="fas fa-trash-alt me-1"></i> {deletingOrders ? 'Moving...' : 'Delete Selected'}
                  </button>
                </div>
              </div>
            )}

            <div className="table-responsive border-0">
              <table className="table admin-table align-middle mb-0">
                <thead>
                  <tr>
                    <th style={{ width: '40px' }}>
                      <input
                        type="checkbox"
                        className="form-check-input"
                        checked={allVisibleOrdersSelected}
                        onChange={(e) => toggleAllVisibleOrders(e.target.checked)}
                        title="Select All"
                        aria-label="Select all report orders"
                      />
                    </th>
                    <th style={{ width: '48px' }}>No</th>
                    <th>Customer</th>
                    <th>Contact</th>
                    <th>Payment</th>
                    <th>Product</th>
                    <th>Track Code</th>
                    <th>Status</th>
                    <th>Date</th>
                    <th className="text-center">Qty</th>
                    <th className="text-end">Price (RFW)</th>
                    <th className="text-end">Total (RFW)</th>
                  </tr>
                </thead>
                <tbody>
                  {reportPager.paginatedItems.length ? (
                    <>
                      {reportPager.paginatedItems.map((record, index) => {
                        const custName = record.shipping_name || 'Guest';
                        const custEmail = record.guest_email || record.user_email || '';
                        const initial = custName.trim().charAt(0).toUpperCase() || 'G';
                        const dt = new Date(record.created_at);
                        const pay = getPayPill(record.payment_method);

                        return (
                          <tr key={`${record.order_id}-${index}`}>
                            <td>
                              <input
                                type="checkbox"
                                className="form-check-input"
                                checked={selectedOrderIds.includes(record.order_id)}
                                onChange={() => toggleOneOrder(record.order_id)}
                                aria-label={`Select order ${record.order_number || record.order_id}`}
                              />
                            </td>
                            <td className="text-muted">{pad2(reportPager.startIndex + index + 1)}</td>
                            <td>
                              <div className="d-flex align-items-center gap-2">
                                <div className="pay-avatar">{initial}</div>
                                <div className="min-w-0">
                                  <div className="fw-bold text-truncate" style={{ color: 'var(--text)', maxWidth: '170px' }}>{custName}</div>
                                  {custEmail && (
                                    <div className="text-muted text-truncate" style={{ maxWidth: '170px' }}>{custEmail}</div>
                                  )}
                                </div>
                              </div>
                            </td>
                            <td className="text-nowrap">
                              {record.shipping_phone ? (
                                <span><i className="fas fa-phone-alt me-1 text-muted"></i>{record.shipping_phone}</span>
                              ) : (
                                <span className="text-muted">—</span>
                              )}
                            </td>
                            <td>
                              <span className={pay.cls}>
                                <i className={pay.icon}></i> {record.payment_method}
                              </span>
                            </td>
                            <td style={{ minWidth: '175px', maxWidth: '240px' }}>
                              <div className="fw-semibold" style={{ color: 'var(--text)', whiteSpace: 'normal' }}>{record.product_name}</div>
                              {(record.color || record.size) && (
                                <div className="d-flex flex-wrap gap-1 mt-1">
                                  {record.color && <span className="rep-variant-chip">{record.color}</span>}
                                  {record.size && <span className="rep-variant-chip">{record.size}</span>}
                                </div>
                              )}
                            </td>
                            <td className="text-nowrap">
                              <span className="trash-ref-pill">{record.order_number || `#${record.order_id}`}</span>
                            </td>
                            <td>
                              <span className={getStatusClass(record.status)}>
                                <span className="status-dot"></span>
                                {record.status}
                              </span>
                            </td>
                            <td className="text-nowrap">
                              <div className="fw-bold" style={{ color: 'var(--text)' }}>
                                {dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}
                              </div>
                              <div className="text-muted">{pad2(dt.getHours())}:{pad2(dt.getMinutes())}</div>
                            </td>
                            <td className="text-center">
                              <span className="rep-qty-pill">{record.quantity}</span>
                            </td>
                            <td className="text-end text-muted text-nowrap tabular-nums">
                              {Number(record.price).toLocaleString()}
                            </td>
                            <td className="text-end fw-bold text-nowrap tabular-nums" style={{ color: 'var(--text)' }}>
                              {Number(record.subtotal).toLocaleString()} RFW
                            </td>
                          </tr>
                        );
                      })}
                      <tr className="rep-grand-total-row">
                        <td colSpan={11} className="text-end fw-bold">Grand Total:</td>
                        <td className="text-end fw-bold text-nowrap tabular-nums text-success">
                          {grandTotal.toLocaleString()} RFW
                        </td>
                      </tr>
                    </>
                  ) : (
                    <tr><td colSpan={12} className="text-center text-muted py-5">No report records match this filter.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
            <AdminPagination
              page={reportPager.page}
              pageSize={reportPager.pageSize}
              totalItems={reportPager.totalItems}
              onPageChange={reportPager.setPage}
              onPageSizeChange={reportPager.setPageSize}
            />
          </div>
        </>
      )}
    </div>
  );
}
