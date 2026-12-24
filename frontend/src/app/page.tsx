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
  const [navigationError, setNavigationError] = useState('');
  const categoriesTrack = useRef<HTMLDivElement>(null);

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
      fetch('/api/admin/settings').then(readJson).catch(() => null)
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

    return () => {
      isMounted = false;
    };
  }, []);

  const handleLoadMore = async () => {
    if (loadingMore) return;
    setLoadingMore(true);
    setLoadMoreError(false);
    try {
      const res = await fetch(`/api/products?limit=${LIMIT}&offset=${offset}&sort=id_asc&availableOnly=true`);
      if (!res.ok) throw new Error(`Product request failed with status ${res.status}`);
      const data = await readJson(res);
      if (data?.status !== 'success' || !Array.isArray(data.products)) {
        throw new Error(data?.message || 'Unable to load more products.');
      }
      setAllProducts(prev => [...prev, ...data.products]);
      setOffset(prev => prev + data.products.length);
    } catch (error) {
      console.error('Failed to load more products:', error);
      setLoadMoreError(true);
    } finally {
      setLoadingMore(false);
    }
  };

  const hasMore = allProducts.length < totalProducts;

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
      <div className="container home-hero-container my-1 my-md-2">
        <section
          className={`hero shadow-sm${
            settings?.hero_holiday_enabled === '1' || settings?.hero_holiday_enabled === 'true'
              ? ` hero-holiday hero-holiday-${settings?.footer_holiday_style || 'christmas'}`
              : ''
          }`}
        >
          <div className="hero-grid-lines"></div>
          {(settings?.hero_holiday_enabled === '1' || settings?.hero_holiday_enabled === 'true') && (
            <div className="hero-holiday-fx" aria-hidden="true">
              {[8, 22, 37, 54, 68, 81, 92].map((left, i) => (
                <span
                  key={left}
                  className="footer-flake"
                  style={{
                    left: `${left}%`,
                    ['--flake-dur' as any]: `${9 + (i % 4) * 1.4}s`,
                    ['--flake-delay' as any]: `-${i * 1.3}s`,
                    ['--flake-size' as any]: `${11 + (i % 3) * 2}px`,
                    ['--flake-op' as any]: 0.38,
                    ['--flake-sway' as any]: `${i % 2 === 0 ? 12 : -12}px`,
                  }}
                >
                  {settings?.footer_holiday_style === 'new_year' ? '✦' : '❄'}
                </span>
              ))}
            </div>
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

      {/* ===== TRUST BADGES / PERKS (MATCHING LEGACY-PHP-NEW) ===== */}
      <section className="py-3 zora-trust-section" style={{ background: 'var(--bg)' }}>
        <div className="container px-1 px-md-2">
          <div className="row g-2 g-md-3">
            {[
              {
                icon: settings?.trust_badge_1_icon || 'fas fa-shipping-fast',
                title: lang === 'rw' ? (settings?.trust_badge_1_title_rw || settings?.perk_delivery_rw || 'Kugeza ku muryango vuba') : (settings?.trust_badge_1_title || settings?.perk_delivery_en || 'Fast Delivery'),
                subtitle: lang === 'rw' ? (settings?.trust_badge_1_subtitle_rw || 'Muri Kigali no mu Rwanda') : (settings?.trust_badge_1_subtitle || 'Across Kigali & Rwanda'),
              },
              {
                icon: settings?.trust_badge_2_icon || 'fas fa-shield-alt',
                title: lang === 'rw' ? (settings?.trust_badge_2_title_rw || settings?.perk_quality_rw || 'Ibicuruzwa byizewe') : (settings?.trust_badge_2_title || settings?.perk_quality_en || 'Quality Assured'),
                subtitle: lang === 'rw' ? (settings?.trust_badge_2_subtitle_rw || '100% umwimerere') : (settings?.trust_badge_2_subtitle || '100% checked items'),
              },
              {
                icon: settings?.trust_badge_3_icon || 'fas fa-undo-alt',
                title: lang === 'rw' ? (settings?.trust_badge_3_title_rw || settings?.perk_return_rw || 'Kugarura byoroshye') : (settings?.trust_badge_3_title || settings?.perk_return_en || 'Easy Returns'),
                subtitle: lang === 'rw' ? (settings?.trust_badge_3_subtitle_rw || 'Mu buryo bworoshye') : (settings?.trust_badge_3_subtitle || 'Hassle-free returns'),
              },
              {
                icon: settings?.trust_badge_4_icon || 'fas fa-lock',
                title: lang === 'rw' ? (settings?.trust_badge_4_title_rw || settings?.perk_payment_rw || 'Kwishyura neza') : (settings?.trust_badge_4_title || settings?.perk_payment_en || 'Secure Payment'),
                subtitle: lang === 'rw' ? (settings?.trust_badge_4_subtitle_rw || 'MoMo, Airtel & Cash') : (settings?.trust_badge_4_subtitle || 'MoMo, Airtel & Cash'),
              },
            ].map((badge, idx) => (
              <div key={idx} className="col-6 col-md-3">
                <div className="zora-trust-card h-100">
                  <div className="zora-trust-icon">
                    <i className={badge.icon} aria-hidden="true"></i>
                  </div>
                  <div className="min-w-0">
                    <div className="fw-bold small text-truncate" style={{ color: 'var(--text)' }}>{badge.title}</div>
                    <div className="text-muted text-truncate" style={{ fontSize: '0.72rem' }}>{badge.subtitle}</div>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ===== NEW ARRIVALS ===== */}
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
              <div key={p.id} className="col-6 col-sm-4 col-md-3 col-xl-custom-5">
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
              <div key={p.id} className="col-6 col-sm-4 col-md-3 col-xl-custom-5">
                <ProductCard
                  product={p}
                  storeOrderStatus={settings?.store_order_status}
                  storeOrderMessage={settings?.store_order_message}
                />
              </div>
            ))}
          </div>
          {allProducts.length > 0 && (
            <div className="text-center mt-5" id="loadMoreWrap">
              {loadMoreError && (
                <p className="text-danger mb-3" role="alert">
                  Could not load more products. Please try again.
                </p>
              )}
              <button
                type="button"
                id="loadMoreProductsBtn"
                onClick={handleLoadMore}
                disabled={loadingMore || !hasMore}
                className="btn-hero text-decoration-none px-5 py-3 border-0"
                style={{
                  cursor: loadingMore || !hasMore ? 'default' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px',
                  opacity: hasMore ? 1 : 0.6
                }}
              >
                <span className="btn-text">
                  {loadingMore ? 'Loading...' : loadMoreError ? 'Try Again' : hasMore ? t('load_more_products') : 'No More Products'}
                </span>
                {loadingMore && <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>}
              </button>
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
