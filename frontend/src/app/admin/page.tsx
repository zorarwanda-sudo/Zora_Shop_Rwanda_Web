'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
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
import { Order, Product } from '@/types';

// Register Chart.js modules
ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
  Tooltip,
  Legend,
  Filler
);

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
  try {
    const d = new Date(dateStr);
    const now = new Date();
    const diffMs = now.getTime() - d.getTime();
    const diffSec = Math.floor(diffMs / 1000);
    const diffMin = Math.floor(diffSec / 60);
    const diffHour = Math.floor(diffMin / 60);
    const diffDay = Math.floor(diffHour / 24);

    if (diffDay > 0) return `${diffDay}d ago`;
    if (diffHour > 0) return `${diffHour}h ago`;
    if (diffMin > 0) return `${diffMin}m ago`;
    return 'Just now';
  } catch {
    return 'Recently';
  }
}

function statusBadgeClass(status: string): string {
  switch (status?.toLowerCase()) {
    case 'pending':
      return 'bg-warning text-dark';
    case 'processing':
      return 'bg-info text-white';
    case 'shipped':
    case 'delivery requested':
      return 'bg-primary text-white';
    case 'delivered':
      return 'bg-success text-white';
    case 'cancelled':
    case 'declined':
    case 'failed':
      return 'bg-danger text-white';
    default:
      return 'bg-secondary text-white';
  }
}

