'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import type { Product } from '@/types';
import Swal from 'sweetalert2';
import ActionMenu from '@/components/admin/ActionMenu';
import { AdminPagination, usePagination } from '@/components/admin/AdminPagination';
import { productUrl } from '@/lib/productUrl';

const imgUrl = (img?: string | null) => {
  if (!img) return '';
  if (img.startsWith('http') || img.startsWith('/')) return img;
  return `/uploads/${img}`;
};

export default function AdminInventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [filter, setFilter] = useState<'all' | 'out' | 'low' | 'ok'>('all');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const loadProducts = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/products?limit=500&status=all&sort=admin_default', {
        credentials: 'include',
        cache: 'no-store',
      });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !Array.isArray(data.products)) {
        throw new Error(data?.message || 'Unable to load inventory.');
      }
      setProducts(data.products);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load inventory.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadProducts();
  }, []);

  const counts = useMemo(() => {
    const out = products.filter((p) => p.stock <= 0).length;
    const low = products.filter((p) => p.stock > 0 && p.stock <= 10).length;
    const ok = products.filter((p) => p.stock > 10).length;
    return { total: products.length, out, low, ok };
  }, [products]);

  const filteredProducts = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = products.filter((p) => {
      if (q) {
        const hay = [
          p.name,
          p.cat_name || '',
          p.cat_name_en || '',
          p.cat_name_rw || '',
          p.parent_cat_name || '',
          p.parent_cat_name_en || '',
          p.parent_cat_name_rw || '',
          p.category_name || '',
        ].join(' ').toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filter === 'out') return p.stock <= 0;
      if (filter === 'low') return p.stock > 0 && p.stock <= 10;
      if (filter === 'ok') return p.stock > 10;
      return true;
    });
    // Out of stock (0) -> Low stock (1-10) -> Healthy (>10), ascending stock, newest ID
    return list.sort((a, b) => {
      const rank = (s: number) => (s <= 0 ? 0 : s <= 10 ? 1 : 2);
      const rDiff = rank(a.stock) - rank(b.stock);
      if (rDiff !== 0) return rDiff;
      if (a.stock !== b.stock) return a.stock - b.stock;
      return b.id - a.id;
    });
  }, [products, search, filter]);

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    const confirm = await Swal.fire({
      title: 'Delete selected products?',
      text: `Move ${selectedIds.length} product(s) to Trash?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Delete Selected',
    });
    if (!confirm.isConfirmed) return;
    await Promise.all(selectedIds.map((id) => fetch(`/api/products/${id}`, { method: 'DELETE', credentials: 'include' })));
    setSelectedIds([]);
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Selected products moved to Trash', timer: 1400, showConfirmButton: false });
    loadProducts();
  };

  const invPager = usePagination(filteredProducts, 12);
  const allChecked = filteredProducts.length > 0 && selectedIds.length === filteredProducts.length;
  const toggleAll = (checked: boolean) => setSelectedIds(checked ? filteredProducts.map((p) => p.id) : []);
  const toggleOne = (id: number) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <div>
      {loadError && (
        <div className="alert alert-danger border-0 shadow-sm rounded-3 mb-3 d-flex align-items-center justify-content-between gap-2">
          <span><i className="fas fa-exclamation-circle me-2"></i>{loadError}</span>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={loadProducts}>Retry</button>
        </div>
      )}

      {/* Executive Inventory KPI Cards (1:1 from screenshot) */}
      <div className="row g-2 mb-3">
        <div className="col-md-3 col-sm-6">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`inv-kpi-card is-blue${filter === 'all' ? ' is-active' : ''}`}
          >
            <div className="text-start">
              <div className="inv-kpi-label text-secondary">All Tracked</div>
              <div className="d-flex align-items-baseline gap-2 mt-1">
                <span className="inv-kpi-value">{counts.total.toLocaleString()}</span>
                <span className="inv-kpi-sub">Total</span>
              </div>
            </div>
            <div className="inv-kpi-icon bg-primary bg-opacity-10 text-primary">
              <i className="fas fa-boxes"></i>
            </div>
          </button>
        </div>

        <div className="col-md-3 col-sm-6">
          <button
            type="button"
            onClick={() => setFilter('out')}
            className={`inv-kpi-card is-red${filter === 'out' ? ' is-active' : ''}${counts.out > 0 ? ' has-tint-red' : ''}`}
          >
            <div className="text-start">
              <div className="inv-kpi-label text-danger">Out of Stock</div>
              <div className="d-flex align-items-baseline gap-2 mt-1">
                <span className="inv-kpi-value text-danger">{counts.out.toLocaleString()}</span>
                <span className="inv-kpi-sub text-danger">Restock</span>
              </div>
            </div>
            <div className="inv-kpi-icon bg-danger bg-opacity-10 text-danger">
              <i className="fas fa-exclamation-circle"></i>
            </div>
          </button>
        </div>

        <div className="col-md-3 col-sm-6">
          <button
            type="button"
            onClick={() => setFilter('low')}
            className={`inv-kpi-card is-amber${filter === 'low' ? ' is-active' : ''}${counts.low > 0 ? ' has-tint-amber' : ''}`}
          >
            <div className="text-start">
              <div className="inv-kpi-label" style={{ color: '#d97706' }}>Low Stock (&le;10)</div>
              <div className="d-flex align-items-baseline gap-2 mt-1">
                <span className="inv-kpi-value" style={{ color: '#d97706' }}>{counts.low.toLocaleString()}</span>
                <span className="inv-kpi-sub">Low</span>
              </div>
            </div>
            <div className="inv-kpi-icon bg-warning bg-opacity-10 text-warning">
              <i className="fas fa-exclamation-triangle"></i>
            </div>
          </button>
        </div>

        <div className="col-md-3 col-sm-6">
          <button
            type="button"
            onClick={() => setFilter('ok')}
            className={`inv-kpi-card is-green${filter === 'ok' ? ' is-active' : ''}`}
          >
            <div className="text-start">
              <div className="inv-kpi-label text-success">Healthy Stock</div>
              <div className="d-flex align-items-baseline gap-2 mt-1">
                <span className="inv-kpi-value text-success">{counts.ok.toLocaleString()}</span>
                <span className="inv-kpi-sub">&gt;10 Units</span>
              </div>
            </div>
            <div className="inv-kpi-icon bg-success bg-opacity-10 text-success">
              <i className="fas fa-check-circle"></i>
            </div>
          </button>
        </div>
      </div>

      {/* Search & Separate Pill Filter Controls (1:1 from screenshot) */}
      <div className="inv-toolbar-card mb-3">
        <div className="inv-search-wrap">
          <i className="fas fa-search inv-search-icon" aria-hidden="true"></i>
          <input
            type="search"
            className="inv-search-input"
            placeholder="Search product or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            aria-label="Search product or category"
          />
          {search && (
            <button
              type="button"
              className="inv-search-clear"
              onClick={() => setSearch('')}
              aria-label="Clear search"
            >
              <i className="fas fa-times"></i>
            </button>
          )}
        </div>
        <div className="inv-filter-pills" role="group" aria-label="Filter by stock status">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`inv-pill-btn is-all${filter === 'all' ? ' is-active' : ''}`}
          >
            All
          </button>
          <button
            type="button"
            onClick={() => setFilter('out')}
            className={`inv-pill-btn is-out${filter === 'out' ? ' is-active' : ''}`}
          >
            Out of Stock ({counts.out})
          </button>
          <button
            type="button"
            onClick={() => setFilter('low')}
            className={`inv-pill-btn is-low${filter === 'low' ? ' is-active' : ''}`}
          >
            Low Stock ({counts.low})
          </button>
          <button
            type="button"
            onClick={() => setFilter('ok')}
            className={`inv-pill-btn is-ok${filter === 'ok' ? ' is-active' : ''}`}
          >
            In Stock ({counts.ok})
          </button>
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="bulk-action-bar d-flex align-items-center justify-content-between p-2 px-3 mb-3 rounded-3 shadow-sm">
          <div className="d-flex align-items-center gap-2">
            <i className="fas fa-check-square text-primary"></i>
            <span className="fw-bold count-selected">{selectedIds.length} selected</span>
          </div>
          <button type="button" className="btn btn-sm btn-danger rounded-pill px-3" onClick={handleBulkDelete}>
            <i className="fas fa-trash-alt me-1"></i> Delete Selected
          </button>
        </div>
      )}

      {/* Inventory Table (1:1 from screenshot) */}
      <div className="admin-card admin-table-card overflow-hidden">
        <div className="table-responsive border-0">
          <table className="table admin-table inv-table align-middle mb-0">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>
                  <input type="checkbox" className="form-check-input" checked={allChecked} onChange={(e) => toggleAll(e.target.checked)} title="Select All" />
                </th>
                <th style={{ width: '52px' }}>No</th>
                <th style={{ width: '74px' }}>Image</th>
                <th>Product Details</th>
                <th>Category</th>
                <th>Price</th>
                <th style={{ width: '150px' }}>Current Stock</th>
                <th style={{ width: '185px' }}>Inventory Status</th>
                <th style={{ width: '72px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="text-center py-4 text-muted">
                    <div className="spinner-border spinner-border-sm text-primary me-2"></div> Loading inventory...
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center text-muted py-4">
                    No products found matching the criteria.
                  </td>
                </tr>
              ) : (
                invPager.paginatedItems.map((row, idx) => {
                  const rowNum = invPager.startIndex + idx + 1;
                  const stock = Number(row.stock || 0);
                  const rowClass = stock <= 0 ? 'inv-row-out' : stock <= 10 ? 'inv-row-low' : '';
                  const pillClass = stock <= 0 ? 'is-out' : stock <= 10 ? 'is-low' : 'is-ok';
                  const statusIcon = stock <= 0 ? 'fa-times-circle' : stock <= 10 ? 'fa-exclamation-triangle' : 'fa-check-circle';
                  const statusText = stock <= 0 ? 'Out of Stock (0)' : stock <= 10 ? `Low Stock (${stock} left)` : `In Stock (${stock})`;
                  const varStock = Number(row.var_stock || 0);
                  const baseStock =
                    row.base_stock !== undefined && row.base_stock !== null
                      ? Number(row.base_stock)
                      : Math.max(0, stock - varStock);

                  return (
                    <tr key={row.id} className={rowClass}>
                      <td>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={selectedIds.includes(row.id)}
                          onChange={() => toggleOne(row.id)}
                        />
                      </td>
                      <td className="text-muted">{rowNum}</td>
                      <td>
                        <Link href={`/admin/products/${row.id}/edit`} className="d-inline-block text-decoration-none">
                          {row.image ? (
                            <img
                              src={imgUrl(row.image)}
                              alt={row.name}
                              className="inv-thumb"
                              onError={(e: any) => { e.currentTarget.src = '/uploads/default_product.jpg'; }}
                            />
                          ) : (
                            <div className="inv-thumb-empty">
                              <i className="fas fa-box"></i>
                            </div>
                          )}
                        </Link>
                      </td>
                      <td>
                        <div>
                          <Link href={`/admin/products/${row.id}/edit`} className="inv-product-name">
                            {row.name}
                          </Link>
                        </div>
                        {Number(row.delivered_qty || 0) > 0 && (
                          <div className="inv-delivered-text">Delivered: {Number(row.delivered_qty)}</div>
                        )}
                      </td>
                      <td>
                        <span className="inv-cat-pill">
                          {row.cat_name || row.category_name || 'Uncategorized'}
                        </span>
                      </td>
                      <td className="inv-price">
                        {Number(row.price || 0).toLocaleString()} RFW
                      </td>
                      <td>
                        <span className={`inv-stock-num ${stock <= 0 ? 'is-out' : stock <= 10 ? 'is-low' : 'is-ok'}`}>
                          {stock} units
                        </span>
                        {varStock > 0 && (
                          <div className="inv-stock-breakdown" title={`Base: ${baseStock} | Variations: ${varStock}`}>
                            Base: <strong>{baseStock}</strong> &bull; Var: <strong>{varStock}</strong>
                          </div>
                        )}
                      </td>
                      <td>
                        <span className={`inv-status-badge ${pillClass}`}>
                          <i className={`fas ${statusIcon}`}></i>
                          <span>{statusText}</span>
                        </span>
                      </td>
                      <td>
                        <ActionMenu
                          items={[
                            {
                              label: 'Edit / Restock',
                              icon: 'fas fa-edit',
                              iconClass: 'text-primary',
                              href: `/admin/products/${row.id}/edit`,
                            },
                            {
                              label: 'View on Store',
                              icon: 'fas fa-external-link-alt',
                              iconClass: 'text-success',
                              href: productUrl(row.id),
                              external: true,
                            },
                            {
                              label: 'Product Catalog',
                              icon: 'fas fa-boxes',
                              iconClass: 'text-info',
                              href: `/admin/products?search=${encodeURIComponent(row.name)}`,
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <AdminPagination
          page={invPager.page}
          pageSize={invPager.pageSize}
          totalItems={invPager.totalItems}
          onPageChange={invPager.setPage}
          onPageSizeChange={invPager.setPageSize}
        />
      </div>
    </div>
  );
}
