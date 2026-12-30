'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ProductCard } from '@/components/product/ProductCard';
import { SupportChatWidget } from '@/components/chat/SupportChatWidget';
import { useLanguage } from '@/context/LanguageContext';
import { Product, Category, StoreSettings } from '@/types';
import { SEED_CATEGORIES, SEED_PRODUCTS, SEED_SETTINGS } from '@/lib/data/seed';
import { getFestiveState } from '@/lib/festive';

function uploadUrl(image: string) {
  return `/uploads/${image.replace(/^\/?uploads\//i, '').replace(/^\/+/, '')}`;
}

async function readJson(response: Response) {
  const text = await response.text();
  if (!response.ok) throw new Error(`API request failed (${response.status})`);
  try { return JSON.parse(text); } catch { throw new Error('API returned invalid JSON'); }
}

export default function HomePage() {
  const { lang, t } = useLanguage();
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [newArrivals, setNewArrivals] = useState<Product[]>(
    [...SEED_PRODUCTS]
      .sort((a, b) => new Date(b.created_at).getTime() - new Date(a.created_at).getTime())
      .slice(0, 15)
  );
  const [allProducts, setAllProducts] = useState<Product[]>(
    SEED_PRODUCTS.slice(0, 10)
  );
  const [totalProducts, setTotalProducts] = useState(SEED_PRODUCTS.length);
  const [offset, setOffset] = useState(10);
  const [loadingMore, setLoadingMore] = useState(false);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [loadedCategories, setLoadedCategories] = useState<Record<number, boolean>>({});
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [settings, setSettings] = useState<StoreSettings | null>(SEED_SETTINGS);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [navigationError, setNavigationError] = useState('');
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(true);
  const categoriesTrack = useRef<HTMLDivElement>(null);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const isLoadingRef = useRef(false);

  const LIMIT = 10;

  useEffect(() => {
    const error = new URLSearchParams(window.location.search).get('error');
    if (error) setNavigationError(error);
  }, []);

  useEffect(() => {
    let isMounted = true;

    // Concurrent parallel fetch with server-side in-memory caching for sub-50ms data load
    Promise.all([
      fetch('/api/categories').then(readJson).catch(() => null),
      fetch('/api/products?limit=15&sort=newest&availableOnly=true').then(readJson).catch(() => null),
      fetch(`/api/products?limit=${LIMIT}&offset=0&sort=id_asc&availableOnly=true`).then(readJson).catch(() => null),
      fetch('/api/settings', { cache: 'no-store' }).then(readJson).catch(() => null)
    ]).then(([catData, newData, allData, setData]) => {
      if (!isMounted) return;

      setCategoriesLoading(false);

      if (catData?.status === 'success' && Array.isArray(catData.categories) && catData.categories.length > 0) {
        setCategories(catData.categories);
      }
      if (newData?.status === 'success' && Array.isArray(newData.products) && newData.products.length > 0) {
        setNewArrivals(newData.products);
      }
      if (allData?.status === 'success' && Array.isArray(allData.products) && allData.products.length > 0) {
        setAllProducts(allData.products);
        setTotalProducts(allData.total || allData.products.length);
        setOffset(allData.products.length);
      }
      if (setData?.status === 'success' && setData.settings) {
        setSettings(setData.settings);
      }
    });

    const onSettingsUpdated = () => {
      fetch('/api/settings', { cache: 'no-store' })
        .then(readJson)
        .then(d => {
          if (isMounted && d?.status === 'success' && d.settings) setSettings(d.settings);
        })
        .catch(() => null);
    };
    window.addEventListener('zora:settings-updated', onSettingsUpdated);
    const tick = window.setInterval(() => setNowMs(Date.now()), 30000);

    return () => {
      isMounted = false;
      window.removeEventListener('zora:settings-updated', onSettingsUpdated);
      window.clearInterval(tick);
    };
  }, []);

  const handleLoadMore = async () => {
    if (isLoadingRef.current || loadingMore || allProducts.length >= totalProducts) return;
    isLoadingRef.current = true;
    setLoadingMore(true);
    setLoadMoreError(false);
    try {
      const res = await fetch(`/api/products?limit=${LIMIT}&offset=${offset}&sort=id_asc&availableOnly=true`);
      if (!res.ok) throw new Error(`Product request failed with status ${res.status}`);
      const data = await readJson(res);
      if (data?.status !== 'success' || !Array.isArray(data.products)) {
        throw new Error(data?.message || 'Unable to load more products.');
      }
      if (data.products.length === 0) {
        setTotalProducts(allProducts.length);
      } else {
        setAllProducts(prev => [...prev, ...data.products]);
        setOffset(prev => prev + data.products.length);
        if (typeof data.total === 'number') setTotalProducts(data.total);
      }
    } catch (error) {
      console.error('Failed to load more products:', error);
      setLoadMoreError(true);
    } finally {
      isLoadingRef.current = false;
      setLoadingMore(false);
    }
  };

  const hasMore = allProducts.length < totalProducts;

  const updateCatArrows = () => {
    const el = categoriesTrack.current;
    if (!el) return;
    setCanScrollPrev(el.scrollLeft > 4);
    setCanScrollNext(el.scrollLeft + el.clientWidth < el.scrollWidth - 4);
  };

  const scrollCategories = (dir: number) => {
    const el = categoriesTrack.current;
    if (!el) return;
    const step = Math.max(240, Math.round(el.clientWidth * 0.72));
    el.scrollBy({ left: dir * step, behavior: 'smooth' });
  };

  useEffect(() => {
    updateCatArrows();
    const el = categoriesTrack.current;
    if (!el) return;
    el.addEventListener('scroll', updateCatArrows, { passive: true });
    window.addEventListener('resize', updateCatArrows);
    return () => {
      el.removeEventListener('scroll', updateCatArrows);
      window.removeEventListener('resize', updateCatArrows);
    };
  }, [categories]);

  useEffect(() => {
    if (!hasMore || loadMoreError) return;
    const sentinel = sentinelRef.current;
    if (!sentinel || typeof IntersectionObserver === 'undefined') return;
    const observer = new IntersectionObserver(
      entries => {
        if (entries.some(e => e.isIntersecting)) {
          void handleLoadMore();
        }
      },
      { rootMargin: '450px 0px' }
    );
    observer.observe(sentinel);
    return () => observer.disconnect();
  }, [hasMore, offset, loadMoreError]);

  const heroCategories = categories.length >= 4 
    ? categories.slice(0, 4) 
    : [
        { id: '1', name: 'Accessories', icon: 'fas fa-gem', image: '' },
        { id: '2', name: 'Fashion', icon: 'fas fa-tshirt', image: '' },
        { id: '3', name: 'Electronics', icon: 'fas fa-headphones', image: '' },
        { id: '4', name: 'Sports', icon: 'fas fa-futbol', image: '' },
      ];

  return (
    <>
      <Header />
      {navigationError && (
        <div className="container mt-3">
          <div className="alert alert-danger mb-0" role="alert">{navigationError}</div>
        </div>
      )}
      {/* ===== HERO SECTION (MATCHING LEGACY-PHP-NEW) ===== */}
      {(() => {
        const heroFestive = getFestiveState(settings, nowMs);
        return (
      <div className="container home-hero-container my-1 my-md-2">
        <section
          className={`hero shadow-sm${heroFestive.heroOn ? ` hero-holiday hero-holiday-${heroFestive.style}` : ''}`}
        >
          <div className="hero-grid-lines"></div>
          {heroFestive.heroOn && (
            <>
              <div className="hero-holiday-lights" aria-hidden="true">
                {Array.from({ length: 18 }).map((_, hli) => (
                  <span
                    key={hli}
                    className={`footer-light-bulb bulb-${hli % 4}`}
                    style={{ ['--bulb-delay' as any]: `${((hli % 6) * 0.35).toFixed(2)}s` }}
                  />
                ))}
              </div>
              <div className="hero-holiday-fx" aria-hidden="true">
                {[
                  { left: 6, dur: 8.5, delay: 0.2, size: 13, op: 0.55, sway: 14 },
                  { left: 15, dur: 10.2, delay: 2.1, size: 10, op: 0.42, sway: -12 },
                  { left: 25, dur: 9.0, delay: 3.6, size: 14, op: 0.5, sway: 16 },
                  { left: 36, dur: 11.4, delay: 1.1, size: 11, op: 0.38, sway: -14 },
                  { left: 48, dur: 8.8, delay: 2.9, size: 15, op: 0.48, sway: 12 },
                  { left: 59, dur: 10.6, delay: 0.7, size: 10, op: 0.4, sway: -15 },
                  { left: 70, dur: 9.4, delay: 4.2, size: 14, op: 0.52, sway: 14 },
                  { left: 81, dur: 11.0, delay: 1.8, size: 11, op: 0.4, sway: -10 },
                  { left: 91, dur: 8.9, delay: 3.1, size: 13, op: 0.5, sway: 12 },
                ].map(hf => (
                  <span
                    key={hf.left}
                    className="hero-flake"
                    style={{
                      left: `${hf.left}%`,
                      ['--flake-dur' as any]: `${hf.dur}s`,
                      ['--flake-delay' as any]: `-${hf.delay}s`,
                      ['--flake-size' as any]: `${hf.size}px`,
                      ['--flake-op' as any]: hf.op,
                      ['--flake-sway' as any]: `${hf.sway}px`,
                    }}
                  >
                    {heroFestive.style === 'new_year' ? '✦' : '❄'}
                  </span>
                ))}
              </div>
            </>
          )}
          <div className="container-fluid px-4 px-md-5 py-3">
            <div className="row align-items-center justify-content-between g-3">
              <div className="col-lg-6 hero-content text-start">
                <h1
                  className="hero-title mb-4 text-start"
                  style={{
                    fontSize: 'clamp(1.75rem, 2.5vw, 2.25rem)',
                    fontWeight: 800,
                    color: '#ffffff',
                    lineHeight: 1.12
                  }}
                >
                  {t('welcome_to')}<br />
                  <span
                    style={{
                      fontStyle: 'italic',
                      fontWeight: 800,
                      color: '#ffffff',
                      textShadow: '0 2px 10px rgba(0,0,0,0.6)'
                    }}
                  >
                    Zora Online Shopping
                  </span>
                </h1>
                <div className="hero-buttons-wrap d-flex align-items-center justify-content-start gap-2 flex-wrap mt-0 pt-0">
                  <Link href="/shop" className="btn-hero text-decoration-none">
                    {t('shop_now')} <i className="fas fa-arrow-right ms-1"></i>
                  </Link>
                  <a href="#categories" className="btn-hero-outline text-decoration-none">
                    {t('browse_categories')}
                  </a>
                </div>
              </div>
              <div className="col-lg-5 d-none d-lg-block text-end">
                <div className="hero-visual ms-auto">
                  <div className="hero-circle ms-auto">
                    <div className="hero-product-cards">
                      {heroCategories.map((c, i) => (
                        <Link key={c.id || i} href={`/shop?category=${c.id}`} className="cube-face">
                          <div className="hero-mini-card">
                            {c.image ? (
                              <div className="hero-cat-img-wrap">
                                <img
                                  src={`/uploads/${c.image}`}
                                  className="hero-cat-img"
                                  alt={lang === 'rw' ? c.name_rw || c.name : c.name_en || c.name}
                                  onError={e => {
                                    (e.currentTarget as HTMLImageElement).style.display = 'none';
                                  }}
                                />
                                <div className="hero-cat-overlay"></div>
                              </div>
                            ) : (
                              <div className="icon">
                                <i className={c.icon || 'fas fa-layer-group'}></i>
                              </div>
                            )}
                            <div className="name">                            {lang === 'rw' ? c.name_rw || c.name : c.name_en || c.name}</div>
                          </div>
                        </Link>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>
      </div>
        );
      })()}

      {/* ===== NEW ARRIVALS (directly after Hero, matching legacy-php-new/index.php) ===== */}
      <section className="py-5 home-arrivals" style={{ background: 'var(--bg2)' }}>
        <div className="container px-1 px-md-2">
          <div className="d-flex justify-content-between align-items-end mb-4 flex-wrap gap-2">
            <div>
              <div className="section-eyebrow">{t('latest')}</div>
              <h2 className="section-title mb-0">{t('new_arrivals')}</h2>
            </div>
          </div>
          <div className="row g-3" aria-label="New arrivals">
            {newArrivals.map(p => (
              <div key={p.id} className="col-5th">
                <ProductCard
                  product={p}
                  storeOrderStatus={settings?.store_order_status}
                  storeOrderMessage={settings?.store_order_message}
                />
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== CATEGORIES ===== */}
      <section className="py-5" id="categories" style={{ background: 'var(--bg2)' }}>
        <div className="container px-1 px-md-2">
          <div className="text-center mb-4">
            <div>
              <div className="section-eyebrow">{t('what_we_offer')}</div>
              <h2 className="section-title mb-0">{t('shop_by_category')}</h2>
            </div>
            <div className="divider mx-auto mt-3"></div>
          </div>
          <div className="categories-carousel-wrapper position-relative">
            <button
              type="button"
              className={`cat-scroll-arrow cat-scroll-prev d-none d-md-flex${!canScrollPrev ? ' disabled' : ''}`}
              aria-label="Scroll left"
              onClick={() => scrollCategories(-1)}
            >
              <i className="fas fa-chevron-left"></i>
            </button>
            <div className="categories-scroll-container mt-2" ref={categoriesTrack} aria-label="Shop by category">
            {categoriesLoading ? (
              <div className="w-100 d-flex justify-content-center align-items-center py-5" aria-label="Loading categories">
                <div className="product-image-loader position-relative" style={{ width: '3rem', height: '3rem' }}>
                  <span className="product-image-spinner"></span>
                </div>
              </div>
            ) : categories.filter(category => !category.parent_id).map(c => {
              const categoryImage = c.image?.trim();
              const categoryName = lang === 'rw' ? c.name_rw || c.name : c.name_en || c.name;
              return (
                <Link key={c.id} href={`/shop?category=${c.id}`} className="text-decoration-none flex-shrink-0">
                  <div className="cat-card-small">
                    <div className="cat-image-placeholder">
                      <i className={c.icon || 'fas fa-box'}></i>
                    </div>
                    {categoryImage && (
                      <img
                        src={uploadUrl(categoryImage)}
                        className="cat-image"
                        alt={categoryName}
                        loading="lazy"
                        onLoad={() => setLoadedCategories(current => ({ ...current, [c.id]: true }))}
                        onError={event => {
                          setLoadedCategories(current => ({ ...current, [c.id]: true }));
                          event.currentTarget.style.display = 'none';
                        }}
                      />
                    )}
                    {categoryImage && !loadedCategories[c.id] && (
                      <div className="product-image-loader" aria-label="Loading category image">
                        <span className="product-image-spinner"></span>
                      </div>
                    )}
                    <div className="cat-name">{categoryName}</div>
                  </div>
                </Link>
              );
            })}
            </div>
            <button
              type="button"
              className={`cat-scroll-arrow cat-scroll-next d-none d-md-flex${!canScrollNext ? ' disabled' : ''}`}
              aria-label="Scroll right"
              onClick={() => scrollCategories(1)}
            >
              <i className="fas fa-chevron-right"></i>
            </button>
          </div>
        </div>
      </section>

      {/* ===== ALL PRODUCTS ===== */}
      <section className="py-5">
        <div className="container px-1 px-md-2">
          <div className="text-center mb-5">
            <div className="section-eyebrow">{t('explore')}</div>
            <h2 className="section-title">{t('all_products')}</h2>
            <div className="divider mx-auto mt-3"></div>
          </div>
          <div className="row g-3" id="allProductsGrid">
            {allProducts.map(p => (
              <div key={p.id} className="col-5th">
                <ProductCard
                  product={p}
                  storeOrderStatus={settings?.store_order_status}
                  storeOrderMessage={settings?.store_order_message}
                />
              </div>
            ))}
          </div>
          {hasMore && (
            <div ref={sentinelRef} className="text-center py-4" aria-live="polite">
              {loadingMore && (
                <div className="d-inline-flex align-items-center justify-content-center gap-2 text-muted small">
                  <span className="spinner-border spinner-border-sm text-primary" role="status" aria-hidden="true"></span>
                  <span>Loading more products...</span>
                </div>
              )}
              {loadMoreError && (
                <div className="mt-2">
                  <p className="text-danger small mb-2" role="alert">Could not load more products.</p>
                  <button
                    type="button"
                    onClick={handleLoadMore}
                    className="btn-hero text-decoration-none px-4 py-2 border-0"
                  >
                    Try Again
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>

      {/* FLOATING CHAT POPUP WIDGET */}
      <SupportChatWidget />

      {/* FOOTER & MOBILE BOTTOM NAV */}
      <Footer />
    </>
  );
}
