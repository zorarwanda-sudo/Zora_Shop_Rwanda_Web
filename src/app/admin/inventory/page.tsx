'use client';

import React, { useState, useEffect } from 'react';
import { Product } from '@/types';
import Swal from 'sweetalert2';

export default function AdminInventoryPage() {
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'out' | 'low' | 'good'>('all');
  const [search, setSearch] = useState('');

  const loadProducts = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/products?limit=100');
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

  const handleRestock = async (product: Product, delta: number) => {
    const newStock = Math.max(0, product.stock + delta);
    try {
      const res = await fetch(`/api/products/${product.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...product, stock: newStock }),
      });
      const data = await res.json();
      if (data.status === 'success') {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: `Stock updated to ${newStock} units`,
          timer: 1500,
          showConfirmButton: false,
        });
        setProducts((prev) =>
          prev.map((p) => (p.id === product.id ? { ...p, stock: newStock } : p))
        );
      }
    } catch {
      Swal.fire('Error', 'Failed to update stock', 'error');
    }
  };

  const handleCustomRestock = async (product: Product) => {
    const { value: quantity } = await Swal.fire({
      title: `Set Stock for ${product.name}`,
      input: 'number',
      inputLabel: 'Exact Unit Count',
      inputValue: product.stock.toString(),
      showCancelButton: true,
      inputValidator: (value) => {
        if (!value || Number(value) < 0) {
          return 'Please enter a valid non-negative number';
        }
      },
    });

    if (quantity !== undefined) {
      const newStock = Number(quantity);
      try {
        const res = await fetch(`/api/products/${product.id}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ ...product, stock: newStock }),
        });
        const data = await res.json();
        if (data.status === 'success') {
          Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'success',
            title: `Stock set to ${newStock}`,
            timer: 1500,
            showConfirmButton: false,
          });
          setProducts((prev) =>
            prev.map((p) => (p.id === product.id ? { ...p, stock: newStock } : p))
          );
        }
      } catch {
        Swal.fire('Error', 'Failed to update stock', 'error');
      }
    }
  };

  const filteredProducts = products.filter((p) => {
    const matchesSearch = p.name.toLowerCase().includes(search.toLowerCase());
    if (!matchesSearch) return false;

    if (filter === 'out') return p.stock === 0;
    if (filter === 'low') return p.stock > 0 && p.stock < 10;
    if (filter === 'good') return p.stock >= 10;
    return true;
  });

  const outOfStockCount = products.filter((p) => p.stock === 0).length;
  const lowStockCount = products.filter((p) => p.stock > 0 && p.stock < 10).length;

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h2 className="admin-page-title mb-1 fw-bold" style={{ color: 'var(--primary)', fontFamily: 'Playfair Display, serif' }}>
            Inventory & Stock Control
          </h2>
          <p className="text-muted small mb-0">
            Monitor real-time product quantities and perform instant bulk restocks
          </p>
        </div>
      </div>

      {/* STOCK HEALTH KPI SUMMARY */}
      <div className="row g-3 mb-4">
        <div className="col-12 col-sm-4">
          <div className="dashboard-card p-3 d-flex align-items-center gap-3">
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '10px',
                background: 'rgba(220, 53, 69, 0.1)',
                color: '#dc3545',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.25rem',
              }}
            >
              <i className="fas fa-times-circle"></i>
            </div>
            <div>
              <div className="fw-bold h5 mb-0 text-danger">{outOfStockCount}</div>
              <div className="text-muted small">Out of Stock Items</div>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-4">
          <div className="dashboard-card p-3 d-flex align-items-center gap-3">
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '10px',
                background: 'rgba(251, 124, 0, 0.1)',
                color: '#fb7c00',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.25rem',
              }}
            >
              <i className="fas fa-exclamation-triangle"></i>
            </div>
            <div>
              <div className="fw-bold h5 mb-0 text-warning">{lowStockCount}</div>
              <div className="text-muted small">Low Stock Warnings (&lt; 10)</div>
            </div>
          </div>
        </div>

        <div className="col-12 col-sm-4">
          <div className="dashboard-card p-3 d-flex align-items-center gap-3">
            <div
              style={{
                width: '46px',
                height: '46px',
                borderRadius: '10px',
                background: 'rgba(40, 167, 69, 0.1)',
                color: '#28a745',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.25rem',
              }}
            >
              <i className="fas fa-check-circle"></i>
            </div>
            <div>
              <div className="fw-bold h5 mb-0 text-success">
                {products.length - outOfStockCount - lowStockCount}
              </div>
              <div className="text-muted small">Optimal Stock (10+)</div>
            </div>
          </div>
        </div>
      </div>

      {/* FILTER & SEARCH */}
      <div className="dashboard-card mb-4 p-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div className="btn-group btn-group-sm">
            <button
              className={`btn ${filter === 'all' ? 'btn-primary' : 'btn-outline-secondary'}`}
              onClick={() => setFilter('all')}
            >
              All Items ({products.length})
            </button>
            <button
              className={`btn ${filter === 'out' ? 'btn-danger' : 'btn-outline-secondary'}`}
              onClick={() => setFilter('out')}
            >
              Out of Stock ({outOfStockCount})
            </button>
            <button
              className={`btn ${filter === 'low' ? 'btn-warning' : 'btn-outline-secondary'}`}
              onClick={() => setFilter('low')}
            >
              Low Stock ({lowStockCount})
            </button>
            <button
              className={`btn ${filter === 'good' ? 'btn-success' : 'btn-outline-secondary'}`}
              onClick={() => setFilter('good')}
            >
              Optimal Stock
            </button>
          </div>

          <div style={{ minWidth: '240px' }}>
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Filter by product name..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
            />
          </div>
        </div>
      </div>

      {/* INVENTORY TABLE */}
      <div className="dashboard-card p-0 overflow-hidden">
        <div className="table-responsive">
          <table className="table table-hover align-middle table-custom mb-0">
            <thead>
              <tr>
                <th style={{ width: '60px' }}>Image</th>
                <th>Product</th>
                <th>Category</th>
                <th>Price (RWF)</th>
                <th>Current Stock</th>
                <th>Status</th>
                <th className="text-end">Quick Restock</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-5">
                    <div className="spinner-border text-primary" role="status"></div>
                  </td>
                </tr>
              ) : filteredProducts.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-5 text-muted">
                    No products match the selected stock filter.
                  </td>
                </tr>
              ) : (
                filteredProducts.map((prod) => (
                  <tr key={prod.id}>
                    <td>
                      <img
                        src={`/uploads/${prod.image}`}
                        alt={prod.name}
                        style={{ width: '44px', height: '44px', borderRadius: '8px', objectFit: 'cover' }}
                        onError={(e: any) => { e.target.src = '/uploads/Logo.png'; }}
                      />
                    </td>
                    <td>
                      <div className="fw-bold text-truncate" style={{ maxWidth: '240px', color: 'var(--primary)' }}>
                        {prod.name}
                      </div>
                      <small className="text-muted" style={{ fontSize: '0.72rem' }}>
                        ID: #{prod.id}
                      </small>
                    </td>
                    <td>
                      <span className="badge bg-light text-dark border">
                        {prod.category_name || 'General'}
                      </span>
                    </td>
                    <td className="fw-bold" style={{ color: 'var(--accent)' }}>
                      {prod.price.toLocaleString()} RWF
                    </td>
                    <td>
                      <button
                        onClick={() => handleCustomRestock(prod)}
                        className="btn btn-sm btn-light border fw-bold px-3 py-1"
                        title="Click to edit stock directly"
                      >
                        {prod.stock} Units <i className="fas fa-edit ms-1 text-muted small"></i>
                      </button>
                    </td>
                    <td>
                      {prod.stock === 0 ? (
                        <span className="badge bg-danger">OUT OF STOCK</span>
                      ) : prod.stock < 10 ? (
                        <span className="badge bg-warning text-dark">CRITICAL LOW</span>
                      ) : (
                        <span className="badge bg-success">IN STOCK</span>
                      )}
                    </td>
                    <td className="text-end">
                      <div className="btn-group btn-group-sm">
                        <button
                          onClick={() => handleRestock(prod, 5)}
                          className="btn btn-outline-primary"
                          title="Add 5 units"
                        >
                          +5
                        </button>
                        <button
                          onClick={() => handleRestock(prod, 10)}
                          className="btn btn-outline-primary"
                          title="Add 10 units"
                        >
                          +10
                        </button>
                        <button
                          onClick={() => handleRestock(prod, 25)}
                          className="btn btn-outline-primary"
                          title="Add 25 units"
                        >
                          +25
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
