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
  const [selectedCategories, setSelectedCategories] = useState<number[]>(initialCategory ? [initialCategory] : []);
  const [search, setSearch] = useState<string>(initialSearch);
  const [sort, setSort] = useState<string>(initialSort);
  const [loading, setLoading] = useState(true);
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);
  const [expandedParents, setExpandedParents] = useState<Record<number, boolean>>({});

  const readJson = async (response: Response) => {
    const text = await response.text();
    if (!response.ok) throw new Error(`API request failed (${response.status})`);
    try { return JSON.parse(text); } catch { throw new Error('API returned invalid JSON'); }
  };

  useEffect(() => {
    fetch('/api/categories')
      .then(readJson)
      .then(data => {
        if (data.status === 'success') setCategories(data.categories);
      })
      .catch(() => {});
  }, []);

  useEffect(() => {
    setCategoriesExpanded(!window.matchMedia('(max-width: 767.98px)').matches);
  }, []);

  useEffect(() => {
    setLoading(true);
    let url = `/api/products?sort=${sort}`;
    if (selectedCategories.length) url += `&categoryIds=${selectedCategories.join(',')}`;
    if (search.trim()) url += `&search=${encodeURIComponent(search.trim())}`;

    fetch(url)
      .then(readJson)
      .then(data => {
        if (data.status === 'success') {
          setProducts(data.products);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [selectedCategories, search, sort]);

  const clearFilters = () => {
    setSelectedCategories([]);
    setSearch('');
    setSort('default');
  };
  const parentCategories = categories.filter(category => !category.parent_id);
  const toggleParent = (categoryId: number) => {
    setExpandedParents(current => ({ ...current, [categoryId]: !current[categoryId] }));
  };
  const toggleCategory = (categoryId: number) => {
    setSelectedCategories(current => current.includes(categoryId)
      ? current.filter(id => id !== categoryId)
      : [...current, categoryId]);
  };

  return (
    <>
      <Header />

      <div className="container-fluid px-3 px-md-4 px-xl-5 shop-page pb-5">
        <div className="row g-4">
          <div className="col-lg-3">
            <div className="admin-card shop-filter-panel">
              <div className="admin-card-header shop-filter-header d-flex justify-content-between align-items-center">
                <span className="admin-card-title fw-bold" style={{ fontSize: '1.2rem' }}>{t('filter')}</span>
                <button
                  type="button"
                  onClick={clearFilters}
                  className="border-0 bg-transparent text-decoration-none"
                  style={{ color: 'var(--accent)', fontSize: '0.9rem' }}
                >
                  {t('clear_all')}
                </button>
              </div>
              <div className="shop-filter-body flex-grow-1">
                <div className="category-filter-heading">
                  <button
                    type="button"
                    className="category-filter-toggle w-100 justify-content-between align-items-center border-0 bg-transparent p-0"
                    aria-expanded={categoriesExpanded}
                    aria-controls="categoriesCollapse"
                    onClick={() => setCategoriesExpanded(expanded => !expanded)}
                  >
                    <span className="fw-bold" style={{ fontSize: '1.05rem' }}>{t('categories')}</span>
                    <i className={`fas fa-chevron-${categoriesExpanded ? 'up' : 'down'} text-muted`} style={{ fontSize: '0.8rem' }}></i>
                  </button>
                </div>
                <div id="categoriesCollapse" className={categoriesExpanded ? '' : 'd-none'}>
                  {parentCategories.map(parent => {
                    const children = categories.filter(category => category.parent_id === parent.id);
                    const showChildren = expandedParents[parent.id] || children.some(child => selectedCategories.includes(child.id));
                    return (
                      <React.Fragment key={parent.id}>
                        <div className="form-check mb-2 d-flex justify-content-between align-items-center category-parent-row">
                          <div className="d-flex align-items-center w-100">
                            <input
                              className="form-check-input me-2"
                              type="checkbox"
                              id={`cat_${parent.id}`}
                              checked={selectedCategories.includes(parent.id)}
                              onChange={() => toggleCategory(parent.id)}
                              style={{ cursor: 'pointer', width: '1.1rem', height: '1.1rem', borderColor: 'var(--text3)' }}
                            />
                            <label className="form-check-label flex-grow-1" htmlFor={`cat_${parent.id}`} style={{ fontSize: '0.95rem', cursor: 'pointer' }}>
                              {parent.name}
                            </label>
                            {children.length > 0 && (
                              <button
                                type="button"
                                className="category-toggle text-muted ms-2"
                                aria-expanded={Boolean(showChildren)}
                                aria-controls={`subCat_${parent.id}`}
                                onClick={() => toggleParent(parent.id)}
                              >
                                <i className={`fas fa-chevron-${showChildren ? 'up' : 'down'}`}></i>
                              </button>
                            )}
                          </div>
                        </div>
                        {children.length > 0 && (
                          <div className={`category-children ${showChildren ? '' : 'd-none'} ms-4 mb-2`} id={`subCat_${parent.id}`}>
                            {children.map(child => (
                              <div className="form-check mb-1" key={child.id}>
                                <input
                                  className="form-check-input"
                                  type="checkbox"
                                  id={`cat_${child.id}`}
                                  checked={selectedCategories.includes(child.id)}
                                  onChange={() => toggleCategory(child.id)}
                                  style={{ cursor: 'pointer', borderColor: 'var(--text3)' }}
                                />
                                <label className="form-check-label" htmlFor={`cat_${child.id}`} style={{ fontSize: '0.85rem', cursor: 'pointer', color: 'var(--text2)' }}>
                                  {child.name}
                                </label>
                              </div>
                            ))}
                          </div>
                        )}
                      </React.Fragment>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          <div className="col-lg-9 shop-results-column">
            <div className="shop-listing-header mb-4">
              <div className="shop-listing-title">
                <h2 className="section-title mb-1" style={{ fontSize: '1.8rem' }}>{t('all_products')}</h2>
                <span className="text-sm text-muted-custom d-block mb-3">
                  {products.length} {t('results_found')}
                </span>
              </div>
              <div className="shop-listing-controls">
                <form
                  onSubmit={event => event.preventDefault()}
                  className="d-flex align-items-center search-autocomplete-form shop-search-form"
                >
                  <div className="input-group shop-search-group">
                    <input
                      type="search"
                      name="search"
                      className="form-control shop-search-input"
                      placeholder={t('search_placeholder')}
                      value={search}
                      onChange={event => setSearch(event.target.value)}
                      autoComplete="off"
                    />
                    <button className="btn btn-accent shop-search-button" type="submit" aria-label={t('search_placeholder')}>
                      <i className="fas fa-search"></i>
                    </button>
                  </div>
                </form>
                <form id="sortForm" onSubmit={event => event.preventDefault()}>
                  <select
                    name="sort"
                    className="form-select-custom"
                    style={{ width: 'auto' }}
                    value={sort}
                    onChange={event => setSort(event.target.value)}
                  >
                    <option value="default">{t('sort_default')}</option>
                    <option value="price_asc">{t('price_low_high')}</option>
                    <option value="price_desc">{t('price_high_low')}</option>
                    <option value="newest">{t('newest_arrivals')}</option>
                  </select>
                </form>
              </div>
            </div>

            {loading ? (
              <div className="text-center py-5">
                <div className="spinner-border text-primary" role="status">
                  <span className="visually-hidden">Loading...</span>
                </div>
              </div>
            ) : products.length === 0 ? (
              <div className="col-12 text-center py-5">
                <i className="fas fa-box-open text-muted" style={{ fontSize: '3rem' }}></i>
                <p className="mt-3 text-muted-custom">{t('no_products_found')}</p>
              </div>
            ) : (
              <div className="row g-3">
                {products.map(product => (
                  <div key={product.id} className="col-6 col-sm-6 col-md-4 col-lg-3">
                    <ProductCard product={product} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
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
