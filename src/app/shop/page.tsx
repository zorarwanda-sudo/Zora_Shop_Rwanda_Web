'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ProductCard } from '@/components/product/ProductCard';
import { Product, Category } from '@/types';
import { useLanguage } from '@/context/LanguageContext';

function ShopContent() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get('category') ? Number(searchParams.get('category')) : null;
  const initialSearch = searchParams.get('search') || '';
  const initialSort = searchParams.get('sort') || 'default';

  const { t } = useLanguage();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<number | null>(initialCategory);
  const [search, setSearch] = useState<string>(initialSearch);
  const [sort, setSort] = useState<string>(initialSort);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/categories')
      .then(res => res.json())
      .then(data => {
        if (data.status === 'success') setCategories(data.categories);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setLoading(true);
    let url = `/api/products?sort=${sort}`;
    if (selectedCategory) url += `&categoryId=${selectedCategory}`;
    if (search.trim()) url += `&search=${encodeURIComponent(search.trim())}`;

    fetch(url)
      .then(res => res.json())
      .then(data => {
        if (data.status === 'success') {
          setProducts(data.products);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [selectedCategory, search, sort]);

  const clearFilters = () => {
    setSelectedCategory(null);
    setSearch('');
    setSort('default');
  };

  return (
    <>
      <Header />

      <div className="container py-4">
        {/* Page Header */}
        <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
          <div>
            <h1 className="section-title mb-1" style={{ fontSize: '1.75rem', fontWeight: 800, color: 'var(--primary)' }}>
              {t('shop')}
            </h1>
            <p className="text-muted small mb-0">
              {products.length} {t('results_found')}
            </p>
          </div>

          <div className="d-flex align-items-center gap-2">
            <select
              className="form-select form-select-sm"
              value={sort}
              onChange={e => setSort(e.target.value)}
              style={{ width: 'auto', background: 'var(--card)', color: 'var(--text)', borderColor: 'var(--border)' }}
            >
              <option value="default">{t('sort_default')}</option>
              <option value="price_asc">{t('price_low_high')}</option>
              <option value="price_desc">{t('price_high_low')}</option>
              <option value="newest">{t('newest_arrivals')}</option>
            </select>

            {(selectedCategory !== null || search !== '' || sort !== 'default') && (
              <button
                type="button"
                onClick={clearFilters}
                className="btn btn-sm btn-outline-danger"
                style={{ borderRadius: '50px' }}
              >
                {t('clear_all')}
              </button>
            )}
          </div>
        </div>

        {/* Category Pills Bar */}
        <div className="d-flex gap-2 overflow-x-auto pb-3 mb-4">
          <button
            type="button"
            onClick={() => setSelectedCategory(null)}
            className="btn btn-sm text-nowrap"
            style={{
              borderRadius: '50px',
              padding: '6px 16px',
              fontWeight: 700,
              background: selectedCategory === null ? 'var(--accent)' : 'var(--bg3)',
              color: selectedCategory === null ? '#fff' : 'var(--text)',
              border: '1px solid var(--border)'
            }}
          >
            {t('all_products')}
          </button>
          {categories.map(c => (
            <button
              key={c.id}
              type="button"
              onClick={() => setSelectedCategory(c.id)}
              className="btn btn-sm text-nowrap d-flex align-items-center gap-1"
              style={{
                borderRadius: '50px',
                padding: '6px 16px',
                fontWeight: 600,
                background: selectedCategory === c.id ? 'var(--accent)' : 'var(--bg3)',
                color: selectedCategory === c.id ? '#fff' : 'var(--text)',
                border: '1px solid var(--border)'
              }}
            >
              <i className={c.icon} style={{ fontSize: '0.8rem' }}></i>
              <span>{c.name}</span>
            </button>
          ))}
        </div>

        {/* Product Grid */}
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status">
              <span className="visually-hidden">Loading...</span>
            </div>
          </div>
        ) : products.length === 0 ? (
          <div className="text-center py-5">
            <i className="fas fa-box-open fa-3x text-muted mb-3"></i>
            <h4 style={{ color: 'var(--text)' }}>{t('no_products_found')}</h4>
            <p className="text-muted">{t('clear_all')} and try exploring another category.</p>
            <button onClick={clearFilters} className="btn-hero btn-sm">
              {t('clear_all')}
            </button>
          </div>
        ) : (
          <div className="row g-3">
            {products.map(p => (
              <div key={p.id} className="col-6 col-sm-4 col-md-3 col-xl-custom-5">
                <ProductCard product={p} />
              </div>
            ))}
          </div>
        )}
      </div>

      <Footer />
    </>
  );
}

export default function ShopPage() {
  return (
    <Suspense fallback={<div className="container py-5 text-center"><div className="spinner-border text-primary" role="status"></div></div>}>
      <ShopContent />
    </Suspense>
  );
}
