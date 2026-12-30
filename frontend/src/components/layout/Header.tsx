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
import { getFestiveState, SantaHat } from '@/lib/festive';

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
  discount_expiry?: string | null;
  image: string;
  cat_name?: string;
  matched_tag?: string | null;
}

function getEffectiveSuggestionPrice(item: SuggestionItem): { price: number; hasDiscount: boolean } {
  if (!item.discount_price || Number(item.discount_price) <= 0) {
    return { price: Number(item.price || 0), hasDiscount: false };
  }
  if (item.discount_expiry && !item.discount_expiry.startsWith('0000-00-00')) {
    const exp = Date.parse(item.discount_expiry);
    if (!Number.isNaN(exp) && exp <= Date.now()) {
      return { price: Number(item.price || 0), hasDiscount: false };
    }
  }
  return { price: Number(item.discount_price), hasDiscount: Number(item.discount_price) < Number(item.price) };
}

interface DealProduct {
  id: number;
  name: string;
  price: number;
  discount_price: number;
  discount_expiry?: string | null;
}

interface PromoSlide {
  badge: string;
  text: string;
  link: string;
  btn: string;
  expiryMs: number | null;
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
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchFetchedFor, setSearchFetchedFor] = useState('');
  const [storeSettings, setStoreSettings] = useState<Record<string, any> | null>(null);
  const [dealProducts, setDealProducts] = useState<DealProduct[]>([]);
  const [activeSlideIdx, setActiveSlideIdx] = useState(0);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [mobileSearchOpen, setMobileSearchOpen] = useState(false);
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalTab, setAuthModalTab] = useState<'login' | 'register' | 'forgot'>('login');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState<UserNotification[]>([]);
  const [notificationsLoading, setNotificationsLoading] = useState(false);
  const [notificationsError, setNotificationsError] = useState('');
  const headerRef = useRef<HTMLElement>(null);
  const offerBannerRef = useRef<HTMLDivElement>(null);
  const notificationRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const searchBoxRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    const loadHeaderData = () => {
      Promise.all([
        fetch('/api/settings', { cache: 'no-store' }).then(r => r.json()).catch(() => null),
        fetch('/api/products/deals?limit=25', { cache: 'no-store' }).then(r => r.json()).catch(() => null),
      ]).then(([sData, dData]) => {
        if (sData?.status === 'success' && sData.settings) setStoreSettings(sData.settings);
        if (dData?.status === 'success' && Array.isArray(dData.products)) setDealProducts(dData.products);
      });
    };
    loadHeaderData();
    window.addEventListener('zora:settings-updated', loadHeaderData);
    return () => window.removeEventListener('zora:settings-updated', loadHeaderData);
  }, [pathname]);

  // Periodically prune expired discount banners live
  useEffect(() => {
    const id = window.setInterval(() => setNowMs(Date.now()), 30000);
    return () => window.clearInterval(id);
  }, []);

  useEffect(() => {
    const q = searchQuery.trim();
    if (q.length < 2) {
      setSuggestions([]);
      setSearchLoading(false);
      setSearchFetchedFor('');
      return;
    }
    const controller = new AbortController();
    setSearchLoading(true);
    const timer = setTimeout(() => {
      fetch(`/api/products/suggestions?q=${encodeURIComponent(q)}`, { signal: controller.signal, cache: 'no-store' })
        .then(r => r.json())
        .then(d => {
          if (controller.signal.aborted) return;
          if (d?.status === 'success' && Array.isArray(d.suggestions)) {
            setSuggestions(d.suggestions);
            setSearchFetchedFor(q);
            setShowSuggestions(true);
          }
        })
        .catch(() => {})
        .finally(() => {
          if (!controller.signal.aborted) setSearchLoading(false);
        });
    }, 160);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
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
    setAvatarFailed(false);
  }, [user?.profile_picture]);

  useEffect(() => {
    if (!user) {
      setNotifications([]);
      return;
    }

    let active = true;
    const loadNotifications = () => {
      setNotificationsLoading(true);
      setNotificationsError('');
      fetch('/api/notifications', { cache: 'no-store' })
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
    };

    loadNotifications();
    window.addEventListener('zora:notifications-updated', loadNotifications);

    return () => {
      active = false;
      window.removeEventListener('zora:notifications-updated', loadNotifications);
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

  const promoEnabled =
    storeSettings?.promo_bar_enabled === undefined
      ? true
      : storeSettings?.promo_bar_enabled === '1' || storeSettings?.promo_bar_enabled === 'true';
  const promoMode = storeSettings?.promo_bar_mode === 'custom' ? 'custom' : 'auto';
  const promoCustomMsg = lang === 'rw'
    ? (storeSettings?.promo_bar_text_rw || storeSettings?.promo_bar_text || '')
    : (storeSettings?.promo_bar_text || '');
  const promoBtnText = storeSettings?.promo_bar_btn_text || (lang === 'rw' ? 'Reba Ibicuruzwa' : 'Shop Offer');
  const promoFallbackLink = String(storeSettings?.promo_bar_link || '/shop?deals=1').replace(/^\/?shop\.php(\?.*)?$/i, '/shop$1');
  const defaultBadge = lang === 'rw' ? 'Igabanyirizwa' : 'Special Offer';

  const promoSlides: PromoSlide[] = [];
  if (promoEnabled) {
    if (promoMode === 'auto') {
      dealProducts.forEach(d => {
        const expMs = d.discount_expiry && !d.discount_expiry.startsWith('0000-00-00')
          ? Date.parse(d.discount_expiry)
          : Number.NaN;
        if (Number.isFinite(expMs) && expMs <= nowMs) return;
        const priceNum = Number(d.price || 0);
        const discNum = Number(d.discount_price || 0);
        if (discNum <= 0) return;
        const savePct = priceNum > 0 ? Math.round((1 - discNum / priceNum) * 100) : 0;
        const badge = savePct > 0 ? `-${savePct}% ${lang === 'rw' ? 'IGABANYIRIZWA' : 'OFF'}` : defaultBadge;
        let text = `${d.name} — ${discNum.toLocaleString()} RWF`;
        if (priceNum > discNum) {
          text += ` (was ${priceNum.toLocaleString()} RWF)`;
        }
        if (Number.isFinite(expMs)) {
          const dt = new Date(expMs);
          const mon = dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit' });
          const hh = String(dt.getHours()).padStart(2, '0');
          const mm = String(dt.getMinutes()).padStart(2, '0');
          text += ` • Ends ${mon}, ${hh}:${mm}`;
        }
        promoSlides.push({
          badge,
          text,
          link: productUrl(d.id),
          btn: promoBtnText,
          expiryMs: Number.isFinite(expMs) ? expMs : null,
        });
      });
      if (promoSlides.length === 0 && promoCustomMsg) {
        promoSlides.push({
          badge: defaultBadge,
          text: promoCustomMsg,
          link: promoFallbackLink,
          btn: promoBtnText,
          expiryMs: null,
        });
      }
    } else if (promoCustomMsg) {
      promoSlides.push({
        badge: defaultBadge,
        text: promoCustomMsg,
        link: promoFallbackLink,
        btn: promoBtnText,
        expiryMs: null,
      });
    }
  }

  // Rotate offer slides when multiple deals are active
  useEffect(() => {
    if (promoSlides.length <= 1) {
      setActiveSlideIdx(0);
      return;
    }
    const timer = window.setInterval(() => {
      setActiveSlideIdx(prev => (prev + 1) % promoSlides.length);
    }, 4500);
    return () => window.clearInterval(timer);
  }, [promoSlides.length]);

  // Match legacy-php-new pixel-by-pixel smooth scroll hide for #topOfferBanner with zero delay or layout jump
  const showOfferBar = promoEnabled && promoSlides.length > 0;
  useEffect(() => {
    let lastScrollY = Math.max(0, window.scrollY || window.pageYOffset || 0);
    let hiddenPx = 0;

    const applyBannerOffset = (banner: HTMLDivElement | null, px: number, bannerHeight: number) => {
      if (!banner) return;
      const clamped = Math.max(0, Math.min(bannerHeight, px));
      hiddenPx = clamped;
      banner.style.marginTop = clamped > 0 ? `-${clamped}px` : '0px';
      if (bannerHeight > 0 && clamped >= bannerHeight) {
        banner.classList.add('is-fully-hidden');
      } else {
        banner.classList.remove('is-fully-hidden');
      }
    };

    const syncOffset = () => {
      const hdr = headerRef.current;
      if (!hdr) return;
      const banner = offerBannerRef.current;
      const bannerHeight = banner ? banner.offsetHeight || 0 : 0;

      let nonBannerHeight = 0;
      Array.from(hdr.children).forEach(child => {
        const el = child as HTMLElement;
        if (el.id === 'topOfferBanner' || el.tagName === 'SCRIPT') return;
        nonBannerHeight += el.offsetHeight || 0;
      });

      const fullHeaderHeight = nonBannerHeight + bannerHeight;
      if (fullHeaderHeight > 0) {
        document.body.style.paddingTop = `${fullHeaderHeight}px`;
        document.documentElement.style.setProperty('--zora-header-h', `${fullHeaderHeight}px`);
      }
      if (banner && hiddenPx > bannerHeight) {
        applyBannerOffset(banner, bannerHeight, bannerHeight);
      }
    };

    const onScroll = () => {
      const banner = offerBannerRef.current;
      if (!banner) return;
      const bannerHeight = banner.offsetHeight || 0;
      if (bannerHeight <= 0) return;

      const y = Math.max(0, window.scrollY || window.pageYOffset || 0);
      const delta = y - lastScrollY;
      lastScrollY = y;

      if (y <= 0) {
        applyBannerOffset(banner, 0, bannerHeight);
        return;
      }

      let nextHidden = hiddenPx + delta;
      if (y < bannerHeight && nextHidden > y) {
        nextHidden = y;
      }
      applyBannerOffset(banner, nextHidden, bannerHeight);
    };

    syncOffset();
    if (offerBannerRef.current && lastScrollY > 0) {
      const bh = offerBannerRef.current.offsetHeight || 0;
      applyBannerOffset(offerBannerRef.current, Math.min(lastScrollY, bh), bh);
    }

    const ro = typeof ResizeObserver !== 'undefined' && headerRef.current
      ? new ResizeObserver(syncOffset)
      : null;
    if (ro && headerRef.current) ro.observe(headerRef.current);
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', syncOffset, { passive: true });

    return () => {
      ro?.disconnect();
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', syncOffset);
      document.documentElement.style.removeProperty('--zora-header-h');
      document.body.style.paddingTop = '';
    };
  }, [showOfferBar, mobileSearchOpen, storeSettings]);

  const festive = getFestiveState(storeSettings, nowMs);
  const holidayHeader = festive.headerOn;
  const holidayStyle = festive.style;
  const christmasHatOn = festive.hatOn;
  const navbarClass = `navbar-main${holidayHeader ? ` navbar-holiday navbar-holiday-${holidayStyle}` : ''}`;

  const safeSlideIdx = promoSlides.length > 0 ? activeSlideIdx % promoSlides.length : 0;

  return (
    <>
      <header
        ref={headerRef}
        id="siteFixedHeader"
        className="site-fixed-header"
        style={{ zIndex: 1050, background: 'var(--bg)', position: 'fixed', top: 0, left: 0, right: 0 }}
      >
        {showOfferBar && (
          <div
            ref={offerBannerRef}
            id="topOfferBanner"
            className="top-offer-bar"
            aria-label="Special Offer"
          >
            <div className="container">
              <div className="top-offer-stage">
                {promoSlides.map((slide, sIdx) => (
                  <div
                    key={`${slide.link}-${sIdx}`}
                    className={`top-offer-slide${sIdx === safeSlideIdx ? ' is-active' : ''}`}
                  >
                    <span className="top-offer-pill">
                      <i className="fas fa-tag" aria-hidden="true"></i> {slide.badge}
                    </span>
                    <span className="top-offer-msg">{slide.text}</span>
                    <Link href={slide.link} className="top-offer-cta">
                      {slide.btn} <i className="fas fa-arrow-right" aria-hidden="true"></i>
                    </Link>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
        {/* ===== NAVBAR ===== */}
        <nav className={navbarClass}>
          <div className="container">
            <div className="d-flex align-items-center justify-content-between gap-1 gap-lg-2">
              {/* Brand Logo */}
              <Link href="/" className="nav-brand flex-shrink-0 text-decoration-none d-inline-flex align-items-center">
                <span className="nav-brand-logo-wrap position-relative d-inline-flex align-items-center">
                  {christmasHatOn && <SantaHat />}
                  <img
                    src="/uploads/logo.png"
                    alt="ZORA"
                    className="notranslate"
                    style={{ height: '40px', width: 'auto', objectFit: 'contain' }}
                  />
                </span>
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
                    onFocus={() => {
                      if (searchQuery.trim().length >= 2) setShowSuggestions(true);
                    }}
                    onKeyDown={e => {
                      if (e.key === 'Escape') setShowSuggestions(false);
                    }}
                    onChange={e => {
                      setSearchQuery(e.target.value);
                      if (e.target.value.trim().length >= 2) setShowSuggestions(true);
                    }}
                    autoComplete="off"
                  />
                  <button type="submit" className="nav-search-submit" aria-label={t('search')}>
                    <i className="fas fa-search"></i>
                  </button>
                  {showSuggestions && searchQuery.trim().length >= 2 && (
                    <div className="zora-search-suggestions shadow-lg" role="listbox">
                      {searchLoading && suggestions.length === 0 ? (
                        <div className="px-3 py-3 text-center small text-muted">
                          <span className="spinner-border spinner-border-sm text-primary me-2" role="status" aria-hidden="true"></span>
                          Searching...
                        </div>
                      ) : suggestions.length > 0 ? (
                        <>
                          {suggestions.map(item => {
                            const { price: effPrice, hasDiscount } = getEffectiveSuggestionPrice(item);
                            return (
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
                                  onError={e => { (e.currentTarget as HTMLImageElement).src = '/uploads/default_product.jpg'; }}
                                />
                                <div className="flex-grow-1 min-w-0">
                                  <div className="fw-semibold text-truncate small">{item.name}</div>
                                  <div className="text-muted text-truncate" style={{ fontSize: '0.72rem' }}>
                                    {item.cat_name || 'Product'} ·{' '}
                                    <span className={hasDiscount ? 'text-danger fw-semibold' : ''}>
                                      {effPrice.toLocaleString()} RWF
                                    </span>
                                    {item.matched_tag && (
                                      <span className="ms-1 opacity-75">· #{item.matched_tag}</span>
                                    )}
                                  </div>
                                </div>
                              </Link>
                            );
                          })}
                          <button
                            type="submit"
                            className="btn btn-sm btn-link w-100 text-decoration-none fw-semibold py-2"
                            style={{ fontSize: '0.78rem' }}
                          >
                            View all results for &ldquo;{searchQuery.trim()}&rdquo;
                          </button>
                        </>
                      ) : searchFetchedFor === searchQuery.trim() ? (
                        <div className="px-3 py-3 text-center small text-muted">
                          No matching products found for &ldquo;{searchQuery.trim()}&rdquo;
                        </div>
                      ) : null}
                    </div>
                  )}
                </form>

                {/* Mobile Search Toggle */}
                <button
                  className="btn btn-sm d-xl-none nav-mobile-search-btn"
                  type="button"
                  onClick={() => setMobileSearchOpen(!mobileSearchOpen)}
                  style={{ color: 'var(--text)', padding: '0 4px', boxShadow: 'none' }}
                  title={t('search')}
                >
                  <i className="fas fa-search"></i>
                </button>

                {/* Theme & Language Pill */}
                <div className="d-flex align-items-center mx-1 gap-1 nav-util-pill">
                  <button
                    type="button"
                    onClick={toggleTheme}
                    className="btn btn-sm"
                    style={{ padding: '0 4px', boxShadow: 'none' }}
                    title="Toggle Dark Mode"
                    aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
                    aria-pressed={theme === 'dark'}
                  >
                    <i className={`fas ${theme === 'dark' ? 'fa-sun' : 'fa-moon'} darkModeIcon`}></i>
                  </button>
                  <div className="nav-util-divider"></div>
                  <button
                    type="button"
                    onClick={() => setLanguage('en')}
                    className="text-decoration-none d-flex align-items-center gap-1 border-0 bg-transparent p-0"
                    title="English"
                    style={{ transition: 'all 0.2s', cursor: 'pointer' }}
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
                  <div className="nav-util-divider"></div>
                  <button
                    type="button"
                    onClick={() => setLanguage('rw')}
                    className="text-decoration-none d-flex align-items-center gap-1 border-0 bg-transparent p-0"
                    title="Kinyarwanda"
                    style={{ transition: 'all 0.2s', cursor: 'pointer' }}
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

                {/* User Sign In / Staff Badge + Profile Dropdown (matching legacy-php-new/includes/header.php) */}
                {isAuthenticated && user ? (
                  <>
                    {(isAdmin || isStoreManager) && (
                      <Link
                        href="/admin"
                        className="btn btn-sm d-none d-sm-inline-flex align-items-center gap-1 text-white shadow-sm ms-1 text-decoration-none"
                        style={{
                          background: 'linear-gradient(135deg, #02387e, #0284c7)',
                          border: 'none',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          padding: '5px 12px',
                          borderRadius: '50px',
                          whiteSpace: 'nowrap',
                        }}
                        title="Admin Dashboard"
                      >
                        <i className="fas fa-shield-alt text-warning"></i>
                        <span>Admin</span>
                      </Link>
                    )}
                    {isRider && !isAdmin && !isStoreManager && (
                      <Link
                        href="/rider"
                        className="btn btn-sm d-none d-sm-inline-flex align-items-center gap-1 text-white shadow-sm ms-1 text-decoration-none"
                        style={{
                          background: 'linear-gradient(135deg, #0f766e, #0891b2)',
                          border: 'none',
                          fontSize: '0.78rem',
                          fontWeight: 700,
                          padding: '5px 12px',
                          borderRadius: '50px',
                          whiteSpace: 'nowrap',
                        }}
                        title="Rider Portal"
                      >
                        <i className="fas fa-motorcycle"></i>
                        <span>Rider</span>
                      </Link>
                    )}
                    <div className="dropdown d-none d-md-inline-block ms-1 header-popover" ref={userMenuRef}>
                      {(() => {
                        const rawAvatar = user.profile_picture?.trim() || '';
                        const avatarSrc = rawAvatar
                          ? rawAvatar.startsWith('http') || rawAvatar.startsWith('/')
                            ? rawAvatar
                            : `/uploads/${rawAvatar.replace(/^\/?uploads\//i, '')}`
                          : '';
                        const showAvatar = Boolean(avatarSrc && !avatarFailed);
                        const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || 'User';
                        return (
                          <>
                            <button
                              className="btn-nav-cart text-decoration-none d-inline-flex p-0 align-items-center justify-content-center"
                              type="button"
                              id="userMenuDropdown"
                              onClick={() => {
                                setUserMenuOpen(open => !open);
                                setNotificationsOpen(false);
                              }}
                              style={{ width: '36px', height: '36px', borderRadius: '50%', overflow: 'hidden' }}
                              title={fullName}
                              aria-label="User Menu"
                              aria-expanded={userMenuOpen}
                            >
                              {showAvatar ? (
                                <img
                                  src={avatarSrc}
                                  alt={fullName}
                                  style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                                  onError={() => setAvatarFailed(true)}
                                />
                              ) : (
                                <i className="fas fa-user"></i>
                              )}
                            </button>
                            <ul className={`dropdown-menu dropdown-menu-end shadow legacy-user-menu ${userMenuOpen ? 'show' : ''}`} aria-labelledby="userMenuDropdown">
                              <li>
                                <div className="dropdown-item-text small text-muted">
                                  {t('signed_in_as')} <strong>{fullName}</strong>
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
                                  {t('logout')}
                                </button>
                              </li>
                            </ul>
                          </>
                        );
                      })()}
                    </div>
                  </>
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
                <div className="container py-2 pb-3 position-relative">
                  <form onSubmit={handleSearch} className="m-0 p-0 d-flex gap-2">
                    <input
                      type="text"
                      name="search"
                      className="form-control form-control-sm border-0 shadow-sm"
                      placeholder={t('search_placeholder')}
                      style={{ borderRadius: '8px' }}
                      value={searchQuery}
                      onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                      onChange={e => setSearchQuery(e.target.value)}
                      autoComplete="off"
                      autoFocus
                    />
                    <button type="submit" className="btn btn-sm btn-primary" style={{ borderRadius: '8px' }}>
                      <i className="fas fa-search"></i>
                    </button>
                  </form>
                  {showSuggestions && suggestions.length > 0 && (
                    <div className="zora-search-suggestions shadow-lg mt-1" style={{ left: '12px', right: '12px', width: 'auto' }}>
                      {suggestions.map(item => (
                        <Link
                          key={item.id}
                          href={productUrl(item.id)}
                          className="zora-suggestion-item"
                          onClick={() => {
                            setShowSuggestions(false);
                            setMobileSearchOpen(false);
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
                    </div>
                  )}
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
