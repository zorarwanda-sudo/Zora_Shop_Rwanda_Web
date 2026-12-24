'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';
import { AuthModal } from '@/components/auth/AuthModal';

export function Footer() {
  const pathname = usePathname();
  const { itemCount } = useCart();
  const { wishlistCount } = useWishlist();
  const { isAuthenticated, user } = useAuth();
  const { t } = useLanguage();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [storeSettings, setStoreSettings] = useState<Record<string, any> | null>(null);

  useEffect(() => {
    fetch('/api/admin/settings')
      .then(r => r.json())
      .then(d => {
        if (d.status === 'success' && d.settings) setStoreSettings(d.settings);
      })
      .catch(() => {});
  }, []);

  const holidayFooterOn = storeSettings?.footer_holiday_enabled === '1' || storeSettings?.footer_holiday_enabled === 'true';
  const holidayStyle = storeSettings?.footer_holiday_style || 'christmas';
  const holidayLabels: Record<string, string> = {
    christmas: 'Happy Holidays & Merry Christmas',
    winter: 'Happy Holiday Season',
    new_year: 'Happy Holidays & Happy New Year',
  };
  const holidayLabel = holidayLabels[holidayStyle] || 'Happy Holidays';
  const flakeGlyph = holidayStyle === 'new_year' ? '✦' : '❄';
  const flakeSpecs = [
    { left: 4, dur: 9.5, delay: 0.0, size: 13, op: 0.45, sway: 16 },
    { left: 11, dur: 12.0, delay: 2.2, size: 10, op: 0.35, sway: -14 },
    { left: 18, dur: 10.2, delay: 4.1, size: 15, op: 0.42, sway: 18 },
    { left: 26, dur: 13.5, delay: 1.3, size: 11, op: 0.32, sway: -12 },
    { left: 34, dur: 9.8, delay: 3.4, size: 14, op: 0.46, sway: 15 },
    { left: 43, dur: 11.4, delay: 0.8, size: 10, op: 0.36, sway: -18 },
    { left: 52, dur: 10.8, delay: 5.0, size: 16, op: 0.40, sway: 14 },
    { left: 60, dur: 12.8, delay: 2.7, size: 12, op: 0.38, sway: -15 },
    { left: 68, dur: 9.2, delay: 1.9, size: 14, op: 0.48, sway: 12 },
    { left: 76, dur: 11.6, delay: 4.6, size: 11, op: 0.34, sway: -16 },
    { left: 83, dur: 10.4, delay: 0.4, size: 15, op: 0.44, sway: 14 },
    { left: 90, dur: 12.4, delay: 3.1, size: 12, op: 0.38, sway: -12 },
    { left: 96, dur: 9.6, delay: 5.5, size: 13, op: 0.42, sway: 10 },
  ];
  const accountHref = user?.role === 'admin' || user?.role === 'store_manager'
    ? '/admin'
    : user?.role === 'rider' ? '/rider' : '/user';
  const accountLabel = user?.role === 'admin' || user?.role === 'store_manager'
    ? 'Admin'
    : user?.role === 'rider' ? t('rider_panel') : t('profile');
  const accountActive = accountHref === '/admin'
    ? pathname.startsWith('/admin')
    : accountHref === '/rider'
      ? pathname.startsWith('/rider')
      : pathname.startsWith('/user');

  return (
    <>
      {/* FOOTER */}
      <footer className={`footer d-none d-md-block${holidayFooterOn ? ` footer-holiday footer-holiday-${holidayStyle}` : ''}`}>
        {holidayFooterOn && (
          <>
            <div className="footer-holiday-lights" aria-hidden="true">
              {Array.from({ length: 18 }).map((_, li) => (
                <span
                  key={li}
                  className={`footer-light-bulb bulb-${li % 4}`}
                  style={{ ['--bulb-delay' as any]: `${((li % 6) * 0.35).toFixed(2)}s` }}
                />
              ))}
            </div>
            <div className="footer-holiday-fx" aria-hidden="true">
              {flakeSpecs.map(fs => (
                <span
                  key={fs.left}
                  className="footer-flake"
                  style={{
                    left: `${fs.left}%`,
                    ['--flake-dur' as any]: `${fs.dur}s`,
                    ['--flake-delay' as any]: `-${fs.delay}s`,
                    ['--flake-size' as any]: `${fs.size}px`,
                    ['--flake-op' as any]: fs.op,
                    ['--flake-sway' as any]: `${fs.sway}px`,
                  }}
                >
                  {flakeGlyph}
                </span>
              ))}
            </div>
          </>
        )}
        <div className="container">
          <div className="row g-4">
            <div className="col-lg-4">
              <div className="footer-brand">
                <img
                  src="/uploads/logo.png"
                  alt="Logo"
                  style={{ height: '40px', width: 'auto', objectFit: 'contain' }}
                />
              </div>
              <p className="footer-desc">
                {t('footer_desc')}
              </p>
              <div className="social-links mt-3">
                <a
                  href="https://www.instagram.com/zora_shop_rwanda?igsh=amphbDMwNW1vNmdw"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-btn instagram text-decoration-none"
                  aria-label="Instagram"
                >
                  <i className="fab fa-instagram"></i>
                </a>
                <a
                  href="https://www.tiktok.com/@zora_shoprwanda?_r=1&_t=ZS-96MWD6meeLV"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-btn tiktok text-decoration-none"
                  aria-label="TikTok"
                >
                  <i className="fab fa-tiktok"></i>
                </a>
              </div>
            </div>

            <div className="col-6 col-lg-2">
              <div className="footer-heading">{t('shop_heading')}</div>
              <Link href="/shop" className="footer-link">
                {t('all_products')}
              </Link>
              <Link href="/shop?sort=newest" className="footer-link">
                {t('new_arrivals')}
              </Link>
            </div>

            <div className="col-6 col-lg-2">
              <div className="footer-heading">{t('support_heading')}</div>
              <Link href="/how-to-order" className="footer-link">
                {t('how_to_order')}
              </Link>
              <Link href="/order-track" className="footer-link">
                {t('order_tracking')}
              </Link>
            </div>

            <div className="col-6 col-lg-2">
              <div className="footer-heading">{t('company_heading')}</div>
              <Link href="/about" className="footer-link">
                {t('about_us')}
              </Link>
              <Link href="/contact" className="footer-link">
                {t('contact_us')}
              </Link>
            </div>

            <div className="col-6 col-lg-2">
              <div className="footer-heading">{t('legal_heading')}</div>
              <Link href="/returns" className="footer-link">
                {t('returns_policy')}
              </Link>
              <Link href="/privacy" className="footer-link">
                {t('privacy_policy')}
              </Link>
              <Link href="/terms" className="footer-link">
                {t('terms_of_service')}
              </Link>
            </div>
          </div>

          {holidayFooterOn && (
            <div className="footer-holiday-banner">
              <span className="footer-holiday-badge">
                <i className="fas fa-snowflake me-1" aria-hidden="true"></i> {holidayLabel}
              </span>
            </div>
          )}
          <div className="footer-bottom">
            <span className="footer-copy">© 2026 Zora Shop Rwanda. All rights reserved.</span>
          </div>
        </div>
      </footer>

      {/* ===== MOBILE BOTTOM NAV (PWA STYLE) ===== */}
      <nav className="mobile-bottom-nav">
        <Link href="/" className={`mobile-nav-item ${pathname === '/' ? 'active' : ''}`}>
          <i className="fas fa-home"></i>
          <span>{t('home')}</span>
        </Link>
        <Link href="/shop" className={`mobile-nav-item ${pathname.startsWith('/shop') ? 'active' : ''}`}>
          <i className="fas fa-search"></i>
          <span>{t('products')}</span>
        </Link>
        <Link href="/favorites" className={`mobile-nav-item ${pathname === '/favorites' ? 'active' : ''}`}>
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <i className="fas fa-heart"></i>
            <span className="cart-badge" style={{ top: '-6px', right: '-10px' }} id="mobileWishlistCount">
              {wishlistCount}
            </span>
          </div>
          <span>{t('favs')}</span>
        </Link>
        <Link href="/cart" className={`mobile-nav-item ${pathname === '/cart' ? 'active' : ''}`}>
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <i className="fas fa-shopping-bag"></i>
            <span className="cart-badge" style={{ top: '-6px', right: '-10px' }} id="mobileCartCount">
              {itemCount}
            </span>
          </div>
          <span>{t('cart')}</span>
        </Link>
        {isAuthenticated ? (
          <Link href={accountHref} className={`mobile-nav-item ${accountActive ? 'active' : ''}`}>
            {user?.profile_picture ? (
              <img
                src={user.profile_picture.startsWith('http') || user.profile_picture.startsWith('/')
                  ? user.profile_picture
                  : `/uploads/${user.profile_picture}`}
                alt=""
                style={{ width: 20, height: 20, borderRadius: '50%', objectFit: 'cover', marginBottom: 2, border: '1px solid var(--border)' }}
              />
            ) : (
              <i className={user?.role === 'admin' || user?.role === 'store_manager'
                ? 'fas fa-shield-alt text-primary'
                : user?.role === 'rider' ? 'fas fa-motorcycle text-success' : 'fas fa-user'} />
            )}
            <span>{accountLabel}</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="mobile-nav-item border-0 bg-transparent p-0"
            style={{ cursor: 'pointer' }}
          >
            <i className="fas fa-user"></i>
            <span>{t('login')}</span>
          </button>
        )}
      </nav>

      {/* Auth Modal for mobile login */}
      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </>
  );
}
