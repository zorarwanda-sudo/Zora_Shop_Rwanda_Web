'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import type { Product } from '@/types';
import Swal from 'sweetalert2';
import ActionMenu from '@/components/admin/ActionMenu';
import { productUrl } from '@/lib/productUrl';

const imgUrl = (img?: string | null) => {
  if (!img) return '';
  if (img.startsWith('http') || img.startsWith('/')) return img;
  return `/uploads/${img}`;
};

export default function AdminInventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'out' | 'low' | 'ok'>('all');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const loadProducts = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/products?limit=500&status=all');
      const data = await res.json();
      if (data.products) setProducts(data.products);
    } catch (err) {
      console.error(err);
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
        const hay = `${p.name} ${p.cat_name || ''} ${p.cat_name_en || ''} ${p.cat_name_rw || ''} ${p.category_name || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      if (filter === 'out') return p.stock <= 0;
      if (filter === 'low') return p.stock > 0 && p.stock <= 10;
      if (filter === 'ok') return p.stock > 10;
      return true;
    });
    // Prioritize out of stock -> low stock -> ascending stock (matches PHP inventory.php)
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
    await Promise.all(selectedIds.map((id) => fetch(`/api/products/${id}`, { method: 'DELETE' })));
    setSelectedIds([]);
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Selected products moved to Trash', timer: 1400, showConfirmButton: false });
    loadProducts();
  };

  const allChecked = filteredProducts.length > 0 && selectedIds.length === filteredProducts.length;
  const toggleAll = (checked: boolean) => setSelectedIds(checked ? filteredProducts.map((p) => p.id) : []);
  const toggleOne = (id: number) =>
    setSelectedIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));

  return (
    <div>
      {/* Executive Inventory KPI Cards */}
      <div className="row g-2 mb-3">
        <div className="col-md-3 col-sm-6">
          <div
            onClick={() => setFilter('all')}
            role="button"
            className={`admin-card d-flex align-items-center justify-content-between border mb-0 ${filter === 'all' ? 'border-primary' : ''}`}
          >
            <div className="lh-sm">
              <div className="text-muted text-uppercase" style={{ fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.4px' }}>All Tracked</div>
              <div className="d-flex align-items-baseline gap-2 mt-1">
                <span className="fw-bold" style={{ fontSize: '0.98rem', color: 'var(--text)' }}>{counts.total.toLocaleString()}</span>
                <small className="text-muted" style={{ fontSize: '0.64rem' }}>Total</small>
              </div>
            </div>
            <div className="admin-kpi-icon-sm bg-primary bg-opacity-10 text-primary">
              <i className="fas fa-boxes"></i>
            </div>
          </div>
        </div>

        <div className="col-md-3 col-sm-6">
          <div
            onClick={() => setFilter('out')}
            role="button"
            className={`admin-card d-flex align-items-center justify-content-between border mb-0 ${filter === 'out' ? 'border-danger' : ''}`}
            style={counts.out > 0 ? { background: 'rgba(239, 68, 68, 0.04)' } : undefined}
          >
            <div className="lh-sm">
              <div className="text-danger text-uppercase" style={{ fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.4px' }}>Out of Stock</div>
              <div className="d-flex align-items-baseline gap-2 mt-1">
                <span className="fw-bold text-danger" style={{ fontSize: '0.98rem' }}>{counts.out.toLocaleString()}</span>
                <small className="text-danger" style={{ fontSize: '0.64rem' }}>Restock</small>
              </div>
            </div>
            <div className="admin-kpi-icon-sm bg-danger bg-opacity-10 text-danger">
              <i className="fas fa-exclamation-circle"></i>
            </div>
          </div>
        </div>

        <div className="col-md-3 col-sm-6">
          <div
            onClick={() => setFilter('low')}
            role="button"
            className={`admin-card d-flex align-items-center justify-content-between border mb-0 ${filter === 'low' ? 'border-warning' : ''}`}
            style={counts.low > 0 ? { background: 'rgba(245, 158, 11, 0.04)' } : undefined}
          >
            <div className="lh-sm">
              <div className="text-warning text-uppercase" style={{ fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.4px' }}>Low Stock (≤10)</div>
              <div className="d-flex align-items-baseline gap-2 mt-1">
                <span className="fw-bold text-warning" style={{ fontSize: '0.98rem' }}>{counts.low.toLocaleString()}</span>
                <small className="text-muted" style={{ fontSize: '0.64rem' }}>Low</small>
              </div>
            </div>
            <div className="admin-kpi-icon-sm bg-warning bg-opacity-10 text-warning">
              <i className="fas fa-exclamation-triangle"></i>
            </div>
          </div>
        </div>

        <div className="col-md-3 col-sm-6">
          <div
            onClick={() => setFilter('ok')}
            role="button"
            className={`admin-card d-flex align-items-center justify-content-between border mb-0 ${filter === 'ok' ? 'border-success' : ''}`}
          >
            <div className="lh-sm">
              <div className="text-success text-uppercase" style={{ fontSize: '0.58rem', fontWeight: 700, letterSpacing: '0.4px' }}>Healthy Stock</div>
              <div className="d-flex align-items-baseline gap-2 mt-1">
                <span className="fw-bold text-success" style={{ fontSize: '0.98rem' }}>{counts.ok.toLocaleString()}</span>
                <small className="text-muted" style={{ fontSize: '0.64rem' }}>&gt;10 Units</small>
              </div>
            </div>
            <div className="admin-kpi-icon-sm bg-success bg-opacity-10 text-success">
              <i className="fas fa-check-circle"></i>
            </div>
          </div>
        </div>
      </div>

      {/* Search & Filter Controls */}
      <div className="admin-card p-2 px-3 mb-3">
        <div className="row g-2 align-items-center">
          <div className="col-md-6 col-lg-5">
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-transparent border-end-0">
                <i className="fas fa-search text-muted"></i>
              </span>
              <input
                type="text"
                className="form-control border-start-0"
                placeholder="Search product or category..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
              {search && (
                <button type="button" className="btn btn-outline-secondary" onClick={() => setSearch('')}>
                  <i className="fas fa-times"></i>
                </button>
              )}
            </div>
          </div>
          <div className="col-md-6 col-lg-7 d-flex justify-content-md-end gap-2 flex-wrap">
            <div className="btn-group btn-group-sm" role="group">
              <button type="button" onClick={() => setFilter('all')} className={`btn ${filter === 'all' ? 'btn-primary' : 'btn-outline-secondary'}`}>All</button>
              <button type="button" onClick={() => setFilter('out')} className={`btn ${filter === 'out' ? 'btn-danger' : 'btn-outline-danger'}`}>Out of Stock ({counts.out})</button>
              <button type="button" onClick={() => setFilter('low')} className={`btn ${filter === 'low' ? 'btn-warning' : 'btn-outline-warning'}`}>Low Stock ({counts.low})</button>
              <button type="button" onClick={() => setFilter('ok')} className={`btn ${filter === 'ok' ? 'btn-success' : 'btn-outline-success'}`}>In Stock ({counts.ok})</button>
            </div>
          </div>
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

      {/* Inventory Table */}
      <div className="admin-card admin-table-card overflow-hidden">
        <div className="table-responsive border-0">
          <table className="table admin-table align-middle mb-0">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>
                  <input type="checkbox" className="form-check-input" checked={allChecked} onChange={(e) => toggleAll(e.target.checked)} title="Select All" />
                </th>
                <th style={{ width: '50px' }}>No</th>
                <th>Image</th>
                <th>Product Details</th>
                <th>Category</th>
                <th>Price</th>
                <th style={{ width: '140px' }}>Current Stock</th>
                <th>Inventory Status</th>
                <th style={{ width: '70px' }}>Action</th>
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
                filteredProducts.map((row, idx) => {
                  const stock = Number(row.stock || 0);
                  const rowBg =
                    stock <= 0
                      ? 'rgba(239, 68, 68, 0.04)'
                      : stock <= 10
                        ? 'rgba(245, 158, 11, 0.04)'
                        : undefined;
                  const statusClass = stock <= 0 ? 'bg-danger' : stock <= 10 ? 'bg-warning text-dark' : 'bg-success';
                  const statusIcon = stock <= 0 ? 'fa-times-circle' : stock <= 10 ? 'fa-exclamation-triangle' : 'fa-check-circle';
                  const statusText = stock <= 0 ? 'Out of Stock (0)' : stock <= 10 ? `Low Stock (${stock} left)` : `In Stock (${stock})`;

                  return (
                    <tr key={row.id} style={rowBg ? { background: rowBg } : undefined}>
                      <td>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={selectedIds.includes(row.id)}
                          onChange={() => toggleOne(row.id)}
                        />
                      </td>
                      <td className="text-muted">{idx + 1}</td>
                      <td>
                        <Link href={`/admin/products/${row.id}/edit`} className="d-inline-block text-decoration-none">
                          {row.image ? (
                            <img
                              src={imgUrl(row.image)}
                              alt={row.name}
                              style={{ width: '44px', height: '44px', objectFit: 'cover', borderRadius: '8px', border: '1px solid var(--border)' }}
                              onError={(e: any) => { e.currentTarget.src = '/uploads/Logo.png'; }}
                            />
                          ) : (
                            <div
                              className="d-flex align-items-center justify-content-center text-muted"
                              style={{ width: '44px', height: '44px', borderRadius: '8px', border: '1px solid var(--border)', background: 'var(--bg3)' }}
                            >
                              <i className="fas fa-box"></i>
                            </div>
                          )}
                        </Link>
                      </td>
                      <td>
                        <Link href={`/admin/products/${row.id}/edit`} className="fw-bold text-reset text-decoration-none">
                          {row.name}
                        </Link>
                      </td>
                      <td>
                        <span className="badge bg-secondary">{row.cat_name || row.category_name || 'Uncategorized'}</span>
                      </td>
                      <td className="fw-bold text-primary">{Number(row.price || 0).toLocaleString()} RFW</td>
                      <td>
                        <span className={`fw-bold ${stock <= 0 ? 'text-danger' : stock <= 10 ? 'text-warning' : 'text-success'}`}>
                          {stock} units
                        </span>
                      </td>
                      <td>
                        <span className={`badge ${statusClass} px-2 py-1`}>
                          <i className={`fas ${statusIcon} me-1`}></i>
                          {statusText}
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
      </div>
    </div>
  );
}
