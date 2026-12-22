'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Swal from 'sweetalert2';
import type { Category, Product } from '@/types';

export default function AdminEditProductPage() {
  const params = useParams();
  const router = useRouter();
  const productId = Number(params?.id);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [categories, setCategories] = useState<Category[]>([]);
  const [duplicateMatches, setDuplicateMatches] = useState<any[]>([]);

  const [form, setForm] = useState({
    name: '',
    brand: '',
    sku: '',
    short_description: '',
    description: '',
    price: '',
    discount_price: '',
    discount_expiry: '',
    stock: '0',
    category_id: '',
    category_ids: [] as number[],
    status: 'active' as 'active' | 'draft',
    is_featured: false,
    is_new: false,
    image: '',
    tags: '',
    sizes: '',
  });

  useEffect(() => {
    if (!productId) return;
    Promise.all([
      fetch(`/api/products/${productId}`).then(r => r.json()),
      fetch('/api/categories').then(r => r.json()),
    ])
      .then(([prodRes, catRes]) => {
        if (catRes.categories) setCategories(catRes.categories);
        if (prodRes.status === 'success' && prodRes.product) {
          const p: Product = prodRes.product;
          setForm({
            name: p.name || '',
            brand: p.brand || '',
            sku: p.sku || '',
            short_description: p.short_description || '',
            description: p.description || '',
            price: String(p.price ?? ''),
            discount_price: p.discount_price != null ? String(p.discount_price) : '',
            discount_expiry: p.discount_expiry ? p.discount_expiry.slice(0, 16) : '',
            stock: String(p.stock ?? 0),
            category_id: p.category_id ? String(p.category_id) : '',
            category_ids: p.category_ids || (p.category_id ? [p.category_id] : []),
            status: p.status === 'draft' ? 'draft' : 'active',
            is_featured: !!p.is_featured,
            is_new: !!p.is_new,
            image: p.image || '',
            tags: Array.isArray(p.tags) ? p.tags.join(', ') : '',
            sizes: Array.isArray(p.sizes) ? p.sizes.join(', ') : '',
          });
        } else {
          Swal.fire('Not Found', 'Product could not be loaded.', 'error');
        }
      })
      .catch(() => Swal.fire('Error', 'Unable to load product.', 'error'))
      .finally(() => setLoading(false));
  }, [productId]);

  const checkDuplicate = async () => {
    if (!form.name.trim() && !form.sku.trim()) return;
    try {
      const qs = new URLSearchParams({ name: form.name, excludeId: String(productId) });
      if (form.sku.trim()) qs.set('sku', form.sku.trim());
      const res = await fetch(`/api/products/check-duplicate?${qs.toString()}`);
      const data = await res.json();
      setDuplicateMatches(Array.isArray(data.matches) ? data.matches : []);
    } catch {
      // Ignore check errors
    }
  };

  const toggleCategory = (cid: number) => {
    setForm(prev => {
      const has = prev.category_ids.includes(cid);
      const next = has ? prev.category_ids.filter(id => id !== cid) : [...prev.category_ids, cid];
      return { ...prev, category_ids: next, category_id: next[0] ? String(next[0]) : '' };
    });
  };

  const handleImageUpload = async (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    try {
      const res = await fetch('/api/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (data.status === 'success' && data.filename) {
        setForm(prev => ({ ...prev, image: data.filename }));
      }
    } catch {
      Swal.fire('Error', 'Image upload failed.', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        brand: form.brand.trim(),
        sku: form.sku.trim(),
        short_description: form.short_description.trim(),
        description: form.description,
        price: Number(form.price),
        discount_price: form.discount_price ? Number(form.discount_price) : null,
        discount_expiry: form.discount_expiry ? new Date(form.discount_expiry).toISOString() : null,
        stock: Number(form.stock || 0),
        category_id: form.category_id ? Number(form.category_id) : null,
        category_ids: form.category_ids,
        status: form.status,
        is_featured: form.is_featured,
        is_new: form.is_new,
        image: form.image || undefined,
        tags: form.tags.split(',').map(s => s.trim()).filter(Boolean),
        sizes: form.sizes.split(',').map(s => s.trim()).filter(Boolean),
      };
      const res = await fetch(`/api/products/${productId}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Save failed.');
      await Swal.fire({ icon: 'success', title: 'Product Updated', timer: 1300, showConfirmButton: false });
      router.push('/admin/products');
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to save product.', 'error');
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="text-center py-5">
        <div className="spinner-border text-primary" />
      </div>
    );
  }

  return (
    <div style={{ maxWidth: '1040px' }}>
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-4">
        <div>
          <h2 className="admin-page-title m-0 fw-bold" style={{ color: 'var(--primary)', fontFamily: "'Playfair Display', serif" }}>
            Edit Product #{productId}
          </h2>
          <small className="text-muted">Update catalog details, SEO metadata, pricing, and categories.</small>
        </div>
        <div className="d-flex gap-2">
          <Link href={`/admin/products/colors?productId=${productId}`} className="btn btn-outline-primary btn-sm">
            <i className="fas fa-palette me-1"></i> Colors &amp; Images
          </Link>
          <Link href="/admin/products" className="btn btn-light btn-sm">
            &larr; Back
          </Link>
        </div>
      </div>

      {duplicateMatches.length > 0 && (
        <div className="alert alert-warning small">
          <strong>Possible duplicate(s) found:</strong>{' '}
          {duplicateMatches.map(m => `${m.name} (#${m.id})`).join(', ')}
        </div>
      )}

      <form onSubmit={handleSave} className="row g-4">
        <div className="col-lg-8">
          <div className="dashboard-card p-4 mb-4">
            <h5 className="fw-bold mb-3">Basic Information</h5>
            <div className="row g-3">
              <div className="col-12">
                <label className="form-label small fw-semibold">Product Name *</label>
                <input
                  className="form-control"
                  value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })}
                  onBlur={checkDuplicate}
                  required
                />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Brand</label>
                <input className="form-control" value={form.brand} onChange={e => setForm({ ...form, brand: e.target.value })} />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">SKU</label>
                <input className="form-control" value={form.sku} onChange={e => setForm({ ...form, sku: e.target.value })} onBlur={checkDuplicate} />
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold">Short Description (SEO Summary)</label>
                <input className="form-control" maxLength={500} value={form.short_description} onChange={e => setForm({ ...form, short_description: e.target.value })} />
              </div>
              <div className="col-12">
                <label className="form-label small fw-semibold">Full Description</label>
                <textarea className="form-control" rows={5} value={form.description} onChange={e => setForm({ ...form, description: e.target.value })} />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Tags (comma-separated)</label>
                <input className="form-control" value={form.tags} onChange={e => setForm({ ...form, tags: e.target.value })} />
              </div>
              <div className="col-md-6">
                <label className="form-label small fw-semibold">Sizes (comma-separated)</label>
                <input className="form-control" value={form.sizes} onChange={e => setForm({ ...form, sizes: e.target.value })} />
              </div>
            </div>
          </div>

          <div className="dashboard-card p-4">
            <h5 className="fw-bold mb-2">Google SEO Preview</h5>
            <div className="p-3 rounded border bg-white">
              <div style={{ color: '#202124', fontSize: '0.78rem' }}>zorashoprw.com &rsaquo; product &rsaquo; {productId}</div>
              <div style={{ color: '#1a0dab', fontSize: '1.05rem', fontWeight: 500 }}>
                {form.name || 'Product Name'} | Zora Shop Rwanda
              </div>
              <div style={{ color: '#4d5156', fontSize: '0.84rem' }}>
                {form.short_description || form.description.slice(0, 155) || 'Shop quality products delivered across Kigali and Rwanda.'}
              </div>
            </div>
          </div>
        </div>

        <div className="col-lg-4">
          <div className="dashboard-card p-4 mb-4">
            <h5 className="fw-bold mb-3">Pricing &amp; Inventory</h5>
            <div className="mb-3">
              <label className="form-label small fw-semibold">Price (RWF) *</label>
              <input type="number" min="0" className="form-control" value={form.price} onChange={e => setForm({ ...form, price: e.target.value })} required />
            </div>
            <div className="mb-3">
              <label className="form-label small fw-semibold">Discount Price (RWF)</label>
              <input type="number" min="0" className="form-control" value={form.discount_price} onChange={e => setForm({ ...form, discount_price: e.target.value })} />
            </div>
            <div className="mb-3">
              <label className="form-label small fw-semibold">Discount Expiry</label>
              <input type="datetime-local" className="form-control" value={form.discount_expiry} onChange={e => setForm({ ...form, discount_expiry: e.target.value })} />
            </div>
            <div className="mb-3">
              <label className="form-label small fw-semibold">Stock Quantity</label>
              <input type="number" min="0" className="form-control" value={form.stock} onChange={e => setForm({ ...form, stock: e.target.value })} />
            </div>
            <div className="mb-3">
              <label className="form-label small fw-semibold">Status</label>
              <select className="form-select" value={form.status} onChange={e => setForm({ ...form, status: e.target.value as 'active' | 'draft' })}>
                <option value="active">Active (Published)</option>
                <option value="draft">Draft (Hidden)</option>
              </select>
            </div>
            <div className="form-check mb-2">
              <input id="chkFeat" type="checkbox" className="form-check-input" checked={form.is_featured} onChange={e => setForm({ ...form, is_featured: e.target.checked })} />
              <label htmlFor="chkFeat" className="form-check-label small">Featured Product</label>
            </div>
            <div className="form-check">
              <input id="chkNew" type="checkbox" className="form-check-input" checked={form.is_new} onChange={e => setForm({ ...form, is_new: e.target.checked })} />
              <label htmlFor="chkNew" className="form-check-label small">Mark as New Arrival</label>
            </div>
          </div>

          <div className="dashboard-card p-4 mb-4">
            <h5 className="fw-bold mb-3">Primary Image</h5>
            {form.image && (
              <img
                src={form.image.startsWith('http') || form.image.startsWith('/') ? form.image : `/uploads/${form.image}`}
                alt={form.name}
                className="w-100 rounded border mb-2"
                style={{ maxHeight: '180px', objectFit: 'cover' }}
              />
            )}
            <input
              type="file"
              accept="image/*"
              className="form-control form-control-sm"
              onChange={e => e.target.files?.[0] && handleImageUpload(e.target.files[0])}
            />
          </div>

          <div className="dashboard-card p-4 mb-4">
            <h5 className="fw-bold mb-2">Categories</h5>
            <div style={{ maxHeight: '200px', overflowY: 'auto' }}>
              {categories.map(c => (
                <div key={c.id} className="form-check mb-1">
                  <input
                    id={`cat-${c.id}`}
                    type="checkbox"
                    className="form-check-input"
                    checked={form.category_ids.includes(c.id)}
                    onChange={() => toggleCategory(c.id)}
                  />
                  <label htmlFor={`cat-${c.id}`} className="form-check-label small">{c.name}</label>
                </div>
              ))}
            </div>
          </div>

          <button type="submit" className="btn btn-primary w-100 fw-semibold py-2" disabled={saving}>
            {saving ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </form>
    </div>
  );
}
