'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ProductCard } from '@/components/product/ProductCard';
import { SupportChatWidget } from '@/components/chat/SupportChatWidget';
import { Product, Category, StoreSettings } from '@/types';
import { SEED_CATEGORIES, SEED_PRODUCTS, SEED_SETTINGS } from '@/lib/data/seed';

export default function HomePage() {
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [trendingProducts, setTrendingProducts] = useState<Product[]>(
    SEED_PRODUCTS.filter(p => p.is_featured).slice(0, 5)
  );
  const [newArrivals, setNewArrivals] = useState<Product[]>(
    [...SEED_PRODUCTS].reverse().slice(0, 5)
  );
  const [allProducts, setAllProducts] = useState<Product[]>(
    SEED_PRODUCTS.slice(0, 10)
  );
  const [totalProducts, setTotalProducts] = useState(SEED_PRODUCTS.length);
  const [offset, setOffset] = useState(10);
  const [loadingMore, setLoadingMore] = useState(false);
  const [settings, setSettings] = useState<StoreSettings | null>(SEED_SETTINGS);

  const LIMIT = 10;

  useEffect(() => {
    let isMounted = true;

    // Concurrent parallel fetch with server-side in-memory caching for sub-50ms data load
    Promise.all([
      fetch('/api/categories').then(r => r.json()).catch(() => null),
      fetch('/api/products?isFeatured=true&limit=5').then(r => r.json()).catch(() => null),
      fetch('/api/products?isNew=true&limit=5&sort=newest').then(r => r.json()).catch(() => null),
      fetch(`/api/products?limit=${LIMIT}&offset=0`).then(r => r.json()).catch(() => null),
      fetch('/api/admin/settings').then(r => r.json()).catch(() => null)
    ]).then(([catData, featData, newData, allData, setData]) => {
      if (!isMounted) return;

      if (catData?.status === 'success' && Array.isArray(catData.categories) && catData.categories.length > 0) {
        setCategories(catData.categories);
      }
      if (featData?.status === 'success' && Array.isArray(featData.products) && featData.products.length > 0) {
        setTrendingProducts(featData.products);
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
    try {
      const res = await fetch(`/api/products?limit=${LIMIT}&offset=${offset}`);
      const data = await res.json();
      if (data?.status === 'success' && Array.isArray(data.products) && data.products.length > 0) {
        setAllProducts(prev => [...prev, ...data.products]);
        setOffset(prev => prev + data.products.length);
      }
    } catch {
      // Keep existing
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

      {/* ===== HERO SECTION (MATCHING 57fa2c9 EXACTLY) ===== */}
      <div className="container my-1 my-md-2">
        <section className="hero shadow-sm">
          <div className="hero-grid-lines"></div>
          <div className="container-fluid px-4 px-md-5 py-3">
            <div className="row align-items-center justify-content-between g-3">
              <div className="col-lg-6 hero-content text-start">
                <h1
                  className="hero-title mb-2 text-start"
                  style={{
                    fontSize: 'clamp(1.35rem, 2.3vw, 1.75rem)',
                    fontWeight: 800,
                    color: '#ffffff',
                    lineHeight: 1.15
                  }}
                >
                  Welcome to<br />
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
                <div className="hero-buttons-wrap d-flex align-items-center justify-content-start gap-2 flex-wrap mt-3 pt-1">
                  <Link href="/shop" className="btn-hero text-decoration-none">
                    Shop Now <i className="fas fa-arrow-right ms-1"></i>
                  </Link>
                  <a href="#categories" className="btn-hero-outline text-decoration-none">
                    Browse Categories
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
                                  alt={c.name}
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
                            <div className="name">{c.name}</div>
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

      {/* ===== TRENDING PRODUCTS (HOT RIGHT NOW) ===== */}
      <section className="py-5" style={{ background: 'var(--bg2)' }}>
        <div className="container px-1 px-md-2">
          <div className="d-flex justify-content-between align-items-end mb-4 flex-wrap gap-2">
            <div>
              <div className="section-eyebrow">Hot Right Now</div>
              <h2 className="section-title">Trending Products</h2>
            </div>
          </div>
          <div className="row g-3">
            {trendingProducts.slice(0, 5).map(p => (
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

      {/* ===== TRENDING SEARCH ===== */}
      <section className="py-2" style={{ background: 'var(--bg3)', borderBottom: '1px solid var(--border)' }}>
        <div className="container px-2 d-flex align-items-center">
          <span
            className="text-muted-custom font-weight-bold me-2 text-sm text-uppercase letter-spacing-1 flex-shrink-0"
            style={{ fontSize: '0.75rem', color: 'var(--text3)' }}
          >
            Trending:
          </span>
          <div className="trending-searches-scroll">
            <Link href="/shop?search=headphones" className="category-pill-small">
              <i className="fas fa-headphones"></i> Headphones
            </Link>
            <Link href="/shop?search=watch" className="category-pill-small">
              <i className="fas fa-clock"></i> Watches
            </Link>
            <Link href="/shop?search=smartphone" className="category-pill-small">
              <i className="fas fa-mobile-alt"></i> Smartphones
            </Link>
            <Link href="/shop?search=shoes" className="category-pill-small">
              <i className="fas fa-shoe-prints"></i> Sneakers
            </Link>
          </div>
        </div>
      </section>

      {/* ===== CATEGORIES ===== */}
      <section className="py-5" id="categories" style={{ background: 'var(--bg2)' }}>
        <div className="container px-1 px-md-2">
          <div className="text-center mb-4">
            <div className="section-eyebrow">What We Offer</div>
            <h2 className="section-title">Shop by Category</h2>
            <div className="divider mx-auto mt-3"></div>
          </div>
          <div className="categories-scroll-container mt-2">
            {categories.slice(0, 8).map(c => (
              <Link key={c.id} href={`/shop?category=${c.id}`} className="text-decoration-none flex-shrink-0">
                <div className="cat-card-small">
                  {c.image ? (
                    <img
                      src={`/uploads/${c.image}`}
                      className="cat-image"
                      alt={c.name}
                      onError={e => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  ) : (
                    <div className="cat-image-placeholder">
                      <i className={c.icon || 'fas fa-box'}></i>
                    </div>
                  )}
                  <div className="cat-name">{c.name}</div>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      {/* ===== NEW ARRIVALS ===== */}
      <section className="py-5">
        <div className="container px-1 px-md-2">
          <div className="d-flex justify-content-between align-items-end mb-4 flex-wrap gap-2">
            <div>
              <div className="section-eyebrow">Just In</div>
              <h2 className="section-title">New Arrivals</h2>
            </div>
            <Link
              href="/shop?sort=newest"
              className="btn-hero-outline text-decoration-none"
              style={{ color: 'var(--text)', borderColor: 'var(--border)' }}
            >
              View All <i className="fas fa-arrow-right ms-1"></i>
            </Link>
          </div>
          <div className="row g-3">
            {newArrivals.slice(0, 5).map(p => (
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

      {/* ===== ALL PRODUCTS ===== */}
      <section className="py-5">
        <div className="container px-1 px-md-2">
          <div className="text-center mb-5">
            <div className="section-eyebrow">Explore</div>
            <h2 className="section-title">All Products</h2>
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
          {hasMore && (
            <div className="text-center mt-5" id="loadMoreWrap">
              <button
                type="button"
                id="loadMoreProductsBtn"
                onClick={handleLoadMore}
                disabled={loadingMore}
                className="btn-hero text-decoration-none px-5 py-3 border-0"
                style={{
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '8px'
                }}
              >
                <span className="btn-text">{loadingMore ? 'Loading...' : 'Load More Products'}</span>
                {loadingMore && <span className="spinner-border spinner-border-sm" role="status" aria-hidden="true"></span>}
              </button>
            </div>
          )}
          {!hasMore && allProducts.length > 0 && (
            <div className="text-center mt-4">
              <p className="text-muted fw-bold">
                <i className="fas fa-check-circle text-success me-1"></i> All products loaded
              </p>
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
