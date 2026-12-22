'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ProductCard } from '@/components/product/ProductCard';
import { SupportChatWidget } from '@/components/chat/SupportChatWidget';
import { Product, Category, StoreSettings } from '@/types';
import { SEED_CATEGORIES, SEED_PRODUCTS, SEED_SETTINGS } from '@/lib/data/seed';

function uploadUrl(image: string) {
  return `/uploads/${image.replace(/^\/?uploads\//i, '').replace(/^\/+/, '')}`;
}

export default function HomePage() {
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
  const [loadMoreError, setLoadMoreError] = useState(false);
  const [settings, setSettings] = useState<StoreSettings | null>(SEED_SETTINGS);
  const newArrivalsTrack = useRef<HTMLDivElement>(null);
  const categoriesTrack = useRef<HTMLDivElement>(null);

  const LIMIT = 10;

  useEffect(() => {
    let isMounted = true;

    // Concurrent parallel fetch with server-side in-memory caching for sub-50ms data load
    Promise.all([
      fetch('/api/categories').then(r => r.json()).catch(() => null),
      fetch('/api/products?limit=15&sort=newest').then(r => r.json()).catch(() => null),
      fetch(`/api/products?limit=${LIMIT}&offset=0`).then(r => r.json()).catch(() => null),
      fetch('/api/admin/settings').then(r => r.json()).catch(() => null)
    ]).then(([catData, newData, allData, setData]) => {
      if (!isMounted) return;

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
      const res = await fetch(`/api/products?limit=${LIMIT}&offset=${offset}`);
      if (!res.ok) throw new Error(`Product request failed with status ${res.status}`);
      const data = await res.json();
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

      {/* ===== HERO SECTION (MATCHING 57fa2c9 EXACTLY) ===== */}
      <div className="container home-hero-container my-1 my-md-2">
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

      {/* ===== NEW ARRIVALS ===== */}
      <section className="py-5 home-arrivals" style={{ background: 'var(--bg2)' }}>
        <div className="container px-1 px-md-2">
          <div className="d-flex justify-content-between align-items-end mb-4">
            <div>
              <div className="section-eyebrow">Latest</div>
              <h2 className="section-title mb-0">New Arrivals</h2>
            </div>
            <div className="new-arrivals-controls">
              <button
                type="button"
                className="new-arrivals-scroll-button"
                onClick={() => newArrivalsTrack.current?.scrollBy({ left: 320, behavior: 'smooth' })}
                aria-label="Scroll new arrivals right"
              >
                <i className="fas fa-chevron-right" aria-hidden="true"></i>
              </button>
            </div>
          </div>
          <div className="new-arrivals-track" ref={newArrivalsTrack} aria-label="New arrivals">
            {newArrivals.map(p => (
              <div key={p.id} className="new-arrival-item">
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
          <div className="d-flex justify-content-between align-items-end mb-4">
            <div>
              <div className="section-eyebrow">What We Offer</div>
              <h2 className="section-title mb-0">Shop by Category</h2>
            </div>
            <button
              type="button"
              className="new-arrivals-scroll-button"
              onClick={() => categoriesTrack.current?.scrollBy({ left: 320, behavior: 'smooth' })}
              aria-label="Scroll categories right"
            >
              <i className="fas fa-chevron-right" aria-hidden="true"></i>
            </button>
          </div>
          <div className="categories-scroll-container mt-2" ref={categoriesTrack} aria-label="Shop by category">
            {categories.map(c => {
              const productImage = [...newArrivals, ...allProducts]
                .find(product => product.category_id === c.id && product.image && product.image !== 'default_product.jpg')?.image;
              const categoryImage = c.image?.trim() || productImage;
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
                        alt={c.name}
                        loading="lazy"
                        onError={event => {
                          const image = event.currentTarget;
                          if (productImage && categoryImage !== productImage && !image.dataset.fallbackTried) {
                            image.dataset.fallbackTried = 'true';
                            image.src = uploadUrl(productImage);
                          } else {
                            image.style.display = 'none';
                          }
                        }}
                      />
                    )}
                    <div className="cat-name">{c.name}</div>
                  </div>
                </Link>
              );
            })}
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
              {loadMoreError && (
                <p className="text-danger mb-3" role="alert">
                  Could not load more products. Please try again.
                </p>
              )}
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
                <span className="btn-text">{loadingMore ? 'Loading...' : loadMoreError ? 'Try Again' : 'Load More Products'}</span>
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
