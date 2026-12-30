'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ProductCard } from '@/components/product/ProductCard';
import { Product, Category } from '@/types';
import { useLanguage } from '@/context/LanguageContext';
import { productUrl } from '@/lib/productUrl';
import Swal from 'sweetalert2';

function ShopContent() {
  const searchParams = useSearchParams();
  const initialCategory = searchParams.get('category') ? Number(searchParams.get('category')) : null;
  const initialSearch = searchParams.get('search') || '';
  const initialSortParam = searchParams.get('sort') || 'default';
  const initialSort = initialSortParam === 'price-asc' ? 'price_asc' : initialSortParam === 'price-desc' ? 'price_desc' : initialSortParam;
  const dealsOnly = searchParams.get('deals') === '1';
  const promoCouponParam = (searchParams.get('coupon') || '').trim().toUpperCase();

  useEffect(() => {
    if (!promoCouponParam) return;
    let cancelled = false;
    fetch(`/api/coupons?code=${encodeURIComponent(promoCouponParam)}`)
      .then(r => r.json())
      .then(d => {
        if (cancelled) return;
        const c = d?.coupon;
        const detailHtml = c
          ? `Use code <strong>${promoCouponParam}</strong> at checkout for <strong>${
              c.discount_type === 'percentage'
                ? `${c.discount_value}% OFF`
                : `${Number(c.discount_value).toLocaleString()} RWF OFF`
            }</strong>${Number(c.min_spend || 0) > 0 ? ` (min spend ${Number(c.min_spend).toLocaleString()} RWF)` : ''}.`
          : `Use code <strong>${promoCouponParam}</strong> in your cart or checkout to claim your promotion.`;
        void Swal.fire({
          icon: 'success',
          title: 'Promotion Coupon Ready!',
          html: detailHtml,
          confirmButtonText: 'Copy Code & Shop',
          confirmButtonColor: '#02387e',
          showCancelButton: true,
          cancelButtonText: 'Continue Shopping',
        }).then(res => {
          if (res.isConfirmed && navigator.clipboard) {
            void navigator.clipboard.writeText(promoCouponParam).catch(() => {});
          }
        });
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [promoCouponParam]);

  const { lang, t } = useLanguage();
  const [products, setProducts] = useState<Product[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategories, setSelectedCategories] = useState<number[]>(initialCategory ? [initialCategory] : []);
  const [search, setSearch] = useState<string>(initialSearch);
  const [sort, setSort] = useState<string>(initialSort);
  const [loading, setLoading] = useState(true);
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);
  const [expandedParents, setExpandedParents] = useState<Record<number, boolean>>({});
  const [suggestions, setSuggestions] = useState<Array<{ id: number; name: string; price: number; discount_price?: number | null; discount_expiry?: string | null; image: string; cat_name?: string; matched_tag?: string | null }>>([]);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const searchBoxRef = React.useRef<HTMLFormElement>(null);

  // Sync URL query params when searching from the navbar while already on /shop
  useEffect(() => {
    setSearch(initialSearch);
  }, [initialSearch]);

  useEffect(() => {
    if (initialCategory) {
      setSelectedCategories([initialCategory]);
    }
  }, [initialCategory]);

  useEffect(() => {
    const q = search.trim();
    if (q.length < 2) {
      setSuggestions([]);
      return;
    }
    const controller = new AbortController();
    const timer = setTimeout(() => {
      fetch(`/api/products/suggestions?q=${encodeURIComponent(q)}`, { signal: controller.signal, cache: 'no-store' })
        .then(r => r.json())
        .then(d => {
          if (!controller.signal.aborted && d?.status === 'success' && Array.isArray(d.suggestions)) {
            setSuggestions(d.suggestions);
          }
        })
        .catch(() => {});
    }, 160);
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [search]);

  useEffect(() => {
    const onOutside = (e: MouseEvent) => {
      if (!searchBoxRef.current?.contains(e.target as Node)) setShowSuggestions(false);
    };
    document.addEventListener('mousedown', onOutside);
    return () => document.removeEventListener('mousedown', onOutside);
  }, []);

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
          let list: Product[] = data.products || [];
          if (dealsOnly) {
            list = list.filter(p => {
              if (!p.discount_price || p.discount_price <= 0) return false;
              if (!p.discount_expiry || p.discount_expiry.startsWith('0000-00-00')) return true;
              const exp = Date.parse(p.discount_expiry);
              return Number.isNaN(exp) || exp > Date.now();
            });
          }
          setProducts(list);
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, [selectedCategories, search, sort, dealsOnly]);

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
                              {lang === 'rw' ? parent.name_rw || parent.name : parent.name_en || parent.name}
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
                                  {lang === 'rw' ? child.name_rw || child.name : child.name_en || child.name}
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
                  ref={searchBoxRef}
                  onSubmit={event => {
                    event.preventDefault();
                    setShowSuggestions(false);
                  }}
                  className="d-flex align-items-center search-autocomplete-form shop-search-form"
                >
                  <div className="input-group shop-search-group">
                    <input
                      type="search"
                      name="search"
                      className="form-control shop-search-input"
                      placeholder={t('search_placeholder')}
                      value={search}
                      onFocus={() => suggestions.length > 0 && setShowSuggestions(true)}
                      onChange={event => {
                        setSearch(event.target.value);
                        setShowSuggestions(true);
                      }}
                      autoComplete="off"
                    />
                    <button className="btn btn-accent shop-search-button" type="submit" aria-label={t('search_placeholder')}>
                      <i className="fas fa-search"></i>
                    </button>
                    {showSuggestions && suggestions.length > 0 && (
                      <div className="zora-search-suggestions shop-search-suggestions shadow-lg" role="listbox">
                        {suggestions.map(item => {
                          const expMs = item.discount_expiry && !item.discount_expiry.startsWith('0000-00-00')
                            ? Date.parse(item.discount_expiry)
                            : Number.NaN;
                          const hasDiscount = Boolean(
                            item.discount_price && item.discount_price > 0 && (Number.isNaN(expMs) || expMs > Date.now())
                          );
                          const effPrice = hasDiscount ? Number(item.discount_price) : Number(item.price || 0);
                          return (
                            <Link
                              key={item.id}
                              href={productUrl(item.id)}
                              className="zora-suggestion-item"
                              onClick={() => setShowSuggestions(false)}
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
                                  {item.matched_tag && <span className="ms-1 opacity-75">· #{item.matched_tag}</span>}
                                </div>
                              </div>
                            </Link>
                          );
                        })}
                      </div>
                    )}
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
