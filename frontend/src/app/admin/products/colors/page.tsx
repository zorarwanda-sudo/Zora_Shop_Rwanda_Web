'use client';

import React, { Suspense, useEffect, useState } from 'react';
import { useSearchParams } from 'next/navigation';
import Swal from 'sweetalert2';
import type { Product } from '@/types';

interface ColorRow {
  id: number;
  product_id: number;
  variant_name?: string | null;
  color_name: string;
  image_path: string;
  sizes?: string | null;
  price?: number | null;
  stock?: number | null;
  is_gallery?: boolean;
}

function ProductColorsContent() {
  const searchParams = useSearchParams();
  const initialProductId = searchParams.get('productId') || '';

  const [products, setProducts] = useState<Product[]>([]);
  const [selectedId, setSelectedId] = useState<string>(initialProductId);
  const [colors, setColors] = useState<ColorRow[]>([]);
  const [loading, setLoading] = useState(false);

  const [newColor, setNewColor] = useState({
    color_name: '',
    variant_name: '',
    sizes: '',
    price: '',
    stock: '',
    image_path: '',
    is_gallery: false,
  });

  useEffect(() => {
    fetch('/api/products?limit=300&status=all')
      .then(r => r.json())
      .then(d => {
        const list = Array.isArray(d.products) ? d.products : [];
        setProducts(list);
        if (!initialProductId && list[0]) setSelectedId(String(list[0].id));
      })
      .catch(() => {});
  }, [initialProductId]);

  const loadColors = (pid: string) => {
    if (!pid) return;
    setLoading(true);
    fetch(`/api/products/${pid}/colors`)
      .then(r => r.json())
      .then(d => setColors(Array.isArray(d.colors) ? d.colors : []))
      .catch(() => setColors([]))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadColors(selectedId);
  }, [selectedId]);

  const handleUpload = async (file: File) => {
    const selectedProduct = products.find(p => String(p.id) === String(selectedId));
    const fd = new FormData();
    fd.append('action', 'product_variant');
    if (selectedProduct?.name) fd.append('label', selectedProduct.name);
    if (newColor.color_name || newColor.variant_name) {
      fd.append('variant', newColor.color_name || newColor.variant_name);
    }
    fd.append('file', file);
    const res = await fetch('/api/upload', { method: 'POST', body: fd });
    const data = await res.json();
    if (!res.ok || data.status !== 'success') {
      Swal.fire('Error', data.message || 'Image upload failed.', 'error');
      return;
    }
    const uploaded = data.filename || data.filenames?.[0];
    if (uploaded) {
      setNewColor(prev => ({ ...prev, image_path: uploaded }));
    }
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedId || !newColor.color_name || !newColor.image_path) {
      Swal.fire('Missing Fields', 'Provide color/variant name and image.', 'warning');
      return;
    }
    try {
      const res = await fetch(`/api/products/${selectedId}/colors`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(newColor),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === 'success') {
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Variant added', timer: 1400, showConfirmButton: false });
        setNewColor({ color_name: '', variant_name: '', sizes: '', price: '', stock: '', image_path: '', is_gallery: false });
        loadColors(selectedId);
      } else {
        Swal.fire('Error', data.message || 'Failed to add variant.', 'error');
      }
    } catch {
      Swal.fire('Error', 'Unable to add variant.', 'error');
    }
  };

  const handleSetPrimary = async (imagePath: string) => {
    try {
      const res = await fetch(`/api/products/${selectedId}/set-primary-image`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_path: imagePath }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === 'success') {
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Primary image updated', timer: 1400, showConfirmButton: false });
      } else {
        Swal.fire('Error', data.message || 'Failed to update primary image.', 'error');
      }
    } catch {
      Swal.fire('Error', 'Unable to update primary image.', 'error');
    }
  };

  const handleDelete = async (imageId: number) => {
    try {
      const res = await fetch(`/api/products/${selectedId}/colors?imageId=${imageId}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === 'success') {
        loadColors(selectedId);
      } else {
        Swal.fire('Error', data.message || 'Failed to delete variant.', 'error');
      }
    } catch {
      Swal.fire('Error', 'Unable to delete variant.', 'error');
    }
  };

  return (
    <div>
      <div className="admin-card p-3 mb-3">
        <label className="form-label small fw-semibold mb-1">Select Product</label>
        <select className="form-select form-select-sm" value={selectedId} onChange={e => setSelectedId(e.target.value)}>
          {products.map(p => (
            <option key={p.id} value={p.id}>#{p.id} — {p.name}</option>
          ))}
        </select>
      </div>

      {selectedId && (
        <div className="row g-4">
          <div className="col-lg-4">
            <div className="admin-card p-3 p-md-4">
              <h5 className="fw-bold mb-3">Add Color / Gallery Image</h5>
              <form onSubmit={handleAdd}>
                <div className="mb-2">
                  <label className="form-label small fw-semibold">Color Name *</label>
                  <input className="form-control form-control-sm" value={newColor.color_name} onChange={e => setNewColor({ ...newColor, color_name: e.target.value })} placeholder="Black, Blue, Gallery..." required />
                </div>
                <div className="mb-2">
                  <label className="form-label small fw-semibold">Variant Name</label>
                  <input className="form-control form-control-sm" value={newColor.variant_name} onChange={e => setNewColor({ ...newColor, variant_name: e.target.value })} />
                </div>
                <div className="mb-2">
                  <label className="form-label small fw-semibold">Sizes (comma-separated)</label>
                  <input className="form-control form-control-sm" value={newColor.sizes} onChange={e => setNewColor({ ...newColor, sizes: e.target.value })} />
                </div>
                <div className="row g-2 mb-2">
                  <div className="col-6">
                    <label className="form-label small fw-semibold">Price</label>
                    <input type="number" className="form-control form-control-sm" value={newColor.price} onChange={e => setNewColor({ ...newColor, price: e.target.value })} />
                  </div>
                  <div className="col-6">
                    <label className="form-label small fw-semibold">Stock</label>
                    <input type="number" className="form-control form-control-sm" value={newColor.stock} onChange={e => setNewColor({ ...newColor, stock: e.target.value })} />
                  </div>
                </div>
                <div className="mb-2">
                  <label className="form-label small fw-semibold">Image Filename or Upload *</label>
                  <input className="form-control form-control-sm mb-1" placeholder="product.webp" value={newColor.image_path} onChange={e => setNewColor({ ...newColor, image_path: e.target.value })} required />
                  <input type="file" accept="image/*" className="form-control form-control-sm" onChange={e => e.target.files?.[0] && handleUpload(e.target.files[0])} />
                </div>
                <div className="form-check mb-3">
                  <input id="chkGal" type="checkbox" className="form-check-input" checked={newColor.is_gallery} onChange={e => setNewColor({ ...newColor, is_gallery: e.target.checked })} />
                  <label htmlFor="chkGal" className="form-check-label small">Gallery-only photo</label>
                </div>
                <button type="submit" className="btn btn-primary btn-sm w-100 fw-semibold">Add Image / Variant</button>
              </form>
            </div>
          </div>

          <div className="col-lg-8">
            <div className="admin-card p-3 p-md-4">
              <h5 className="fw-bold mb-3">Existing Images &amp; Variants ({colors.length})</h5>
              {loading ? (
                <div className="text-center py-4"><div className="spinner-border text-primary" /></div>
              ) : colors.length === 0 ? (
                <p className="text-muted small mb-0">No images or color variants yet.</p>
              ) : (
                <div className="row g-3">
                  {colors.map(c => (
                    <div key={c.id} className="col-6 col-md-4">
                      <div className="border rounded-3 overflow-hidden h-100 d-flex flex-column">
                        <img
                          src={c.image_path.startsWith('http') || c.image_path.startsWith('/') ? c.image_path : `/uploads/${c.image_path}`}
                          alt={c.color_name}
                          style={{ width: '100%', height: '140px', objectFit: 'cover' }}
                        />
                        <div className="p-2 flex-grow-1 d-flex flex-column">
                          <div className="fw-semibold small">{c.color_name}</div>
                          {c.variant_name && <div className="text-muted" style={{ fontSize: '0.72rem' }}>{c.variant_name}</div>}
                          {c.price != null && <div className="small text-primary fw-semibold">{Number(c.price).toLocaleString()} RWF</div>}
                          {c.is_gallery && <span className="badge bg-secondary mt-1" style={{ width: 'fit-content', fontSize: '0.62rem' }}>Gallery</span>}
                          <div className="d-flex gap-1 mt-auto pt-2">
                            <button type="button" className="btn btn-outline-primary btn-sm flex-grow-1 py-0" style={{ fontSize: '0.7rem' }} onClick={() => handleSetPrimary(c.image_path)}>
                              Set Primary
                            </button>
                            <button type="button" className="btn btn-outline-danger btn-sm py-0 px-2" onClick={() => handleDelete(c.id)}>
                              <i className="fas fa-trash"></i>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default function AdminProductColorsPage() {
  return (
    <Suspense fallback={<div className="text-center py-5"><div className="spinner-border text-primary" /></div>}>
      <ProductColorsContent />
    </Suspense>
  );
}
