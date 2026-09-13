'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { useLanguage } from '@/context/LanguageContext';
import { useTheme } from '@/context/ThemeContext';
import { useAuth } from '@/context/AuthContext';
import { AuthModal } from '@/components/auth/AuthModal';

export function Header() {
  const router = useRouter();
  const pathname = usePathname();
  const { itemCount } = useCart();
  const { wishlistCount } = useWishlist();
  const { setLanguage } = useLanguage();
  const { theme, toggleTheme } = useTheme();
  const { user, isAuthenticated, isAdmin, isStoreManager, isRider, logout } = useAuth();

  const [searchQuery, setSearchQuery] = useState('');
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (searchQuery.trim()) {
      router.push(`/shop?search=${encodeURIComponent(searchQuery.trim())}`);
    }
  };

  return (
    <>
      <header className="fixed-top" style={{ zIndex: 1050, background: 'var(--bg)' }}>
        {/* ===== NAVBAR ===== */}
        <nav className="navbar-main">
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
                  HOME
                </Link>
                <Link href="/shop" className={`nav-link-custom ${pathname.startsWith('/shop') ? 'active' : ''}`}>
                  PRODUCTS
                </Link>
                <Link href="/about" className={`nav-link-custom ${pathname === '/about' ? 'active' : ''}`}>
                  ABOUT
                </Link>
                <Link href="/contact" className={`nav-link-custom ${pathname === '/contact' ? 'active' : ''}`}>
                  CONTACT
                </Link>
              </div>

              {/* Action Buttons & Tools */}
              <div className="d-flex align-items-center gap-1 gap-lg-2">
                {/* Desktop Search Form */}
                <form onSubmit={handleSearch} className="m-0 p-0 d-none d-md-block">
                  <input
                    type="text"
                    name="search"
                    className="search-bar"
                    placeholder="Search products..."
                    value={searchQuery}
                    onChange={e => setSearchQuery(e.target.value)}
                  />
                </form>

                {/* Mobile Search Toggle */}
                <button
                  className="btn btn-sm d-md-none"
                  type="button"
                  onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
                  style={{ color: 'var(--text)', padding: '0 4px', boxShadow: 'none' }}
                  title="Search"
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
                  className="social-btn tiktok text-decoration-none mx-1 d-none d-md-inline-flex align-items-center justify-content-center"
                  style={{ width: '32px', height: '32px' }}
                >
                  <i className="fab fa-tiktok"></i>
                </a>
                <a
                  href="https://www.instagram.com/zora_shop_rwanda?igsh=amphbDMwNW1vNmdw"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-btn instagram text-decoration-none mx-1 d-none d-md-inline-flex align-items-center justify-content-center"
                  style={{ width: '32px', height: '32px' }}
                >
                  <i className="fab fa-instagram"></i>
                </a>

                {/* Notification Bell */}
                <div className="dropdown d-inline-block me-1">
                  <button
                    className="btn-nav-cart"
                    type="button"
                    onClick={() => {
                      if (!isAuthenticated) setAuthModalOpen(true);
                    }}
                    style={{ position: 'relative' }}
                    title="Notifications"
                  >
                    <i className="fas fa-bell bell-pop"></i>
                  </button>
                </div>

                {/* Wishlist Button */}
                <Link
                  href="/user?tab=wishlist"
                  className="btn-nav-cart d-none d-md-inline-block me-1 text-decoration-none"
                  title="Wishlist"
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
                  <div className="dropdown d-none d-md-inline-block ms-1">
                    <button
                      className="btn btn-nav-cart dropdown-toggle d-flex align-items-center gap-1"
                      type="button"
                      id="userMenuDropdown"
                      data-bs-toggle="dropdown"
                      aria-expanded="false"
                    >
                      <i className="fas fa-user-circle"></i>
                      <span className="d-none d-lg-inline text-truncate" style={{ maxWidth: '80px' }}>
                        {user.first_name}
                      </span>
                    </button>
                    <ul
                      className="dropdown-menu dropdown-menu-end shadow border-0"
                      aria-labelledby="userMenuDropdown"
                      style={{ background: 'var(--card)' }}
                    >
                      <li>
                        <div className="dropdown-item-text small text-muted">
                          Signed in as <strong>{user.email}</strong>
                          <div className="badge bg-primary text-capitalize mt-1">{user.role}</div>
                        </div>
                      </li>
                      <li><hr className="dropdown-divider" /></li>
                      {isAdmin || isStoreManager ? (
                        <li>
                          <Link href="/admin" className="dropdown-item py-2 fw-bold text-primary">
                            <i className="fas fa-tachometer-alt me-2"></i> Admin Dashboard
                          </Link>
                        </li>
                      ) : null}
                      {isRider ? (
                        <li>
                          <Link href="/rider" className="dropdown-item py-2 fw-bold text-info">
                            <i className="fas fa-motorcycle me-2"></i> Rider Panel
                          </Link>
                        </li>
                      ) : null}
                      <li>
                        <Link href="/user" className="dropdown-item py-2">
                          <i className="fas fa-box me-2"></i> My Orders
                        </Link>
                      </li>
                      <li>
                        <Link href="/user?tab=wishlist" className="dropdown-item py-2">
                          <i className="fas fa-heart me-2"></i> Wishlist
                        </Link>
                      </li>
                      <li><hr className="dropdown-divider" /></li>
                      <li>
                        <button onClick={logout} className="dropdown-item py-2 text-danger">
                          <i className="fas fa-sign-out-alt me-2"></i> Logout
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
                    Sign In
                  </button>
                )}
              </div>
            </div>

            {/* Mobile Search Box (Collapsible) */}
            {mobileSearchOpen && (
              <div className="d-md-none" id="mobileSearchBox">
                <div className="container py-2 pb-3">
                  <form onSubmit={handleSearch} className="m-0 p-0 d-flex gap-2">
                    <input
                      type="text"
                      name="search"
                      className="form-control form-control-sm border-0 shadow-sm"
                      placeholder="Search products..."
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
      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </>
  );
}