export default function AdminDashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/stats')
      .then((res) => res.json())
      .then((data) => {
        if (data.status === 'success') {
          setStats(data.stats);
        }
      })
      .catch((err) => console.error('Failed to load stats:', err))
      .finally(() => setLoading(false));
  }, []);

  const chartLabels = stats?.salesChart?.labels || ['Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'];
  const chartValues = stats?.salesChart?.data || [142000, 198000, 265000, 340000, 420000, stats?.totalRevenue || 512000];

  const chartData = {
    labels: chartLabels,
    datasets: [
      {
        label: 'Revenue (FRW)',
        data: chartValues,
        borderColor: '#012a5e',
        backgroundColor: (context: any) => {
          const ctx = context.chart.ctx;
          const gradient = ctx.createLinearGradient(0, 0, 0, 300);
          gradient.addColorStop(0, 'rgba(1, 42, 94, 0.4)');
          gradient.addColorStop(1, 'rgba(1, 42, 94, 0.0)');
          return gradient;
        },
        borderWidth: 3,
        pointBackgroundColor: '#fb7c00',
        pointBorderColor: '#ffffff',
        pointBorderWidth: 2,
        pointRadius: 5,
        pointHoverRadius: 7,
        fill: true,
        tension: 0.4,
      },
    ],
  };

  const chartOptions = {
    responsive: true,
    maintainAspectRatio: false,
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#012a5e',
        titleFont: { family: "'DM Sans', sans-serif", size: 13 },
        bodyFont: { family: "'DM Sans', sans-serif", size: 14, weight: 'bold' as const },
        padding: 12,
        cornerRadius: 8,
        displayColors: false,
        callbacks: {
          label: function (context: any) {
            return Number(context.parsed.y).toLocaleString() + ' FRW';
          },
        },
      },
    },
    scales: {
      y: {
        beginAtZero: true,
        grid: { color: 'rgba(0, 0, 0, 0.05)' },
        ticks: {
          font: { family: "'DM Sans', sans-serif" },
          callback: function (value: any) {
            return Number(value).toLocaleString() + ' FRW';
          },
        },
      },
      x: {
        grid: { display: false },
        ticks: { font: { family: "'DM Sans', sans-serif" } },
      },
    },
  };

  const todayStr = new Intl.DateTimeFormat('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  }).format(new Date());

  return (

    <div className="admin-page-container">
      {/* HEADER */}
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <div>
          <h2 className="admin-page-title m-0" style={{ fontFamily: "'Playfair Display', serif", color: 'var(--primary)', fontWeight: 700 }}>
            Dashboard Overview
          </h2>
          <small className="text-muted">Welcome to ZORA administration and store performance dashboard.</small>
        </div>
        <span className="text-muted" style={{ fontSize: '0.85rem' }}>
          <i className="fas fa-calendar-alt me-1 text-accent"></i> {todayStr}
        </span>
      </div>

      {/* 1-4: TOP KPIS */}
      <div className="row g-4 mb-4">
        {/* Products */}
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="kpi-card" style={{ borderBottom: '4px solid var(--primary)' }}>
            <div className="kpi-icon primary" style={{ background: 'rgba(1, 42, 94, 0.1)', color: '#012a5e' }}>
              <i className="fas fa-box"></i>
            </div>
            <div>
              <div className="kpi-value" style={{ fontFamily: "'Playfair Display', serif", fontSize: '2rem', fontWeight: 700, color: 'var(--primary)' }}>
                {loading ? '...' : (stats?.totalProducts ?? 0).toLocaleString()}
              </div>
              <div className="kpi-label">TOTAL PRODUCTS</div>
            </div>
          </div>
        </div>

        {/* Orders */}
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="kpi-card" style={{ borderBottom: '4px solid var(--accent)' }}>
            <div className="kpi-icon accent" style={{ background: 'rgba(251, 124, 0, 0.1)', color: 'var(--accent)' }}>
              <i className="fas fa-shopping-cart"></i>
            </div>
            <div>
              <div className="kpi-value" style={{ fontFamily: "'Playfair Display', serif", fontSize: '2rem', fontWeight: 700, color: 'var(--primary)' }}>
                {loading ? '...' : (stats?.totalOrders ?? 0).toLocaleString()}
              </div>
              <div className="kpi-label">TOTAL ORDERS</div>
            </div>
          </div>
        </div>

        {/* Customers */}
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="kpi-card" style={{ borderBottom: '4px solid #4caf7d' }}>
            <div className="kpi-icon success" style={{ background: 'rgba(76, 175, 125, 0.1)', color: '#4caf7d' }}>
              <i className="fas fa-users"></i>
            </div>
            <div>
              <div className="kpi-value" style={{ fontFamily: "'Playfair Display', serif", fontSize: '2rem', fontWeight: 700, color: 'var(--primary)' }}>
                {loading ? '...' : (stats?.totalCustomers ?? 0).toLocaleString()}
              </div>
              <div className="kpi-label">TOTAL CUSTOMERS</div>
            </div>
          </div>
        </div>

        {/* Revenue */}
        <div className="col-12 col-sm-6 col-xl-3">
          <div className="kpi-card" style={{ borderBottom: '4px solid #17a2b8' }}>
            <div className="kpi-icon info" style={{ background: 'rgba(23, 162, 184, 0.1)', color: '#17a2b8' }}>
              <i className="fas fa-money-bill-wave"></i>
            </div>
            <div>
              <div className="kpi-value" style={{ fontFamily: "'Playfair Display', serif", fontSize: '1.8rem', fontWeight: 700, color: 'var(--primary)' }}>
                {loading ? '...' : (stats?.totalRevenue ?? 0).toLocaleString()}{' '}
                <span style={{ fontSize: '0.9rem', color: 'var(--text3)', fontWeight: 600 }}>FRW</span>
              </div>
              <div className="kpi-label">TOTAL REVENUE</div>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 2: REVENUE ANALYTICS & QUICK ACTIONS */}
      <div className="row g-4 mb-4">
        {/* Sales Chart */}
        <div className="col-lg-8">
          <div className="dashboard-card">
            <div className="section-head d-flex justify-content-between align-items-center">
              <span>Revenue Analytics</span>
              <span className="badge bg-light text-primary border" style={{ fontSize: '0.72rem' }}>Monthly Performance</span>
            </div>
            <div style={{ height: '280px', width: '100%', position: 'relative' }}>
              <Line data={chartData} options={chartOptions} />
            </div>
          </div>
        </div>

        {/* Quick Actions */}
        <div className="col-lg-4">
          <div className="dashboard-card">
            <div className="section-head">Quick Actions</div>
            <div className="row g-3">
              <div className="col-6">
                <Link href="/admin/products/add" className="quick-action-btn">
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
              <div className="col-6">
                <Link href="/admin/orders" className="quick-action-btn">
                  <i className="fas fa-eye"></i>
                  <span>View Orders</span>
                </Link>
              </div>
              <div className="col-6">
                <Link href="/admin/settings" className="quick-action-btn">
                  <i className="fas fa-cog"></i>
                  <span>Settings</span>
                </Link>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* ROW 3: RECENT ORDERS & ACTIVITY FEED */}
      <div className="row g-4 mb-4">
        {/* Recent Orders */}
        <div className="col-lg-8">
          <div className="dashboard-card">
            <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
              <div className="section-head m-0 p-0 border-0">Recent Orders</div>
              <Link href="/admin/orders" className="btn btn-sm btn-outline-primary" style={{ fontSize: '0.75rem', borderRadius: '6px' }}>
                View All
              </Link>
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="text-uppercase text-muted" style={{ fontSize: '0.7rem', letterSpacing: '1px' }}>
                  <tr>
                    <th>Order ID</th>
                    <th>Customer</th>
                    <th>Date</th>
                    <th>Amount</th>
                    <th>Status</th>
                  </tr>
                </thead>
                <tbody>
                  {stats?.recentOrders && stats.recentOrders.length > 0 ? (
                    stats.recentOrders.map((order) => {
                      const displayId = order.order_number || `ORD-${String(order.id).padStart(4, '0')}`;
                      return (
                        <tr key={order.id}>
                          <td className="fw-bold" style={{ color: 'var(--primary)' }}>
                            <Link href="/admin/orders" className="text-decoration-none" style={{ color: 'var(--primary)' }}>
                              #{displayId}
                            </Link>
                          </td>
                          <td style={{ fontSize: '0.85rem' }}>{order.customer_name || 'Customer'}</td>
                          <td style={{ fontSize: '0.85rem', color: 'var(--text3)' }}>
                            {new Date(order.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                          </td>
                          <td className="fw-bold" style={{ color: 'var(--accent)' }}>
                            {Number(order.total_amount).toLocaleString()} FRW
                          </td>
                          <td>
                            <span className={`badge rounded-pill px-2 py-1 ${statusBadgeClass(order.status)}`} style={{ fontSize: '0.72rem' }}>
                              {order.status}
                            </span>
                          </td>
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={5} className="text-center py-4 text-muted">
                        No orders recorded yet.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>

        {/* Activity Feed */}
        <div className="col-lg-4">
          <div className="dashboard-card">
            <div className="section-head">Activity Feed</div>
            {stats?.activityFeed && stats.activityFeed.length > 0 ? (
              <div className="d-flex flex-column">
                {stats.activityFeed.map((item, idx) => (
                  <div key={idx} className="list-item">
                    <div
                      style={{
                        width: '34px',
                        height: '34px',
                        borderRadius: '50%',
                        background: 'var(--bg3)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        flexShrink: 0,
                      }}
                    >
                      <i className={item.icon} style={{ fontSize: '0.85rem' }}></i>
                    </div>
                    <div className="list-info">
                      <div className="list-title fw-normal" style={{ color: 'var(--text)', fontSize: '0.82rem' }}>
                        {item.msg}
                      </div>
                      <div className="list-sub" style={{ fontSize: '0.7rem' }}>
                        <i className="far fa-clock me-1"></i>
                        {timeElapsed(item.time)}
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            ) : (
              <div className="text-center py-4 text-muted">
                <i className="fas fa-bell-slash fa-2x mb-2" style={{ opacity: 0.5 }}></i>
                <div>No recent activity</div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ROW 4: TOP SELLING, LOW STOCK & PENDING DELIVERIES */}
      <div className="row g-4 mb-4">
        {/* Top Selling Products */}
        <div className="col-lg-4">
          <div className="dashboard-card">
            <div className="section-head">Top Selling Products</div>
            {stats?.topSellingProducts && stats.topSellingProducts.length > 0 ? (
              stats.topSellingProducts.map((p) => (
                <div key={p.id} className="list-item">
                  <img
                    src={`/uploads/${p.image}`}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/uploads/default_product.jpg';
                    }}
                    className="list-img"
                    alt={p.name}
                  />
                  <div className="list-info">
                    <div className="list-title text-truncate" style={{ maxWidth: '160px' }}>
                      {p.name}
                    </div>
                    <div className="list-sub fw-bold" style={{ color: 'var(--accent)' }}>
                      {p.sold} units sold
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <p className="text-muted text-center py-3">Not enough data yet.</p>
            )}
          </div>
        </div>

        {/* Low Stock Alerts */}
        <div className="col-lg-4">
          <div className="dashboard-card">
            <div className="section-head">Low Stock Alerts</div>
            {stats?.lowStockProducts && stats.lowStockProducts.length > 0 ? (
              stats.lowStockProducts.map((p) => (
                <div key={p.id} className="list-item">
                  <img
                    src={`/uploads/${p.image}`}
                    onError={(e) => {
                      (e.target as HTMLImageElement).src = '/uploads/default_product.jpg';
                    }}
                    className="list-img"
                    alt={p.name}
                  />
                  <div className="list-info">
                    <div className="list-title text-truncate" style={{ maxWidth: '160px' }}>
                      {p.name}
                    </div>
                    <div className="list-sub text-danger fw-bold">
                      <i className="fas fa-exclamation-triangle me-1"></i> Only {p.stock} left
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-4 text-muted">
                <i className="fas fa-check-circle fa-2x text-success mb-2"></i>
                <br />
                Stock levels are good!
              </div>
            )}
          </div>
        </div>

        {/* Pending Deliveries */}
        <div className="col-lg-4">
          <div className="dashboard-card">
            <div className="section-head">Pending Deliveries</div>
            {stats?.pendingDeliveries && stats.pendingDeliveries.length > 0 ? (
              stats.pendingDeliveries.map((o) => (
                <div key={o.id} className="list-item">
                  <div
                    style={{
                      width: '40px',
                      height: '40px',
                      borderRadius: '8px',
                      background: 'rgba(251, 124, 0, 0.1)',
                      color: 'var(--accent)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      fontSize: '1.2rem',
                      flexShrink: 0,
                    }}
                  >
                    <i className="fas fa-truck"></i>
                  </div>
                  <div className="list-info">
                    <div className="list-title">Order #{o.order_number || o.id}</div>
                    <div className="list-sub">
                      {new Date(o.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} &bull;{' '}
                      <span className={`badge rounded-pill ${statusBadgeClass(o.status)}`} style={{ fontSize: '0.68rem' }}>
                        {o.status}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-4 text-muted">
                <i className="fas fa-box-open fa-2x mb-2" style={{ opacity: 0.5 }}></i>
                <br />
                No pending deliveries.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ROW 5: RECENT CUSTOMERS */}
      <div className="row g-4 mb-4">
        <div className="col-12">
          <div className="dashboard-card">
            <div className="d-flex justify-content-between align-items-center mb-3 pb-2 border-bottom">
              <div className="section-head m-0 p-0 border-0">Recent Customers</div>
              <Link href="/admin/customers" className="btn btn-sm btn-outline-primary" style={{ fontSize: '0.75rem', borderRadius: '6px' }}>
                View All
              </Link>
            </div>
            <div className="table-responsive">
              <table className="table table-hover align-middle mb-0">
                <thead className="text-uppercase text-muted" style={{ fontSize: '0.7rem', letterSpacing: '1px' }}>
                  <tr>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Joined Date</th>
                  </tr>
                </thead>
                <tbody>
                  {stats?.recentCustomers && stats.recentCustomers.length > 0 ? (
                    stats.recentCustomers.map((c) => (
                      <tr key={c.id}>
                        <td className="fw-bold" style={{ color: 'var(--primary)' }}>
                          <i className="fas fa-user-circle me-2 text-muted"></i>
                          {c.first_name} {c.last_name}
                        </td>
                        <td style={{ fontSize: '0.85rem' }}>{c.email}</td>
                        <td style={{ fontSize: '0.85rem', color: 'var(--text3)' }}>
                          {new Date(c.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                        </td>
                      </tr>
                    ))
                  ) : (
                    <tr>
                      <td colSpan={3} className="text-center py-3 text-muted">
                        No customers found.
                      </td>
                    </tr>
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
