'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Swal from 'sweetalert2';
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

ChartJS.register(CategoryScale, LinearScale, PointElement, LineElement, Title, Tooltip, Legend, Filler);

interface DashboardStats {
  totalOrders: number;
  totalProducts: number;
  totalCustomers: number;
  totalRevenue: number;
  lowStockProducts: Array<{ id: number; name: string; price: number; stock: number; image: string }>;
  pendingDeliveries: Array<{ id: number; order_number?: string; total_amount: number; status: string; created_at: string }>;
  trashCount: number;
  recentOrders: Array<{ id: number; order_number?: string; customer_name?: string; total_amount: number; status: string; created_at: string; payment_method?: string }>;
  topSellingProducts?: Array<{ id: number; name: string; image: string; sold: number }>;
  recentCustomers?: Array<{ id: number; first_name: string; last_name: string; email: string; created_at: string }>;
  activityFeed?: Array<{ type: string; icon: string; msg: string; time: string }>;
  salesChart?: {
    labels: string[];
    data: number[];
  };
}

function timeElapsed(dateStr: string): string {
  const diffSec = Math.floor((Date.now() - new Date(dateStr).getTime()) / 1000);
  if (diffSec >= 86400) return `${Math.floor(diffSec / 86400)}d ago`;
  if (diffSec >= 3600) return `${Math.floor(diffSec / 3600)}h ago`;
  if (diffSec >= 60) return `${Math.floor(diffSec / 60)}m ago`;
  return 'Just now';
}

