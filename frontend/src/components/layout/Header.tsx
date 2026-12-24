'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { AuthModal } from '@/components/auth/AuthModal';
import { productUrl } from '@/lib/productUrl';

interface UserNotification {
  id: number;
  message: string;
  link: string | null;
  is_read: boolean;
  created_at: string;
}

interface SuggestionItem {
  id: number;
  name: string;
  brand?: string;
  price: number;
  discount_price?: number | null;
  image: string;
  cat_name?: string;
}

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const { itemCount } = useCart();
  const { wishlistCount } = useWishlist();
  const { lang, setLanguage, t } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { user, isAuthenticated, isAdmin, isStoreManager, isRider, logout } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [suggestions, setSuggestions] = useState<SuggestionItem[]>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [storeSettings, setStoreSettings] = useState<Record<string, any> | null>(null);
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register' | 'forgot'>('login');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState('');
  const notificationRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const searchBoxRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    fetch('/api/admin/settings')
      .then(r => r.json())
      .then(d => {
        if (d.status === 'success' && d.settings) setStoreSettings(d.settings);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      fetch(`/api/products/suggestions?q=${encodeURIComponent(q)}`)
        .then(r => r.json())
        .then(d => {
          if (d.status === 'success' && Array.isArray(d.suggestions)) {
            setSuggestions(d.suggestions);
            setShowSuggestions(true);
          }
        })
        .catch(() => {});
    }, 220);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  useEffect(() => {
    setUserMenuOpen(false);
    setNotificationsOpen(false);
  }, [pathname]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.get('auth') !== '1') return;

    const tabParam = params.get('tab');
    setAuthModalTab(tabParam === 'register' ? 'register' : tabParam === 'forgot' ? 'forgot' : 'login');
    setAuthModalOpen(true);
    params.delete('auth');
    params.delete('tab');
    const query = params.toString();
    window.history.replaceState(null, '', `${pathname}${query ? `?${query}` : ''}${window.location.hash}`);
  }, [pathname]);

  useEffect(() => {
    const closeMenus = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!notificationRef.current?.contains(target)) setNotificationsOpen(false);
      if (!userMenuRef.current?.contains(target)) setUserMenuOpen(false);
      if (!searchBoxRef.current?.contains(target)) setShowSuggestions(false);
    };
    document.addEventListener('mousedown', closeMenus);
    return () => document.removeEventListener('mousedown', closeMenus);
  }, []);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }

    let active = true;
    setNotificationsLoading(true);
    setNotificationsError('');
    fetch('/api/notifications')
      .then(async response => {
        const data = await response.json();
        if (!response.ok || data.status !== 'success' || !Array.isArray(data.notifications)) {
          throw new Error(data.message || 'Unable to load notifications.');
        }
        if (active) setNotifications(data.notifications);
      })
      .catch(error => {
        if (active) setNotificationsError(error instanceof Error ? error.message : 'Unable to load notifications.');
      })
      .finally(() => {
        if (active) setNotificationsLoading(false);
      });

    return () => {
      active = false;
    };
  }, [user?.id]);

  const markNotificationRead = async (notification: UserNotification) => {
    if (notification.is_read) return;
    try {
      const response = await fetch('/api/notifications', {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ id: notification.id })
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') {
        throw new Error(data.message || 'Unable to update notification.');
      }
      setNotifications(current => current.map(item =>
        item.id === notification.id ? { ...item, is_read: true } : item
      ));
    } catch (error) {
      setNotificationsError(error instanceof Error ? error.message : 'Unable to update notification.');
    }
  };

  const notificationHref = (link: string | null) => {
    if (!link || link === '#') return '/user';
    const productMatch = link.match(/product\.php\?id=(\d+)/i);
    if (productMatch) return productUrl(productMatch[1]);
    return link.startsWith('/') ? link : '/user';
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setShowSuggestions(false);
    if (searchQuery.trim()) {
      router.push(`/shop?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  const promoEnabled = storeSettings?.promo_bar_enabled === '1' || storeSettings?.promo_bar_enabled === 'true';
  const promoText = lang === 'rw'
    ? (storeSettings?.promo_bar_text_rw || storeSettings?.promo_bar_text || '')
    : (storeSettings?.promo_bar_text || '');
  const holidayHeader = storeSettings?.header_holiday_enabled === '1' || storeSettings?.header_holiday_enabled === 'true';
  const holidayStyle = storeSettings?.footer_holiday_style || 'christmas';
  const navbarClass = `navbar-main${holidayHeader ? ` navbar-holiday navbar-holiday-${holidayStyle}` : ''}`;

  return (
    <>
      <header className="fixed-top" style={{ zIndex: 1050, background: 'var(--bg)' }}>
        {promoEnabled && promoText && (
          <div className={`zora-promo-bar promo-mode-${storeSettings?.promo_bar_mode || 'default'}`}>
            <div className="container d-flex align-items-center justify-content-center gap-2 py-1 text-center">
              <span className="small fw-semibold">{promoText}</span>
              {storeSettings?.promo_bar_btn_text && (
                <Link
                  href={storeSettings.promo_bar_link || '/shop'}
                  className="btn btn-sm py-0 px-2 fw-bold"
                  style={{ fontSize: '0.72rem', borderRadius: '999px', background: 'rgba(255,255,255,0.2)', color: '#fff', border: '1px solid rgba(255,255,255,0.35)' }}
                >
                  {storeSettings.promo_bar_btn_text}
                </Link>
              )}
            </div>
          </div>
        )}
        {/* ===== NAVBAR ===== */}
        <nav className={navbarClass}>
          <div className="container">
            <div className="d-flex align-items-center justify-content-between gap-1 gap-lg-2">
              {/* Brand Logo */}
              <Link href="/" className="nav-brand flex-shrink-0">
                <img
                  src="/uploads/logo.png"
                  alt="ZORA"
                  className="notranslate"
                  style={{ height: '40px', width: 'auto', objectFit: 'contain' }}
                />
              </Link>

              {/* Desktop Nav Links */}
              <div className="d-none d-md-flex align-items-center gap-1">
                <Link href="/" className={`nav-link-custom ${pathname === '/' ? 'active' : ''}`}>
                  {t('home')}
                </Link>
                <Link href="/shop" className={`nav-link-custom ${pathname.startsWith('/shop') ? 'active' : ''}`}>
                  {t('products')}
                </Link>
                <Link href="/about" className={`nav-link-custom ${pathname === '/about' ? 'active' : ''}`}>
                  {t('about')}
                </Link>
                <Link href="/contact" className={`nav-link-custom ${pathname === '/contact' ? 'active' : ''}`}>
                  {t('contact')}
                </Link>
              </div>

              {/* Action Buttons & Tools */}
              <div className="d-flex align-items-center gap-1 gap-lg-2">
                {/* Desktop Search Form with Live Suggestions */}
                <form
                  ref={searchBoxRef}
                  onSubmit={handleSearch}
                  className="m-0 d-none d-xl-flex position-relative nav-search-box"
                >
                  <input
                    type="search"
                    name="search"
                    className="search-bar"
                    placeholder={t('search_placeholder')}
                    value={searchQuery}
                    onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                    onChange={e => setSearchQuery(e.target.value)}
                    autoComplete="off"
                  />
                  <button type="submit" className="nav-search-submit" aria-label={t('search')}>
                    <i className="fas fa-search"></i>
                  </button>
                  {showSuggestions && suggestions.length > 0 && (
                    <div className="zora-search-suggestions shadow-lg">
                      {suggestions.map(item => (
                        <Link
                          key={item.id}
                          href={productUrl(item.id)}
                          className="zora-suggestion-item"
                          onClick={() => {
                            setShowSuggestions(false);
                            setSearchQuery('');
                          }}
                        >
                          <img
                            src={item.image?.startsWith('http') || item.image?.startsWith('/') ? item.image : `/uploads/${item.image}`}
                            alt={item.name}
                          />
                          <div className="flex-grow-1 min-w-0">
                            <div className="fw-semibold text-truncate small">{item.name}</div>
                            <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                              {item.cat_name || 'Product'} · {(item.discount_price ?? item.price).toLocaleString()} RWF
                            </div>
                          </div>
                        </Link>
                      ))}
                      <button
                        type="submit"
                        className="btn btn-sm btn-link w-100 text-decoration-none fw-semibold py-2"
                        style={{ fontSize: '0.78rem' }}
                      >
                        View all results for &ldquo;{searchQuery}&rdquo;
                      </button>
                    </div>
                  )}
                </form>

                {/* Mobile Search Toggle */}
                <button
                  className="btn btn-sm d-xl-none"
                  type="button"
                  onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
                  style={{ color: 'var(--text)', padding: '0 4px', boxShadow: 'none' }}
                  title={t('search')}
                >
                  <i className="fas fa-search"></i>
                </button>

                {/* Theme & Language Pill */}
                <div
                  className="d-flex align-items-center mx-1 gap-1"
                  style={{
                    background: 'var(--bg3)',
                    padding: '4px 6px',
                    borderRadius: '50px',
                    border: '1px solid var(--border)'
                  }}
                >
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="btn btn-sm"
                    style={{ color: 'var(--text)', padding: '0 4px', boxShadow: 'none' }}
                    title="Toggle Dark Mode"
                    aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                    aria-pressed={theme === 'dark'}
                  >
                    <i className={`fas ${theme === 'dark' ? 'fa-sun' : 'fa-moon'} darkModeIcon`}></i>
                  </button>
                  <div style={{ width: '1px', height: '14px', background: 'var(--border)' }}></div>
                  <button
                    type="button"
                    onClick={() => setLanguage('en')}
                    className="text-decoration-none d-flex align-items-center gap-1 border-0 bg-transparent p-0"
                    title="English"
                    style={{ transition: 'all 0.2s', color: 'var(--text)', cursor: 'pointer' }}
                  >
                    <span
                      className="fi fi-us"
                      style={{
                        borderRadius: '50%',
                        width: '14px',
                        height: '14px',
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        border: '1px solid var(--border)'
                      }}
                    ></span>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>EN</span>
                  </button>
                  <div style={{ width: '1px', height: '14px', background: 'var(--border)' }}></div>
                  <button
                    type="button"
                    onClick={() => setLanguage('rw')}
                    className="text-decoration-none d-flex align-items-center gap-1 border-0 bg-transparent p-0"
                    title="Kinyarwanda"
                    style={{ transition: 'all 0.2s', color: 'var(--text)', cursor: 'pointer' }}
                  >
                    <span
                      className="fi fi-rw"
                      style={{
                        borderRadius: '50%',
                        width: '14px',
                        height: '14px',
                        backgroundSize: 'cover',
                        backgroundPosition: 'center',
                        border: '1px solid var(--border)'
                      }}
                    ></span>
                    <span style={{ fontSize: '0.75rem', fontWeight: 700 }}>RW</span>
                  </button>
                </div>

                {/* Social Channels */}
                <a
                  href="https://www.tiktok.com/@zora_shoprwanda?_r=1&_t=ZS-96MWD6meeLV"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-btn tiktok text-decoration-none mx-1 d-none d-xl-inline-flex align-items-center justify-content-center"
                  style={{ width: '32px', height: '32px' }}
                >
                  <i className="fab fa-tiktok"></i>
                </a>
                <a
                  href="https://www.instagram.com/zora_shop_rwanda?igsh=amphbDMwNW1vNmdw"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-btn instagram text-decoration-none mx-1 d-none d-xl-inline-flex align-items-center justify-content-center"
                  style={{ width: '32px', height: '32px' }}
                >
                  <i className="fab fa-instagram"></i>
                </a>

                {/* Notification Bell */}
                <div className="dropdown d-inline-block me-1 header-popover" ref={notificationRef}>
                  <button
                    className="btn-nav-cart"
                    type="button"
                    onClick={() => {
                      if (!isAuthenticated) {
                        setAuthModalOpen(true);
                      } else {
                        setNotificationsOpen(open => !open);
                        setUserMenuOpen(false);
                      }
                    }}
                    style={{ position: 'relative' }}
                    title="Notifications"
                    aria-label="Notifications"
                    aria-expanded={notificationsOpen}
                  >
                    <i className="fas fa-bell bell-pop"></i>
                    {notifications.filter(notification => !notification.is_read).length > 0 && (
                      <span className="cart-badge">
                        {notifications.filter(notification => !notification.is_read).length}
                      </span>
                    )}
                  </button>
                  {notificationsOpen && (
                    <div className="header-popover-menu notifications-menu shadow">
                      <div className="d-flex align-items-center justify-content-between px-3 py-2 border-bottom">
                        <strong>{t('notifications')}</strong>
                        <button type="button" className="btn-close" aria-label="Close notifications" onClick={() => setNotificationsOpen(false)} />
                      </div>
                      {notificationsLoading ? (
                        <p className="small text-muted px-3 py-3 mb-0">{t('loading_notifications')}</p>
                      ) : notificationsError ? (
                        <p className="small text-danger px-3 py-3 mb-0" role="alert">{notificationsError}</p>
                      ) : notifications.length ? (
                        <ul className="list-unstyled mb-0">
                          {notifications.map(notification => (
                            <li key={notification.id}>
                              <Link
                                href={notificationHref(notification.link)}
                                className={`notification-item ${notification.is_read ? '' : 'unread'}`}
                                onClick={() => {
                                  void markNotificationRead(notification);
                                  setNotificationsOpen(false);
                                }}
                              >
                                <span>{notification.message}</span>
                                <small>{new Date(notification.created_at).toLocaleDateString()}</small>
                              </Link>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="small text-muted px-3 py-3 mb-0">{t('no_notifications')}</p>
                      )}
                    </div>
                  )}
                </div>

                {/* Wishlist Button */}
                <Link
                  href="/favorites"
                  className="btn-nav-cart d-none d-md-inline-block me-1 text-decoration-none"
                  title="Wishlist"
                  aria-label={`Wishlist (${wishlistCount} items)`}
                >
                  <i className="fas fa-heart"></i>
                  <span className="cart-badge" id="wishlistCount">
                    {wishlistCount}
                  </span>
                </Link>

                {/* Cart Button */}
                <Link href="/cart" className="btn-nav-cart d-none d-md-inline-block text-decoration-none">
                  <i className="fas fa-shopping-bag me-1"></i>
                  <span className="d-none d-lg-inline">Cart</span>
                  <span className="cart-badge" id="cartCount">
                    {itemCount}
                  </span>
                </Link>

                {/* User Sign In / Profile Dropdown */}
                {isAuthenticated && user ? (
                  <div className="dropdown d-none d-md-inline-block ms-1 header-popover" ref={userMenuRef}>
                    <button
                      className="btn btn-nav-cart dropdown-toggle d-flex align-items-center gap-1"
                      type="button"
                      id="userMenuDropdown"
                      onClick={() => {
                        setUserMenuOpen(open => !open);
                        setNotificationsOpen(false);
                      }}
                      aria-expanded={userMenuOpen}
                    >
                      <i className="fas fa-user-circle"></i>
                      <span className="d-none d-lg-inline text-truncate" style={{ maxWidth: '80px' }}>
                        {user.first_name}
                      </span>
                    </button>
                    <ul className={`dropdown-menu dropdown-menu-end shadow border-0 ${userMenuOpen ? 'show' : ''}`} aria-labelledby="userMenuDropdown" style={{ background: 'var(--card)' }}>
                      <li>
                        <div className="dropdown-item-text small text-muted">
                          {t('signed_in_as')} <strong>{user.email}</strong>
                          <div className="badge bg-primary text-capitalize mt-1">{user.role}</div>
                        </div>
                      </li>
                      <li><hr className="dropdown-divider" /></li>
                      {isAdmin || isStoreManager ? (
                        <li>
                          <Link href="/admin" className="dropdown-item py-2 fw-bold text-primary">
                            <i className="fas fa-tachometer-alt me-2"></i> {t('admin_dashboard')}
                          </Link>
                        </li>
                      ) : null}
                      {isRider ? (
                        <li>
                          <Link href="/rider" className="dropdown-item py-2 fw-bold text-info">
                            <i className="fas fa-motorcycle me-2"></i> {t('rider_panel')}
                          </Link>
                        </li>
                      ) : null}
                      <li>
                        <Link href="/user" className="dropdown-item py-2">
                          <i className="fas fa-box me-2"></i> {t('my_orders')}
                        </Link>
                      </li>
                      <li>
                        <Link href="/user?tab=wishlist" className="dropdown-item py-2">
                          <i className="fas fa-heart me-2"></i> Wishlist
                        </Link>
                      </li>
                      <li><hr className="dropdown-divider" /></li>
                      <li>
                        <button onClick={() => { setUserMenuOpen(false); void logout(); }} className="dropdown-item py-2 text-danger">
                          <i className="fas fa-sign-out-alt me-2"></i> {t('logout')}
                        </button>
                      </li>
                    </ul>
                  </div>
                ) : (
                  <button
                    type="button"
                    className="btn ms-1 fw-bold d-none d-lg-inline-block text-nowrap"
                    onClick={() => setAuthModalOpen(true)}
                    style={{
                      backgroundColor: '#2563eb',
                      color: 'white',
                      border: 'none',
                      borderRadius: '6px',
                      padding: '6px 14px',
                      fontSize: '0.82rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      position: 'relative',
                      zIndex: 1060
                    }}
                  >
                    {t('sign_in')}
                  </button>
                )}
              </div>
            </div>

            {/* Mobile Search Box (Collapsible) */}
            {mobileSearchOpen && (
              <div className="d-xl-none" id="mobileSearchBox">
                <div className="container py-2 pb-3">
                  <form onSubmit={handleSearch} className="m-0 p-0 d-flex gap-2">
                    <input
                      type="text"
                      name="search"
                      className="form-control form-control-sm border-0 shadow-sm"
                      placeholder={t('search_placeholder')}
                      style={{ borderRadius: '8px' }}
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      autoFocus
                    />
                    <button type="submit" className="btn btn-sm btn-primary" style={{ borderRadius: '8px' }}>
                      <i className="fas fa-search"></i>
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        </nav>
      </header>

      {/* Authentication Modal */}
      <AuthModal isOpen={authModalOpen} initialTab={authModalTab} onClose={() => setAuthModalOpen(false)} />
    </>
  );
}
