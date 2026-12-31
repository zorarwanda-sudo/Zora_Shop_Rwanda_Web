'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';
import Swal from 'sweetalert2';
import { getFestiveState, SantaHat } from '@/lib/festive';

interface NavEntry {
  section?: string;
  name?: string;
  path?: string;
  icon?: string;
  badge?: number;
  badgeClass?: string;
  adminOnly?: boolean;
  hideForDataEntry?: boolean;
}

const PAGE_META: Array<{ match: (p: string) => boolean; title: string; icon: string }> = [
  { match: p => p === '/admin', title: 'Dashboard Overview', icon: 'fas fa-tachometer-alt' },
  { match: p => p === '/admin/products', title: 'Manage Products', icon: 'fas fa-box' },
  { match: p => p === '/admin/products/add', title: 'Add New Product', icon: 'fas fa-plus-circle' },
  { match: p => /^\/admin\/products\/\d+\/edit/.test(p), title: 'Edit Product', icon: 'fas fa-edit' },
  { match: p => p.startsWith('/admin/products/colors'), title: 'Product Variations', icon: 'fas fa-palette' },
  { match: p => p.startsWith('/admin/categories'), title: 'Categories', icon: 'fas fa-tags' },
  { match: p => p.startsWith('/admin/orders'), title: 'Orders Management', icon: 'fas fa-shopping-cart' },
  { match: p => p.startsWith('/admin/trash'), title: 'Trash & Deleted Sections', icon: 'fas fa-trash-alt' },
  { match: p => p.startsWith('/admin/customers'), title: 'Customer Management', icon: 'fas fa-users' },
  { match: p => p.startsWith('/admin/riders'), title: 'Delivery Riders Fleet', icon: 'fas fa-motorcycle' },
  { match: p => p.startsWith('/admin/inventory'), title: 'Inventory Management', icon: 'fas fa-warehouse' },
  { match: p => p.startsWith('/admin/settings'), title: 'Security & Settings', icon: 'fas fa-cog' },
  { match: p => p.startsWith('/admin/payments'), title: 'Payments Overview', icon: 'fas fa-credit-card' },
  { match: p => p.startsWith('/admin/shipping'), title: 'Shipping Configuration', icon: 'fas fa-shipping-fast' },
  { match: p => p.startsWith('/admin/discounts'), title: 'Discounts & Coupons', icon: 'fas fa-ticket-alt' },
  { match: p => p.startsWith('/admin/promotions'), title: 'Promotions', icon: 'fas fa-bullhorn' },
  { match: p => p.startsWith('/admin/support'), title: 'Support Tickets', icon: 'fas fa-headset' },
  { match: p => p.startsWith('/admin/content'), title: 'Website Content', icon: 'fas fa-file-alt' },
  { match: p => p.startsWith('/admin/roles'), title: 'Roles & Permissions', icon: 'fas fa-user-shield' },
  { match: p => p.startsWith('/admin/reports'), title: 'Reports & Analytics', icon: 'fas fa-chart-line' },
  { match: p => p.startsWith('/admin/activity-log'), title: 'Activity Log & Site Evaluation', icon: 'fas fa-history' },
  { match: p => p.startsWith('/admin/notifications'), title: 'Notifications', icon: 'fas fa-bell' },
];

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { user, role, loading: authLoading, isLoggingOut, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const [mounted, setMounted] = useState(false);

  const [activeOrdersCount, setActiveOrdersCount] = useState(0);
  const [trashCount, setTrashCount] = useState(0);
  const [totalInStock, setTotalInStock] = useState(0);
  const [outOfStockCount, setOutOfStockCount] = useState(0);
  const [unreadNotifs, setUnreadNotifs] = useState(0);
  const [recentNotifs, setRecentNotifs] = useState<any[]>([]);
  const [notifsOpen, setNotifsOpen] = useState(false);
  const [hatOn, setHatOn] = useState(false);
  const notifRef = useRef<HTMLDivElement>(null);

  const dataEntryAllowedPaths = ['/admin/products', '/admin/products/add', '/admin/products/colors', '/admin/categories'];
  const isDataEntryEditPath = /^\/admin\/products\/\d+\/edit$/.test(pathname);
  const dataEntryBlocked = role === 'data_entry' && !dataEntryAllowedPaths.includes(pathname) && !isDataEntryEditPath;
  const isAuthorized = !!user && ['admin', 'store_manager', 'data_entry'].includes(user.role) && !dataEntryBlocked;

  useEffect(() => {
    setMounted(true);
    try {
      if (localStorage.getItem('sidebar_collapsed') === 'true' && window.innerWidth >= 992) {
        setCollapsed(true);
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    setMobileOpen(false);
    setNotifsOpen(false);
  }, [pathname]);

  useEffect(() => {
    const syncHat = () => {
      fetch('/api/settings', { cache: 'no-store' })
        .then(r => r.json())
        .then(d => {
          setHatOn(getFestiveState(d?.settings).hatOn);
        })
        .catch(() => {});
    };
    syncHat();
    window.addEventListener('zora:settings-updated', syncHat);
    return () => window.removeEventListener('zora:settings-updated', syncHat);
  }, [pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (!notifRef.current?.contains(e.target as Node)) setNotifsOpen(false);
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  useEffect(() => {
    if (isLoggingOut) return;
    if (!authLoading && dataEntryBlocked) {
      router.replace('/admin/products?error=Access%20denied%20for%20Data%20Entry%20accounts.');
      return;
    }
    if (!authLoading && !isAuthorized) {
      router.replace('/?auth=1');
      return;
    }
    if (authLoading || !isAuthorized || role === 'data_entry') return;

    fetch('/api/admin/trash', { credentials: 'include' })
      .then(r => r.json())
      .then(d => {
        const ordCount = Array.isArray(d.items) ? d.items.length : 0;
        const recCount = Array.isArray(d.trashItems) ? d.trashItems.length : 0;
        setTrashCount(ordCount + recCount);
      })
      .catch(() => {});

    fetch('/api/admin/stats', { credentials: 'include' })
      .then(r => r.json())
      .then(d => {
        if (d.status === 'success' && d.stats) {
          setActiveOrdersCount(Number(d.stats.totalOrders || 0));
          setTotalInStock(Number(d.stats.totalInStock || 0));
          setOutOfStockCount(Number(d.stats.outOfStockCount || 0));
        }
      })
      .catch(() => {});

    fetch('/api/admin/notifications', { credentials: 'include' })
      .then(r => r.json())
      .then(d => {
        if (Array.isArray(d.notifications)) {
          setRecentNotifs(d.notifications.slice(0, 5));
          setUnreadNotifs(d.notifications.filter((n: any) => !n.is_read).length);
        }
      })
      .catch(() => {});
  }, [pathname, authLoading, isAuthorized, isLoggingOut, dataEntryBlocked, role, router]);

  const toggleSidebarNav = () => {
    if (window.innerWidth < 992) {
      setMobileOpen(o => !o);
      return;
    }
    setCollapsed(prev => {
      const next = !prev;
      try {
        localStorage.setItem('sidebar_collapsed', String(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const handleLogout = async () => {
    const result = await Swal.fire({
      title: 'Confirm Logout',
      text: 'Are you sure you want to end your administration session?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, Logout',
      reverseButtons: true,
    });
    if (result.isConfirmed) {
      await logout();
    }
  };

  if (authLoading || !mounted || !isAuthorized) {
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
        <div className="spinner-border text-primary" style={{ width: '3rem', height: '3rem' }} role="status">
          <span className="visually-hidden">Loading...</span>
        </div>
        <p className="mt-3 text-muted small fw-semibold text-uppercase" style={{ letterSpacing: '1px' }}>
          Loading Admin Panel...
        </p>
      </div>
    );
  }

  const pageMeta = PAGE_META.find(m => m.match(pathname)) || {
    title: 'Admin Panel',
    icon: 'fas fa-cogs',
  };

  const navItems: NavEntry[] = [
    { section: 'Main', hideForDataEntry: true },
    { name: 'Dashboard', path: '/admin', icon: 'fas fa-tachometer-alt', hideForDataEntry: true },

    { section: 'Catalog' },
    { name: 'Products', path: '/admin/products', icon: 'fas fa-box' },
    { name: 'Categories', path: '/admin/categories', icon: 'fas fa-tags' },
    { name: 'Inventory', path: '/admin/inventory', icon: 'fas fa-warehouse', hideForDataEntry: true },

    { section: 'Sales', hideForDataEntry: true },
    { name: 'Orders', path: '/admin/orders', icon: 'fas fa-shopping-cart', badge: activeOrdersCount, badgeClass: 'bg-primary', hideForDataEntry: true },
    { name: 'Trash', path: '/admin/trash', icon: 'fas fa-trash-alt', badge: trashCount, badgeClass: 'bg-secondary', hideForDataEntry: true },
    { name: 'Payments', path: '/admin/payments', icon: 'fas fa-credit-card', hideForDataEntry: true },
    { name: 'Discounts & Coupons', path: '/admin/discounts', icon: 'fas fa-ticket-alt', hideForDataEntry: true },
    { name: 'Promotions', path: '/admin/promotions', icon: 'fas fa-bullhorn', hideForDataEntry: true },
    { name: 'Shipping', path: '/admin/shipping', icon: 'fas fa-truck', hideForDataEntry: true },

    { section: 'Users & Employees', hideForDataEntry: true },
    { name: 'Customers', path: '/admin/customers', icon: 'fas fa-users', hideForDataEntry: true },
    { name: 'Riders', path: '/admin/riders', icon: 'fas fa-motorcycle', hideForDataEntry: true },
    { name: 'Support', path: '/admin/support', icon: 'fas fa-headset', hideForDataEntry: true },
    { name: 'Roles & Permissions', path: '/admin/roles', icon: 'fas fa-user-shield', adminOnly: true, hideForDataEntry: true },

    { section: 'Reports & Analytics', hideForDataEntry: true },
    { name: 'Reports & Analytics', path: '/admin/reports', icon: 'fas fa-chart-line', hideForDataEntry: true },
    { name: 'Activity Log', path: '/admin/activity-log', icon: 'fas fa-history', hideForDataEntry: true },

    { section: 'System', hideForDataEntry: true },
    { name: 'Notifications', path: '/admin/notifications', icon: 'fas fa-bell', badge: unreadNotifs > 0 ? unreadNotifs : undefined, badgeClass: 'bg-danger', hideForDataEntry: true },
    { name: 'Security & Settings', path: '/admin/settings', icon: 'fas fa-cog', adminOnly: true, hideForDataEntry: true },
  ];

  const visibleNav = navItems.filter(item => {
    if (role === 'data_entry' && item.hideForDataEntry) return false;
    if (item.adminOnly && role !== 'admin') return false;
    return true;
  });

  const isDataEntry = role === 'data_entry';

  return (
    <div className="admin-layout">
      {/* MOBILE HEADER matching legacy-php-new/admin/includes/header.php */}
      <div className="admin-mobile-header">
        <Link href="/admin" className="text-decoration-none position-relative d-inline-flex align-items-center">
          {hatOn && <SantaHat size="sm" />}
          <img src="/uploads/logo.png" alt="ZORA" style={{ height: '30px', width: 'auto', objectFit: 'contain' }} />
        </Link>
        <div className="d-flex align-items-center gap-2">
          {!isDataEntry && (
            <Link
              href="/admin/notifications"
              className="btn btn-sm d-flex align-items-center justify-content-center position-relative"
              style={{ color: 'var(--text)', background: 'var(--bg3)', borderRadius: '50px', width: '36px', height: '36px' }}
              title="Notifications"
            >
              <i className="fas fa-bell"></i>
              {unreadNotifs > 0 && (
                <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" style={{ fontSize: '0.58rem' }}>
                  {unreadNotifs > 99 ? '99+' : unreadNotifs}
                </span>
              )}
            </Link>
          )}
          <button
            type="button"
            onClick={toggleTheme}
            className="btn btn-sm d-flex align-items-center justify-content-center"
            style={{ color: 'var(--text)', background: 'var(--bg3)', borderRadius: '50px', width: '36px', height: '36px' }}
            title="Toggle Dark Mode"
          >
            <i className={`fas ${theme === 'dark' ? 'fa-sun text-warning' : 'fa-moon'}`}></i>
          </button>
          <button
            type="button"
            onClick={() => setMobileOpen(o => !o)}
            className="btn btn-light rounded-circle shadow-sm d-flex align-items-center justify-content-center"
            style={{ width: '38px', height: '38px' }}
            aria-label="Open Menu"
          >
            <i className="fas fa-bars"></i>
          </button>
        </div>
      </div>

      {/* MOBILE OVERLAY */}
      <div className={`sidebar-overlay ${mobileOpen ? 'show' : ''}`} onClick={() => setMobileOpen(false)} />

      {/* SIDEBAR matching legacy-php-new/admin/includes/header.php */}
      <aside className={`admin-sidebar ${collapsed ? 'collapsed' : ''} ${mobileOpen ? 'mobile-open' : ''}`}>
        <div className="sidebar-logo-container admin-sidebar-header d-flex justify-content-between align-items-center">
          <Link href="/" className="text-decoration-none position-relative d-inline-flex align-items-center">
            {hatOn && !collapsed && <SantaHat size="sm" />}
            <img src="/uploads/logo.png" alt="ZORA" className="sidebar-logo-img" />
          </Link>
          <button
            type="button"
            onClick={toggleSidebarNav}
            className="admin-sidebar-toggle-btn"
            title="Toggle Sidebar"
            aria-label="Toggle sidebar"
          >
            <i className="fas fa-bars"></i>
          </button>
        </div>

        <nav className="flex-grow-1">
          {visibleNav.map((item, idx) => {
            if (item.section) {
              return <div key={`sec-${idx}`} className="admin-nav-header">{item.section}</div>;
            }
            const isActive =
              item.path === '/admin'
                ? pathname === '/admin'
                : pathname === item.path || pathname.startsWith(`${item.path}/`);

            return (
              <Link
                key={item.path}
                href={item.path!}
                className={`admin-nav-item ${isActive ? 'active' : ''}`}
                title={item.name}
              >
                <i className={item.icon}></i>
                <span className="admin-nav-text flex-grow-1 text-truncate">{item.name}</span>
                {item.badge !== undefined && (
                  <span className={`badge rounded-pill admin-nav-badge ${item.badgeClass || 'bg-primary'}`}>
                    {item.badge > 99 ? '99+' : item.badge}
                  </span>
                )}
              </Link>
            );
          })}
        </nav>

        <div className="admin-sidebar-divider" style={{ marginTop: '1rem', marginBottom: '0.75rem', padding: '0 1rem' }}>
          <hr style={{ borderColor: 'var(--border)', margin: 0 }} />
        </div>

        <div className="px-3 mb-2 d-none d-lg-block admin-sidebar-current-page text-truncate" style={{ color: 'var(--text3)', fontSize: '0.8rem' }}>
          <i className={`${pageMeta.icon} me-2 text-primary`}></i>
          <span className="fw-bold">{pageMeta.title}</span>
        </div>

        <div className="admin-sidebar-footer">
          <Link href="/" className="admin-sidebar-storefront-btn" title="View Storefront">
            <i className="fas fa-store"></i> <span>View Storefront</span>
          </Link>
          <button type="button" onClick={handleLogout} className="admin-sidebar-logout-btn" title="Logout">
            <span>Logout</span>
          </button>
        </div>
      </aside>

      {/* MAIN WORKSPACE */}
      <div className="admin-main">
        {/* FIXED COMPACT HEADER matching legacy-php-new/admin/includes/header.php */}
        <header className="dashboard-header-fixed d-flex justify-content-between align-items-center shadow-sm">
          <div className="d-flex align-items-center gap-2 min-w-0">
            <span
              className="d-inline-flex align-items-center justify-content-center rounded-2 flex-shrink-0"
              style={{ width: '28px', height: '28px', background: 'rgba(37, 99, 235, 0.10)', color: 'var(--primary)', fontSize: '0.8rem' }}
            >
              <i className={pageMeta.icon}></i>
            </span>
            <span className="fw-bold text-truncate" style={{ fontSize: '0.88rem', color: 'var(--text)', letterSpacing: '0.1px' }}>
              {pageMeta.title}
            </span>
          </div>

          <div className="d-flex align-items-center gap-2">
            {!isDataEntry && (
              <div className="position-relative d-none d-md-block" ref={notifRef}>
                <button
                  type="button"
                  onClick={() => setNotifsOpen(o => !o)}
                  className="btn btn-sm d-flex align-items-center justify-content-center position-relative p-0"
                  style={{ color: 'var(--text)', background: 'var(--bg3)', borderRadius: '50px', width: '30px', height: '30px', fontSize: '0.8rem', border: 0 }}
                  title="Notifications"
                >
                  <i className="fas fa-bell"></i>
                  {unreadNotifs > 0 && (
                    <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-danger" style={{ fontSize: '0.55rem' }}>
                      {unreadNotifs > 99 ? '99+' : unreadNotifs}
                    </span>
                  )}
                </button>
                {notifsOpen && (
                  <div
                    className="dropdown-menu dropdown-menu-end show shadow border-0 position-absolute end-0 mt-2"
                    style={{ width: '320px', maxHeight: '400px', overflowY: 'auto', zIndex: 1050, background: 'var(--card)', border: '1px solid var(--border)' }}
                  >
                    <div className="dropdown-header text-uppercase fw-bold d-flex justify-content-between align-items-center" style={{ color: 'var(--text3)' }}>
                      <span>Notifications ({unreadNotifs})</span>
                      <Link href="/admin/notifications" onClick={() => setNotifsOpen(false)} className="text-primary text-decoration-none" style={{ fontSize: '0.72rem', textTransform: 'none' }}>
                        Manage
                      </Link>
                    </div>
                    {recentNotifs.length > 0 ? (
                      <>
                        {recentNotifs.map((rn: any) => (
                          <Link
                            key={rn.id}
                            href={rn.link && rn.link !== '#' && rn.link.startsWith('/') ? rn.link : '/admin/notifications'}
                            onClick={() => setNotifsOpen(false)}
                            className="dropdown-item py-2"
                            style={{ color: 'var(--text)', whiteSpace: 'normal' }}
                          >
                            <div className="fw-semibold" style={{ fontSize: '0.82rem', lineHeight: 1.3 }}>{rn.message}</div>
                            <div className="text-muted" style={{ fontSize: '0.7rem' }}>
                              <i className="far fa-clock me-1"></i>
                              {new Date(rn.created_at).toLocaleString()}
                            </div>
                          </Link>
                        ))}
                        <hr className="dropdown-divider my-1" />
                        <Link href="/admin/notifications" onClick={() => setNotifsOpen(false)} className="dropdown-item text-center text-primary fw-bold small">
                          View All Notifications
                        </Link>
                      </>
                    ) : (
                      <div className="text-muted text-center py-3 small">No notifications</div>
                    )}
                  </div>
                )}
              </div>
            )}

            <button
              type="button"
              onClick={toggleTheme}
              className="btn btn-sm d-none d-md-flex align-items-center justify-content-center p-0"
              style={{ color: 'var(--text)', background: 'var(--bg3)', borderRadius: '50px', width: '30px', height: '30px', fontSize: '0.8rem', border: 0 }}
              title="Toggle Dark Mode"
            >
              <i className={`fas ${theme === 'dark' ? 'fa-sun text-warning' : 'fa-moon'}`}></i>
            </button>

            {isDataEntry ? (
              <span
                className="badge border px-2 py-1 d-inline-flex align-items-center gap-2"
                style={{ background: 'rgba(245, 158, 11, 0.14)', color: '#b45309', borderColor: 'rgba(245, 158, 11, 0.35)', height: '30px' }}
              >
                <i className="fas fa-user-edit"></i>
                <span>{user.first_name} · Data Entry</span>
              </span>
            ) : (
              <>
                <div
                  className="badge border px-2 py-1 shadow-sm d-none d-md-flex align-items-center gap-2"
                  style={{ background: 'var(--bg3)', borderColor: 'var(--border)', height: '30px' }}
                >
                  <span style={{ fontSize: '0.62rem', textTransform: 'uppercase', color: 'var(--text3)' }}>Total Stock</span>
                  <span className="fw-bold tabular-nums" style={{ fontSize: '0.85rem', color: 'var(--primary)' }}>
                    {totalInStock.toLocaleString()}
                  </span>
                </div>
                <div
                  className="badge border px-2 py-1 shadow-sm d-none d-md-flex align-items-center gap-2"
                  style={{ background: 'var(--bg3)', borderColor: 'var(--border)', height: '30px' }}
                >
                  <span style={{ fontSize: '0.62rem', textTransform: 'uppercase', color: '#ef4444' }}>Out of Stock</span>
                  <span className="fw-bold tabular-nums" style={{ fontSize: '0.85rem', color: '#ef4444' }}>
                    {outOfStockCount.toLocaleString()}
                  </span>
                </div>
              </>
            )}
          </div>
        </header>

        <main className="admin-content">
          {children}
        </main>
      </div>
    </div>
  );
}
