'use client';

import React, { FormEvent, useCallback, useEffect, useMemo, useState } from 'react';
import {
  Chart as ChartJS,
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  BarElement,
  Title,
  Tooltip,
  Legend,
  Filler,
} from 'chart.js';
import { Line, Bar } from 'react-chartjs-2';
import Swal from 'sweetalert2';

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, BarElement, Title, Tooltip, Legend, Filler);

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
  const data = await response.json();
  if (!response.ok || data.status !== 'success') {
    throw new Error(data.message || 'The request could not be completed.');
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
    const data = await parseResponse(await fetch(`/api/admin/reports?${params}`));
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

  const lineData = {
    labels: report?.sales_data.map(item => item.label) || [],
    datasets: [{
      label: 'Revenue (RWF)',
      data: report?.sales_data.map(item => item.sales) || [],
      borderColor: '#2563eb',
      backgroundColor: 'rgba(37, 99, 235, 0.1)',
      borderWidth: 3,
      pointBackgroundColor: '#1d4ed8',
      pointBorderColor: '#ffffff',
      pointRadius: 4,
      fill: true,
      tension: 0.35,
    }],
  };

  const barData = {
    labels: report?.top_products.map(product => product.name) || [],
    datasets: [{
      label: 'Units Sold',
      data: report?.top_products.map(product => product.sold) || [],
      backgroundColor: 'rgba(37, 99, 235, 0.85)',
      borderRadius: 8,
    }],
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
    const html = `<html><head><meta charset="utf-8"><style>table{border-collapse:collapse;width:100%;font-family:Arial}th,td{border:1px solid #d1d5db;padding:7px;text-align:left}th{background:#1e3a8a;color:#fff}</style></head><body><h2>ZORA Sales &amp; Orders Report</h2><p>Period: ${escapeHtml(startDate)} to ${escapeHtml(endDate)}${status ? ` | Status: ${escapeHtml(status)}` : ' | All Valid Orders'}</p><table><thead><tr><th>Customer</th><th>Phone</th><th>Email</th><th>Payment</th><th>Product</th><th>Track Code</th><th>Status</th><th>Date</th><th>Qty</th><th>Unit Price (RWF)</th><th>Subtotal (RWF)</th></tr></thead><tbody>${rows}</tbody></table></body></html>`;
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
      <td>${Number(record.subtotal).toLocaleString()} RWF</td></tr>`).join('');
    const reportWindow = window.open('', '_blank');
    if (!reportWindow) {
      await Swal.fire('Popup blocked', 'Allow popups to print or save this report as PDF.', 'warning');
      return;
    }
    reportWindow.document.write(`<html><head><title>ZORA Sales &amp; Orders Report</title><style>body{font-family:Arial,sans-serif;color:#111827;padding:24px}h1{color:#1e3a8a}table{border-collapse:collapse;width:100%;font-size:12px}th,td{border:1px solid #d1d5db;padding:7px;text-align:left}th{background:#1e3a8a;color:#fff} @media print{body{padding:0}}</style></head><body><h1>ZORA Sales &amp; Orders Report</h1><p>Period: ${escapeHtml(startDate)} to ${escapeHtml(endDate)}${status ? ` (${escapeHtml(status)})` : ''}</p><table><thead><tr><th>Customer</th><th>Contact</th><th>Payment</th><th>Product</th><th>Track Code</th><th>Status</th><th>Date</th><th>Qty</th><th>Total (RWF)</th></tr></thead><tbody>${rows}</tbody></table></body></html>`);
    reportWindow.document.close();
    reportWindow.focus();
    reportWindow.print();
  };

  return (
    <div>
      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}

      <div className="admin-card p-3 mb-3">
        <form onSubmit={filterReport} className="d-flex flex-wrap align-items-end gap-3">
          <div>
            <label className="form-label small fw-bold" htmlFor="report-start-date">Start Date</label>
            <input id="report-start-date" type="date" className="form-control" value={startDate} onChange={event => setStartDate(event.target.value)} required />
          </div>
          <div>
            <label className="form-label small fw-bold" htmlFor="report-end-date">End Date</label>
            <input id="report-end-date" type="date" className="form-control" value={endDate} onChange={event => setEndDate(event.target.value)} required />
          </div>
          <div>
            <label className="form-label small fw-bold" htmlFor="report-status">Status</label>
            <select id="report-status" className="form-select" value={status} onChange={event => setStatus(event.target.value)}>
              <option value="">All Statuses</option>
              {STATUS_OPTIONS.map(option => <option key={option} value={option}>{option}</option>)}
            </select>
          </div>
          <button type="submit" className="btn btn-primary" disabled={loading}><i className="fas fa-filter me-2" />Filter</button>
          <button type="button" className="btn btn-success" onClick={exportExcel} disabled={!report?.records.length}><i className="fas fa-file-excel me-2" />Export Excel</button>
          <button type="button" className="btn btn-danger" onClick={exportPdf} disabled={!report?.records.length}><i className="fas fa-file-pdf me-2" />Export PDF</button>
        </form>
      </div>

      {loading && !report ? (
        <div className="text-center py-5"><span className="spinner-border text-primary" role="status" /></div>
      ) : (
        <>
          <div className="row g-3 mb-3">
            {[
              { label: 'Revenue (Filtered)', value: `${Number(report?.total_sales || 0).toLocaleString()} RWF`, icon: 'fa-money-bill-wave', color: 'text-success' },
              { label: 'Orders (Filtered)', value: Number(report?.total_orders || 0).toLocaleString(), icon: 'fa-shopping-cart', color: 'text-primary' },
              { label: 'Active Customers (Filtered)', value: Number(report?.total_customers || 0).toLocaleString(), icon: 'fa-users', color: 'text-info' },
            ].map(metric => (
              <div className="col-md-4" key={metric.label}>
                <div className="admin-card p-3 text-center h-100">
                  <div className="text-muted text-uppercase fw-bold mb-1" style={{ fontSize: '.68rem', letterSpacing: '.7px' }}>{metric.label}</div>
                  <div className={`fw-bold ${metric.color}`} style={{ fontSize: '1.25rem' }}><i className={`fas ${metric.icon} me-2`} />{metric.value}</div>
                </div>
              </div>
            ))}
          </div>

          <div className="row g-3">
            <div className="col-md-8">
              <div className="admin-card p-3 h-100">
                <h5 className="fw-bold mb-3">Sales Trend ({startDate} – {endDate})</h5>
                {report?.sales_data.length ? (
                  <div style={{ minHeight: 230, height: 270 }}><Line data={lineData} options={{ responsive: true, maintainAspectRatio: false }} /></div>
                ) : <div className="text-center text-muted py-5"><i className="fas fa-chart-bar fa-2x mb-2 opacity-50" /><br />No sales data for this period.</div>}
              </div>
            </div>
            <div className="col-md-4">
              <div className="admin-card p-3 h-100">
                <h5 className="fw-bold mb-3">Top Products (Filtered)</h5>
                {report?.top_products.length ? (
                  <div style={{ minHeight: 230, height: 270 }}><Bar data={barData} options={{ responsive: true, maintainAspectRatio: false, indexAxis: 'y' }} /></div>
                ) : <div className="text-center text-muted py-5">No products sold in this period.</div>}
              </div>
            </div>
          </div>

          <div className="admin-card admin-table-card p-0 overflow-hidden mt-4">
            <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 p-3 border-bottom" style={{ borderColor: 'var(--border)' }}>
              <div>
                <h5 className="mb-0 fw-bold">Order Records <span className="badge bg-light text-dark border rounded-pill ms-1">{filteredRecords.length} items</span></h5>
                <small className="text-muted">{startDate} – {endDate}{status ? ` · ${status}` : ' · All Valid Orders'}</small>
              </div>
              <div className="input-group" style={{ maxWidth: 360 }}>
                <span className="input-group-text bg-transparent border-end-0"><i className="fas fa-search" /></span>
                <input className="form-control border-start-0" value={search} onChange={event => setSearch(event.target.value)} placeholder="Search customer, product, track code..." />
              </div>
            </div>
            <div className="table-responsive border-0">
              <table className="table admin-table align-middle mb-0">
                <thead>
                  <tr><th>No</th><th>Customer</th><th>Contact</th><th>Payment</th><th>Product</th><th>Track Code</th><th>Status</th><th>Date</th><th className="text-end">Qty</th><th className="text-end">Price (RWF)</th><th className="text-end">Total (RWF)</th></tr>
                </thead>
                <tbody>
                  {filteredRecords.length ? filteredRecords.map((record, index) => (
                    <tr key={`${record.order_id}-${index}`}>
                      <td className="text-muted fw-semibold">{String(index + 1).padStart(2, '0')}</td>
                      <td className="fw-semibold">{record.shipping_name || 'Guest'}<small className="d-block text-muted">{record.guest_email || record.user_email || ''}</small></td>
                      <td>{record.shipping_phone || '—'}</td>
                      <td>{record.payment_method}</td>
                      <td>{record.product_name}{(record.color || record.size) && <small className="d-block text-muted">{[record.color && `Color: ${record.color}`, record.size && `Size: ${record.size}`].filter(Boolean).join(' · ')}</small>}</td>
                      <td className="fw-bold text-primary font-monospace">{record.order_number || `#${record.order_id}`}</td>
                      <td><span className="badge bg-light text-dark border">{record.status}</span></td>
                      <td className="text-muted small">{new Date(record.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit' })}</td>
                      <td className="text-end">{record.quantity}</td>
                      <td className="text-end">{Number(record.price).toLocaleString()}</td>
                      <td className="text-end fw-bold">{Number(record.subtotal).toLocaleString()}</td>
                    </tr>
                  )) : <tr><td colSpan={11} className="text-center text-muted py-5">No report records match this filter.</td></tr>}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