function statusColor(status: string): string {
  switch (status?.toLowerCase()) {
    case 'pending': return 'warning';
    case 'processing': return 'info';
    case 'shipped':
    case 'delivery requested': return 'primary';
    case 'delivered': return 'success';
    case 'cancelled':
    case 'declined':
    case 'failed': return 'danger';
    default: return 'secondary';
  }
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [selectedOrderIds, setSelectedOrderIds] = useState<number[]>([]);
  const [deletingOrders, setDeletingOrders] = useState(false);

  const loadStats = () => {
    setLoading(true);
    fetch('/api/admin/stats')
      .then(res => res.json())
      .then(data => {
        if (data.status === 'success') setStats(data.stats);
      })
      .catch(err => console.error('Failed to load stats:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadStats();
  }, []);

  const recentOrders = stats?.recentOrders || [];
  const allRecentSelected = recentOrders.length > 0 && recentOrders.every(o => selectedOrderIds.includes(o.id));
  const toggleAllRecent = (checked: boolean) => setSelectedOrderIds(checked ? recentOrders.map(o => o.id) : []);
  const toggleOneRecent = (id: number) =>
    setSelectedOrderIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

  const handleBulkTrashRecent = async () => {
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
      loadStats();
    } catch {
      Swal.fire('Error', 'Unable to move selected orders to Trash.', 'error');
    } finally {
      setDeletingOrders(false);
    }
  };

  const chartLabels = stats?.salesChart?.labels || ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'];
  const chartValues = stats?.salesChart?.data || [0, 0, 0, 0, 0, stats?.totalRevenue || 0];

  const chartData = {
    labels: chartLabels,
    datasets: [
      {
        label: 'Revenue (RFW)',
        data: chartValues,
        borderColor: '#2563eb',
        backgroundColor: (context: any) => {
          const ctx = context.chart.ctx;
          const gradient = ctx.createLinearGradient(0, 0, 0, 240);
          gradient.addColorStop(0, 'rgba(37, 99, 235, 0.28)');
          gradient.addColorStop(1, 'rgba(37, 99, 235, 0.0)');
          return gradient;
        },
        borderWidth: 2.5,
        pointBackgroundColor: '#2563eb',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 2,
        pointRadius: 4,
        pointHoverRadius: 6,
        fill: true,
        tension: 0.35,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0f172a',
        padding: 10,
        cornerRadius: 8,
        displayColors: false,
        callbacks: {
          label: (ctx: any) => `${Number(ctx.parsed.y).toLocaleString()} RFW`,
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: { color: 'rgba(148, 163, 184, 0.14)' },
        ticks: {
          font: { size: 11 },
          callback: (value: any) => Number(value).toLocaleString(),
        },
      },
      x: {
        grid: { display: false },
        ticks: { font: { size: 11 } },
      },
    },
  };

  return (
    <div>
      {/* 1-4: TOP KPIs (1:1 from legacy-php-new/admin/index.php) */}
      <div className="row g-3 mb-3">
        <div className="col-6 col-md-3">
          <div className="kpi-card">
            <div className="kpi-icon primary"><i className="fas fa-box"></i></div>
            <div>
              <div className="kpi-value tabular-nums">{loading ? '—' : (stats?.totalProducts ?? 0).toLocaleString()}</div>
              <div className="kpi-label">Total Products</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="kpi-card">
            <div className="kpi-icon accent"><i className="fas fa-shopping-cart"></i></div>
            <div>
              <div className="kpi-value tabular-nums">{loading ? '—' : (stats?.totalOrders ?? 0).toLocaleString()}</div>
              <div className="kpi-label">Total Orders</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="kpi-card">
            <div className="kpi-icon success"><i className="fas fa-users"></i></div>
            <div>
              <div className="kpi-value tabular-nums">{loading ? '—' : (stats?.totalCustomers ?? 0).toLocaleString()}</div>
              <div className="kpi-label">Total Customers</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-md-3">
          <div className="kpi-card">
            <div className="kpi-icon info"><i className="fas fa-money-bill-wave"></i></div>
            <div>
              <div className="kpi-value tabular-nums">{loading ? '—' : Math.round(stats?.totalRevenue ?? 0).toLocaleString()}</div>
              <div className="kpi-label">Total Revenue (RFW)</div>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 2: REVENUE ANALYTICS & QUICK ACTIONS */}
      <div className="row g-3 mb-3">
        <div className="col-lg-8">
          <div className="dashboard-card">
            <div className="section-head">Revenue Analytics</div>
            <div style={{ height: '225px', width: '100%', position: 'relative' }}>
              <Line data={chartData} options={chartOptions} />
            </div>
          </div>
        </div>
        <div className="col-lg-4">
          <div className="dashboard-card">
            <div className="section-head">Quick Actions</div>
            <div className="row g-2 pt-1">
              <div className="col-6">
                <Link href="/admin/products" className="quick-action-btn">
                  <i className="fas fa-plus-circle"></i>
                  <span>Add Product</span>
                </Link>
              </div>
              <div className="col-6">
                <Link href="/admin/categories" className="quick-action-btn">
                  <i className="fas fa-tags"></i>
                  <span>Add Category</span>
                </Link>
              </div>
              <div className="col-6 mt-3">
                <Link href="/admin/orders" className="quick-action-btn position-relative" style={{ overflow: 'visible' }}>
                  <span
                    className="position-absolute top-0 start-50 translate-middle badge rounded-pill bg-primary shadow-sm"
                    style={{ fontSize: '0.62rem', padding: '3px 7px', zIndex: 2 }}
                  >
                    {(stats?.totalOrders ?? 0).toLocaleString()} Orders
                  </span>
                  <i className="fas fa-shopping-cart"></i>
                  <span>View Orders</span>
                </Link>
              </div>
              <div className="col-6 mt-3">
                <Link href="/admin/trash" className="quick-action-btn position-relative" style={{ overflow: 'visible' }}>
                  <span
                    className="position-absolute top-0 start-50 translate-middle badge rounded-pill bg-danger shadow-sm"
                    style={{ fontSize: '0.62rem', padding: '3px 7px', zIndex: 2 }}
                  >
                    {(stats?.trashCount ?? 0).toLocaleString()} Deleted
                  </span>
                  <i className="fas fa-trash-alt"></i>
                  <span>Trash</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 3: RECENT ORDERS & ACTIVITY FEED */}
      <div className="row g-3 mb-3">
        <div className="col-lg-8">
          <div className="dashboard-card">
            <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3 flex-wrap gap-2">
              <div className="section-head border-0 mb-0 pb-0">Recent Orders</div>
              <div className="d-flex align-items-center gap-2">
                <Link
                  href="/admin/orders"
                  className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-1 rounded-pill px-3"
                  style={{ fontSize: '0.75rem' }}
                >
                  <i className="fas fa-shopping-cart"></i> Orders
                  <span className="badge bg-primary text-white rounded-pill ms-1">{(stats?.totalOrders ?? 0).toLocaleString()}</span>
                </Link>
                <Link
                  href="/admin/trash"
                  className="btn btn-sm btn-outline-danger d-inline-flex align-items-center gap-1 rounded-pill px-3"
                  style={{ fontSize: '0.75rem' }}
                >
                  <i className="fas fa-trash-alt"></i> Trash
                  <span className="badge bg-danger text-white rounded-pill ms-1">{(stats?.trashCount ?? 0).toLocaleString()}</span>
                </Link>
              </div>
            </div>

            {selectedOrderIds.length > 0 && (
              <div className="bulk-action-bar d-flex align-items-center justify-content-between p-2 px-3 mb-2 rounded-3 shadow-sm">
                <span className="fw-bold small">{selectedOrderIds.length} order(s) selected</span>
                <div className="d-flex align-items-center gap-2">
                  <button type="button" className="btn btn-sm btn-outline-secondary rounded-pill px-3" onClick={() => setSelectedOrderIds([])}>
                    Clear
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger rounded-pill px-3"
                    disabled={deletingOrders}
                    onClick={() => void handleBulkTrashRecent()}
                  >
                    <i className="fas fa-trash-alt me-1"></i> {deletingOrders ? 'Moving...' : 'Delete Selected'}
                  </button>
                </div>
              </div>
            )}

            <div className="dash-table-wrap">
              <table className="table dash-table align-middle mb-0">
                <thead>
                  <tr>
                    <th style={{ width: '38px' }}>
                      <input
                        type="checkbox"
                        className="form-check-input"
                        checked={allRecentSelected}
                        onChange={(e) => toggleAllRecent(e.target.checked)}
                        title="Select All"
                        aria-label="Select all recent orders"
                      />
                    </th>
                    <th style={{ width: '52px' }}>No</th>
                    <th>Order ID</th>
                    <th>Date</th>
                    <th className="text-end">Amount</th>
                    <th className="text-center">Status</th>
                  </tr>
                </thead>
                <tbody>
                  {stats?.recentOrders && stats.recentOrders.length > 0 ? (
                    stats.recentOrders.map((order, idx) => {
                      const code = (order.order_number || `ORD-${String(order.id).padStart(4, '0')}`).replace(/^#/, '');
                      const col = statusColor(order.status);
                      return (
                        <tr key={order.id}>
                          <td>
                            <input
                              type="checkbox"
                              className="form-check-input"
                              checked={selectedOrderIds.includes(order.id)}
                              onChange={() => toggleOneRecent(order.id)}
                              aria-label={`Select order ${code}`}
                            />
                          </td>
                          <td><span className="dash-no-pill">{String(idx + 1).padStart(2, '0')}</span></td>
                          <td>
                            <Link href={`/admin/orders?order_id=${order.id}`} className="dash-order-chip">
                              #{code}
                            </Link>
                          </td>
                          <td className="text-muted text-nowrap" style={{ fontSize: '0.78rem' }}>
                            <i className="far fa-calendar-alt me-1 opacity-75"></i>
                            {new Date(order.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </td>
                          <td className="text-end fw-bold tabular-nums text-nowrap" style={{ color: '#059669' }}>
                            {Math.round(order.total_amount).toLocaleString()} <span className="text-muted fw-normal" style={{ fontSize: '0.7rem' }}>FRW</span>
                          </td>
                          <td className="text-center">
                            <span className={`dash-status-pill bg-${col} bg-opacity-10 text-${col} border border-${col} border-opacity-25`}>
                              <span className="dash-status-dot"></span>
                              {order.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr><td colSpan={6} className="text-center py-4 text-muted">No orders found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="dashboard-card">
            <div className="section-head">Activity Feed</div>
            {stats?.activityFeed && stats.activityFeed.length > 0 ? (
              stats.activityFeed.map((n, idx) => (
                <div key={idx} className="list-item">
                  <div
                    style={{
                      width: '32px',
                      height: '32px',
                      borderRadius: '50%',
                      background: 'var(--bg3)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      flexShrink: 0,
                    }}
                  >
                    <i className={n.icon}></i>
                  </div>
                  <div className="list-info">
                    <div className="list-title fw-normal" style={{ color: 'var(--text)' }}>{n.msg}</div>
                    <div className="list-sub"><i className="far fa-clock me-1"></i>{timeElapsed(n.time)}</div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-4 text-muted">
                <i className="fas fa-bell-slash fa-2x mb-2 opacity-50"></i>
                <div>No recent activity</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ROW 4: TOP SELLING, LOW STOCK & PENDING DELIVERIES */}
      <div className="row g-3 mb-3">
        <div className="col-lg-4">
          <div className="dashboard-card">
            <div className="section-head">Top Selling Products</div>
            {stats?.topSellingProducts && stats.topSellingProducts.length > 0 ? (
              stats.topSellingProducts.map(p => (
                <div key={p.id} className="list-item">
                  <img
                    src={p.image?.startsWith('http') || p.image?.startsWith('/') ? p.image : `/uploads/${p.image}`}
                    onError={e => { (e.currentTarget as HTMLImageElement).src = '/uploads/logo.png'; }}
                    className="list-img"
                    alt={p.name}
                  />
                  <div className="list-info">
                    <div className="list-title text-truncate">{p.name}</div>
                    <div className="list-sub fw-bold" style={{ color: 'var(--accent)' }}>{p.sold} units sold</div>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-muted text-center py-3 mb-0">Not enough data.</p>
            )}
          </div>
        </div>

        <div className="col-lg-4">
          <div className="dashboard-card">
            <div className="section-head">Low Stock Alerts</div>
            {stats?.lowStockProducts && stats.lowStockProducts.length > 0 ? (
              stats.lowStockProducts.map(p => (
                <div key={p.id} className="list-item">
                  <img
                    src={p.image?.startsWith('http') || p.image?.startsWith('/') ? p.image : `/uploads/${p.image}`}
                    onError={e => { (e.currentTarget as HTMLImageElement).src = '/uploads/logo.png'; }}
                    className="list-img"
                    alt={p.name}
                  />
                  <div className="list-info">
                    <div className="list-title text-truncate">{p.name}</div>
                    <div className="list-sub text-danger fw-bold">
                      <i className="fas fa-exclamation-triangle me-1"></i> Only {p.stock} left
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-4 text-muted">
                <i className="fas fa-check-circle fa-2x text-success mb-2"></i>
                <div>Stock levels are good!</div>
              </div>
            )}
          </div>
        </div>

        <div className="col-lg-4">
          <div className="dashboard-card">
            <div className="section-head">Pending Deliveries</div>
            {stats?.pendingDeliveries && stats.pendingDeliveries.length > 0 ? (
              stats.pendingDeliveries.map(o => {
                const col = statusColor(o.status);
                return (
                  <div key={o.id} className="list-item">
                    <div
                      style={{
                        width: '38px',
                        height: '38px',
                        borderRadius: '8px',
                        background: 'rgba(37, 99, 235, 0.1)',
                        color: 'var(--accent)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.1rem',
                        flexShrink: 0,
                      }}
                    >
                      <i className="fas fa-truck"></i>
                    </div>
                    <div className="list-info">
                      <div className="list-title">Order {o.order_number || `#${o.id}`}</div>
                      <div className="list-sub">
                        {new Date(o.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} &bull;{' '}
                        <span className={`text-${col} fw-bold`}>{o.status}</span>
                      </div>
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="text-center py-4 text-muted">
                <i className="fas fa-box-open fa-2x mb-2 opacity-50"></i>
                <div>No pending deliveries.</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ROW 5: RECENT CUSTOMERS */}
      <div className="row g-3 mb-3">
        <div className="col-12">
          <div className="dashboard-card">
            <div className="d-flex justify-content-between align-items-center border-bottom pb-2 mb-3">
              <div className="section-head border-0 mb-0 pb-0">Recent Customers</div>
              <Link href="/admin/customers" className="btn btn-sm btn-outline-primary" style={{ fontSize: '0.75rem' }}>
                View All
              </Link>
            </div>
            {selectedOrderIds.length > 0 && (
              <div className="bulk-action-bar d-flex align-items-center justify-content-between p-2 px-3 mb-2 rounded-3 shadow-sm">
                <span className="fw-bold small">{selectedOrderIds.length} order(s) selected</span>
                <div className="d-flex align-items-center gap-2">
                  <button type="button" className="btn btn-sm btn-outline-secondary rounded-pill px-3" onClick={() => setSelectedOrderIds([])}>
                    Clear
                  </button>
                  <button
                    type="button"
                    className="btn btn-sm btn-danger rounded-pill px-3"
                    disabled={deletingOrders}
                    onClick={() => void handleBulkTrashRecent()}
                  >
                    <i className="fas fa-trash-alt me-1"></i> {deletingOrders ? 'Moving...' : 'Delete Selected'}
                  </button>
                </div>
              </div>
            )}

            <div className="dash-table-wrap">
              <table className="table dash-table align-middle mb-0">
                <thead>
                  <tr>
                    <th style={{ width: '38px' }}>
                      <input
                        type="checkbox"
                        className="form-check-input"
                        checked={allRecentSelected}
                        onChange={(e) => toggleAllRecent(e.target.checked)}
                        title="Select All"
                        aria-label="Select all recent orders"
                      />
                    </th>
                    <th style={{ width: '52px' }}>No</th>
                    <th>Customer</th>
                    <th>Email</th>
                    <th className="text-end">Joined</th>
                  </tr>
                </thead>
                <tbody>
                  {stats?.recentCustomers && stats.recentCustomers.length > 0 ? (
                    stats.recentCustomers.map((c, idx) => {
                      const fullName = `${c.first_name || ''} ${c.last_name || ''}`.trim() || 'User';
                      return (
                        <tr key={c.id}>
                          <td><span className="dash-no-pill">{String(idx + 1).padStart(2, '0')}</span></td>
                          <td>
                            <div className="d-flex align-items-center gap-2">
                              <span className="dash-cust-avatar">{fullName[0].toUpperCase()}</span>
                              <span className="fw-semibold text-nowrap" style={{ color: 'var(--text)' }}>{fullName}</span>
                            </div>
                          </td>
                          <td className="text-muted" style={{ fontSize: '0.78rem' }}>{c.email}</td>
                          <td className="text-end text-muted text-nowrap" style={{ fontSize: '0.78rem' }}>
                            <i className="far fa-clock me-1 opacity-75"></i>
                            {new Date(c.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr><td colSpan={4} className="text-center py-4 text-muted">No customers found.</td></tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
