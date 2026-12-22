'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import { useLanguage } from '@/context/LanguageContext';
import Swal from 'sweetalert2';

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role, loading: authLoading, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { lang, toggleLanguage } = useLanguage();

  const [collapsed, setCollapsed] = useState(false);
  const [mounted, setMounted] = useState(false);
  const [storeOpen, setStoreOpen] = useState(true);
  const [trashCount, setTrashCount] = useState(0);

  // Topbar search & inventory KPI badges state
  const [searchQuery, setSearchQuery] = useState('');
  const [totalInStock, setTotalInStock] = useState<number>(0);
  const [totalStockOut, setTotalStockOut] = useState<number>(0);
  const [outOfStockCount, setOutOfStockCount] = useState<number>(0);
  const [pendingOrdersCount, setPendingOrdersCount] = useState<number>(0);
  const [pendingOrders, setPendingOrders] = useState<any[]>([]);
  const [notifsOpen, setNotifsOpen] = useState<boolean>(false);

  // Authentication guard: check if user has admin or store_manager role
  const isAuthorized = user && (user.role === 'admin' || user.role === 'store_manager');

  useEffect(() => {
    setMounted(true);

    // If on /admin/login, don't run admin data fetches or redirection
    if (pathname === '/admin/login') return;

    if (!authLoading && !isAuthorized) {
      router.replace('/admin/login');
      return;
    }

    // Fetch trash count for sidebar badge
    fetch('/api/admin/trash')
      .then(r => r.json())
      .then(d => {
        if (d.items) setTrashCount(d.items.length);
      })
      .catch(() => {});

    // Fetch store status
    fetch('/api/admin/settings')
      .then(r => r.json())
      .then(d => {
        if (d.store_open !== undefined) setStoreOpen(d.store_open);
      })
      .catch(() => {});

    // Fetch admin header stats & notifications
    fetch('/api/admin/stats')
      .then(r => r.json())
      .then(d => {
        if (d.status === 'success' && d.stats) {
          if (d.stats.totalInStock !== undefined) setTotalInStock(d.stats.totalInStock);
          if (d.stats.totalStockOut !== undefined) setTotalStockOut(d.stats.totalStockOut);
          if (d.stats.outOfStockCount !== undefined) setOutOfStockCount(d.stats.outOfStockCount);
          if (d.stats.pendingOrdersCount !== undefined) setPendingOrdersCount(d.stats.pendingOrdersCount);
          if (d.stats.pendingOrders) setPendingOrders(d.stats.pendingOrders);
        }
      })
      .catch(() => {});
  }, [pathname, authLoading, isAuthorized, router]);

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!searchQuery.trim()) {
      router.push('/admin/products');
    } else {
      router.push(`/admin/products?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  // Handle Login page without admin shell
  if (pathname === '/admin/login') {
    return <>{children}</>;
  }

  // Show loading spinner while authenticating
  if (authLoading || !mounted) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--bg)',
          color: 'var(--text)',
        }}
      >
        <div
          className="spinner-border text-primary"
          style={{ width: '3rem', height: '3rem' }}
          role="status"
        >
          <span className="visually-hidden">Loading...</span>
        </div>
        <p
          className="mt-3 text-muted"
          style={{ fontSize: '0.8rem', letterSpacing: '1.5px', textTransform: 'uppercase', fontWeight: 600 }}
        >
          Verifying Admin Access...
        </p>
      </div>
    );
  }

  // If not authorized, render nothing while router.replace executes
  if (!isAuthorized) {
    return (
      <div
        style={{
          minHeight: '100vh',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'var(--bg)',
        }}
      >
        <div className="spinner-border text-primary" role="status" />
      </div>
    );
  }

  const handleLogout = async () => {
    const result = await Swal.fire({
      title: 'Sign Out?',
      text: 'Are you sure you want to end your administration session?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#012a5e',
      cancelButtonColor: '#dc3545',
      confirmButtonText: 'Yes, Sign Out',
    });

    if (result.isConfirmed) {
      logout();
      router.replace('/admin/login');
    }
  };

  const navItems = [
    { section: 'Main' },
    { name: 'Dashboard', path: '/admin', icon: 'fas fa-tachometer-alt' },

    { section: 'Catalog' },
    { name: 'Products', path: '/admin/products', icon: 'fas fa-box' },
    { name: 'Draft', path: '/admin/products?status=draft', icon: 'fas fa-file-alt' },
    { name: 'Product Colors', path: '/admin/products/colors', icon: 'fas fa-palette' },
    { name: 'Categories', path: '/admin/categories', icon: 'fas fa-tags' },
    { name: 'Inventory', path: '/admin/inventory', icon: 'fas fa-warehouse' },

    { section: 'Sales' },
    { name: 'Orders', path: '/admin/orders', icon: 'fas fa-shopping-cart' },
    { name: 'Payments', path: '/admin/payments', icon: 'fas fa-credit-card' },
    { name: 'Discounts & Coupons', path: '/admin/discounts', icon: 'fas fa-ticket-alt' },
    { name: 'Delivery Methods', path: '/admin/delivery-methods', icon: 'fas fa-truck' },
    { name: 'Shipping', path: '/admin/shipping', icon: 'fas fa-shipping-fast' },

    { section: 'Users' },
    { name: 'Customers', path: '/admin/customers', icon: 'fas fa-users' },
    { name: 'Riders & Couriers', path: '/admin/riders', icon: 'fas fa-motorcycle' },
    { name: 'Support', path: '/admin/support', icon: 'fas fa-headset' },
    { name: 'Roles & Permissions', path: '/admin/roles', icon: 'fas fa-user-shield' },

    { section: 'Content & Reports' },
    { name: 'Website Content', path: '/admin/content', icon: 'fas fa-file-alt' },
    { name: 'Reports & Analytics', path: '/admin/reports', icon: 'fas fa-chart-line' },

    { section: 'System' },
    { name: 'Activity Log', path: '/admin/activity-log', icon: 'fas fa-history' },
    { name: 'Notifications', path: '/admin/notifications', icon: 'fas fa-bell' },
    { name: 'Trash / Recovery', path: '/admin/trash', icon: 'fas fa-trash-alt', badge: trashCount },
    { name: 'Security & Settings', path: '/admin/settings', icon: 'fas fa-cog' },
  ];

  return (
    <div className="admin-layout">
      {/* SIDEBAR */}
      <aside className={`admin-sidebar ${collapsed ? 'collapsed' : ''}`}>
        <div className="d-flex align-items-center justify-content-between p-3 border-bottom" style={{ borderColor: 'var(--border)' }}>
          {!collapsed && (
            <Link href="/" className="d-flex align-items-center gap-2 text-decoration-none">
              <img src="/uploads/logo.png" alt="ZORA" style={{ height: '38px', width: 'auto', objectFit: 'contain' }} />
            </Link>
          )}
          <button
            type="button"
            className="btn btn-sm text-muted p-1 ms-auto"
            style={{ borderRadius: '6px' }}
            onClick={() => setCollapsed(!collapsed)}
            title={collapsed ? 'Expand Sidebar' : 'Collapse Sidebar'}
          >
            <i className={`fas fa-${collapsed ? 'indent' : 'outdent'}`} style={{ fontSize: '1.1rem' }}></i>
          </button>
        </div>

        {/* Quick Back to Shop link */}
        <div className="px-2 pt-2">
          <Link
            href="/"
            className="admin-nav-item text-primary"
            style={{ background: 'rgba(1, 42, 94, 0.05)', fontWeight: 600 }}
            title="View Live Storefront"
          >
            <i className="fas fa-external-link-alt text-primary"></i>
            {!collapsed && <span className="admin-nav-text">View Storefront</span>}
          </Link>
        </div>

        <nav className="mt-2">
          {navItems.map((item, idx) => {
            if (item.section) {
              return !collapsed ? (
                <div key={idx} className="admin-nav-header">
                  {item.section}
                </div>
              ) : (
                <div key={idx} style={{ height: '10px' }} />
              );
            }

            const isActive = item.path === '/admin'
              ? pathname === '/admin'
              : pathname.startsWith(item.path as string);

            return (
              <Link
                key={idx}
                href={item.path as string}
                className={`admin-nav-item ${isActive ? 'active' : ''}`}
                title={collapsed ? item.name : undefined}
              >
                <i className={item.icon}></i>
                {!collapsed && (
                  <span className="admin-nav-text flex-grow-1">{item.name}</span>
                )}
                {!collapsed && Boolean(item.badge && item.badge > 0) && (
                  <span className="badge bg-danger rounded-pill sidebar-badge ms-auto" style={{ fontSize: '0.68rem' }}>
                    {item.badge}
                  </span>
                )}
              </Link>
            );
          })}

          <div className="my-3 px-3">
            <hr style={{ borderColor: 'var(--border)', margin: 0 }} />
          </div>

          {/* Rider Dashboard Shortcut */}
          <Link
            href="/rider"
            className="admin-nav-item text-warning"
            title="Rider Delivery View"
          >
            <i className="fas fa-biking"></i>
            {!collapsed && <span className="admin-nav-text">Rider Delivery App</span>}
          </Link>

          {/* Logout button */}
          <button
            onClick={handleLogout}
            className="admin-nav-item text-danger w-100 border-0 bg-transparent text-start"
            title="Logout"
          >
            <i className="fas fa-sign-out-alt"></i>
            {!collapsed && <span className="admin-nav-text">Sign Out</span>}
          </button>
        </nav>
      </aside>

      {/* MAIN CONTAINER */}
      <div className="admin-main">
        {/* TOPBAR */}
        <header className="admin-topbar">
          <div className="d-flex align-items-center gap-3 flex-grow-1">
            <button
              className="btn btn-light d-md-none"
              onClick={() => setCollapsed(!collapsed)}
            >
              <i className="fas fa-bars"></i>
            </button>

            {/* Admin Product Search Bar (exact legacy form) */}
            <form onSubmit={handleSearchSubmit} className="d-none d-md-flex align-items-center m-0 flex-grow-1" style={{ maxWidth: '380px' }}>
              <div className="input-group w-100">
                <input
                  type="text"
                  className="form-control admin-search-input"
                  placeholder="Search products..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{
                    borderRadius: '0 50px 50px 0',
                    padding: '0 18px',
                    backgroundColor: '#012a5e',
                    borderColor: '#012a5e',
                  }}
                  title="Search"
                >
                  <i className="fas fa-search"></i>
                </button>
              </div>
            </form>

            <div className="d-none d-xl-flex align-items-center gap-2">
              <span
                className={`badge rounded-pill ${storeOpen ? 'bg-success' : 'bg-danger'}`}
                style={{ fontSize: '0.72rem', padding: '0.35rem 0.65rem' }}
              >
                <i className="fas fa-circle me-1 small"></i>
                {storeOpen ? 'Store Online' : 'Store Offline'}
              </span>
            </div>
          </div>

          <div className="d-flex align-items-center gap-2 gap-lg-3">
            {/* Order Notifications Bell Dropdown */}
            <div className="position-relative d-none d-md-block">
              <button
                type="button"
                onClick={() => setNotifsOpen(!notifsOpen)}
                className="btn btn-sm d-flex align-items-center justify-content-center position-relative"
                style={{
                  color: 'var(--text)',
                  background: 'var(--bg3)',
                  borderRadius: '50px',
                  width: '38px',
                  height: '38px',
                  boxShadow: 'none',
                  border: '1px solid var(--border)',
                }}
                title="Order Notifications"
              >
                <i className="fas fa-bell"></i>
                {pendingOrdersCount > 0 && (
                  <span
                    className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger"
                    style={{ fontSize: '0.62rem', padding: '0.22em 0.45em' }}
                  >
                    {pendingOrdersCount > 99 ? '99+' : pendingOrdersCount}
                  </span>
                )}
              </button>

              {notifsOpen && (
                <div
                  className="dropdown-menu show shadow-lg border-0 position-absolute end-0 mt-2"
                  style={{
                    width: '320px',
                    maxHeight: '400px',
                    overflowY: 'auto',
                    zIndex: 1050,
                    background: 'var(--card)',
                    borderRadius: '12px',
                    padding: '0',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div className="px-3 py-2 border-bottom d-flex justify-content-between align-items-center" style={{ background: 'var(--bg3)', borderTopLeftRadius: '12px', borderTopRightRadius: '12px' }}>
                    <h6 className="text-uppercase fw-bold m-0" style={{ color: 'var(--text3)', fontSize: '0.72rem', letterSpacing: '0.5px' }}>
                      Pending Orders ({pendingOrdersCount})
                    </h6>
                    <span className="badge bg-warning text-dark" style={{ fontSize: '0.62rem' }}>Live</span>
                  </div>

                  {pendingOrders && pendingOrders.length > 0 ? (
                    <div>
                      {pendingOrders.map((o: any) => (
                        <Link
                          key={o.id}
                          href={`/admin/orders?id=${o.id}`}
                          onClick={() => setNotifsOpen(false)}
                          className="dropdown-item py-2 px-3 d-flex justify-content-between align-items-center border-bottom text-decoration-none"
                          style={{ color: 'var(--text)', transition: 'background 0.2s' }}
                        >
                          <div>
                            <div className="fw-bold" style={{ fontSize: '0.82rem' }}>Order #{o.order_number || o.id}</div>
                            <div className="text-muted" style={{ fontSize: '0.7rem' }}>
                              {new Date(o.created_at).toLocaleDateString()} &bull; {new Date(o.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                            </div>
                          </div>
                          <div className="fw-bold text-success" style={{ fontSize: '0.82rem' }}>
                            RWF {Number(o.total_amount).toLocaleString()}
                          </div>
                        </Link>
                      ))}
                      <div className="p-2 text-center">
                        <Link
                          href="/admin/orders?status=pending"
                          onClick={() => setNotifsOpen(false)}
                          className="text-primary fw-bold text-decoration-none small"
                        >
                          View All Pending Orders &rarr;
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <div className="text-muted text-center py-4 small">
                      <i className="fas fa-check-circle text-success mb-2 d-block" style={{ fontSize: '1.4rem' }}></i>
                      No pending orders
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Dark Mode Switch */}
            <button
              onClick={toggleTheme}
              className="btn btn-sm d-flex align-items-center justify-content-center"
              style={{
                color: 'var(--text)',
                background: 'var(--bg3)',
                borderRadius: '50px',
                width: '38px',
                height: '38px',
                boxShadow: 'none',
                border: '1px solid var(--border)',
              }}
              title="Toggle theme"
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
              aria-pressed={theme === 'dark'}
            >
              <i className={`fas fa-${theme === 'dark' ? 'sun text-warning' : 'moon'}`}></i>
            </button>

            {/* 3 Live Inventory KPI Badges (Legacy Replica) */}
            <div className="topbar-kpi-badge d-none d-lg-flex" title="Total inventory remaining in stock">
              <span className="kpi-sub">IN STOCK</span>
              <span className="kpi-num" style={{ color: '#10b981' }}>{totalInStock.toLocaleString()}</span>
            </div>

            <div className="topbar-kpi-badge d-none d-lg-flex" title="Total units sold & delivered">
              <span className="kpi-sub">STOCK OUT (SOLD)</span>
              <span className="kpi-num" style={{ color: 'var(--accent)' }}>{totalStockOut.toLocaleString()}</span>
            </div>

            {outOfStockCount > 0 && (
              <div
                className="topbar-kpi-badge d-none d-lg-flex"
                style={{ background: 'rgba(239, 68, 68, 0.08)', borderColor: 'rgba(239, 68, 68, 0.25)' }}
                title="Products with 0 stock left"
              >
                <span className="kpi-sub" style={{ color: '#ef4444' }}>OUT OF STOCK</span>
                <span className="kpi-num" style={{ color: '#ef4444' }}>{outOfStockCount.toLocaleString()}</span>
              </div>
            )}

            {/* Language Switch */}
            <button
              onClick={toggleLanguage}
              className="btn btn-sm btn-outline-secondary d-flex align-items-center gap-1"
              style={{ fontSize: '0.75rem', borderRadius: '20px', padding: '0.35rem 0.65rem' }}
            >
              <i className="fas fa-globe"></i>
              <span>{lang.toUpperCase()}</span>
            </button>

            {/* User Profile */}
            <div className="d-flex align-items-center gap-2 ps-2 border-start" style={{ borderColor: 'var(--border)' }}>
              <div
                style={{
                  width: '38px',
                  height: '38px',
                  borderRadius: '50%',
                  background: 'var(--primary)',
                  color: '#fff',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  fontWeight: 700,
                  fontSize: '0.9rem',
                }}
              >
                {user ? (user.first_name?.[0] || 'A') : 'A'}
              </div>
              <div className="d-none d-xl-block text-start">
                <div className="fw-bold" style={{ fontSize: '0.82rem', lineHeight: 1.1 }}>
                  {user ? `${user.first_name} ${user.last_name || ''}` : 'Administrator'}
                </div>
                <small className="text-muted" style={{ fontSize: '0.7rem' }}>
                  {role ? role.toUpperCase() : 'SUPER ADMIN'}
                </small>
              </div>
            </div>
          </div>
        </header>

        {/* ADMIN VIEWPORT CONTENT */}
        <main className="admin-content">
          {children}
        </main>
      </div>
    </div>
  );
}
