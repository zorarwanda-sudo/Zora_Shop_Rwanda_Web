'use client';

import React, { useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useParams, useRouter } from 'next/navigation';
import Swal from 'sweetalert2';
import type { Category, Product, ProductColor } from '@/types';
import { productUrl } from '@/lib/productUrl';
import {
  ProductVariationsBuilder,
  type VariationColorGroup,
} from '@/components/admin/ProductVariationsBuilder';
import { CategoryChipSelect } from '@/components/admin/CategoryChipSelect';
import { useAuth } from '@/context/AuthContext';

const imgSrc = (path?: string | null) => {
  if (!path) return '/uploads/default_product.jpg';
  if (path.startsWith('http') || path.startsWith('/')) return path;
  return `/uploads/${path}`;
};

export default function AdminEditProductPage() {
  const params = useParams();
  const router = useRouter();
  const { role } = useAuth();
  const canManageCategories = role === 'admin' || role === 'store_manager';
  const productId = Number(params?.id);

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [categories, setCategories] = useState<Category[]>([]);
  const [variants, setVariants] = useState<ProductColor[]>([]);
  const [variationGroups, setVariationGroups] = useState<VariationColorGroup[]>([]);
  const [deletedVariantIds, setDeletedVariantIds] = useState<number[]>([]);
  const [duplicateMatches, setDuplicateMatches] = useState<Array<{ id: number; name: string }>>([]);

  // Multi-tag category & subcategory pickers
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);
  const [selectedSubcategoryIds, setSelectedSubcategoryIds] = useState<number[]>([]);
  const [categorySearch, setCategorySearch] = useState('');
  const [subcategorySearch, setSubcategorySearch] = useState('');
  const [showCatMenu, setShowCatMenu] = useState(false);
  const [showSubMenu, setShowSubMenu] = useState(false);

  // Tags chips
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');

  // Form fields
  const [form, setForm] = useState({
    name: '',
    brand: '',
    sku: '',
    short_description: '',
    description: '',
    price: '',
    cost_price: '',
    discount_price: '',
    discount_expiry: '',
    stock: '0',
    status: 'active' as 'active' | 'draft',
    is_featured: false,
    is_new: false,
    image: '',
    imageUrl: '',
    sizes: '',
  });
  const [originalImage, setOriginalImage] = useState('');

  // RTE & SEO state
  const [seoTab, setSeoTab] = useState<'search' | 'images'>('search');
  const [codeMode, setCodeMode] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Live Kigali clock
  const [kigaliNow, setKigaliNow] = useState('');

  useEffect(() => {
    const updateClock = () => {
      try {
        setKigaliNow(
          new Intl.DateTimeFormat('en-US', {
            timeZone: 'Africa/Kigali',
            month: 'short',
            day: '2-digit',
            year: 'numeric',
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: false,
          }).format(new Date())
        );
      } catch {
        setKigaliNow(new Date().toLocaleString());
      }
    };
    updateClock();
    const timer = window.setInterval(updateClock, 1000);
    return () => window.clearInterval(timer);
  }, []);

  const loadProduct = async () => {
    if (!productId) return;
    setLoading(true);
    setLoadError('');
    try {
      const [prodRes, catRes, colRes] = await Promise.all([
        fetch(`/api/products/${productId}`, { credentials: 'include', cache: 'no-store' }),
        fetch('/api/categories', { credentials: 'include', cache: 'no-store' }),
        fetch(`/api/products/${productId}/colors`, { credentials: 'include', cache: 'no-store' }),
      ]);
      const prodData = await prodRes.json().catch(() => null);
      const catData = await catRes.json().catch(() => null);
      const colData = await colRes.json().catch(() => null);

      const allCats: Category[] = catData && Array.isArray(catData.categories) ? catData.categories : [];
      setCategories(allCats);
      const rawColors: ProductColor[] = colData && Array.isArray(colData.colors) ? colData.colors : [];
      setVariants(rawColors);
      setDeletedVariantIds([]);

      // Group non-gallery variants by color_name for the Color-Grouped Variations Builder (matching PHP)
      const nonGal = rawColors.filter(v => !v.is_gallery && (v.color_name || '').toLowerCase() !== 'gallery');
      const galRows = rawColors.filter(v => v.is_gallery || (v.color_name || '').toLowerCase() === 'gallery');
      const groupMap = new Map<string, VariationColorGroup>();
      let gIdx = 0;
      nonGal.forEach(ev => {
        const rawColor = (ev.color_name || '').trim();
        const keyLower = rawColor ? rawColor.toLowerCase() : `__nocolor_${ev.id}`;
        let group = groupMap.get(keyLower);
        if (!group) {
          const matchingExtras = rawColor
            ? galRows
                .filter(gr => (gr.color_name || '').trim().toLowerCase() === keyLower)
                .map(gr => ({ id: gr.id, image_path: gr.image_path }))
            : [];
          group = {
            key: `ex_${gIdx++}`,
            color: rawColor,
            existingMainImage: ev.image_path || '',
            existingExtras: matchingExtras,
            newFiles: [],
            newPreviews: [],
            rows: [],
          };
          groupMap.set(keyLower, group);
        }
        group.rows.push({
          id: ev.id,
          size: Array.isArray(ev.sizes) ? ev.sizes.join(', ') : (ev.sizes || ''),
          stock: String(ev.stock ?? 0),
          price: ev.price != null ? String(ev.price) : '',
        });
      });
      setVariationGroups(Array.from(groupMap.values()));

      if (!prodRes.ok || !prodData || prodData.status !== 'success' || !prodData.product) {
        throw new Error(prodData?.message || 'Product could not be loaded.');
      }

      const p: Product = prodData.product;
      const catMap = new Map(allCats.map(c => [c.id, c]));
      const rawCatIds = p.category_ids?.length ? p.category_ids : p.category_id ? [p.category_id] : [];
      const parents: number[] = [];
      const subs: number[] = [];
      rawCatIds.forEach(cid => {
        const c = catMap.get(cid);
        if (c?.parent_id) {
          subs.push(cid);
          if (!parents.includes(c.parent_id)) parents.push(c.parent_id);
        } else {
          parents.push(cid);
        }
      });
      setSelectedCategoryIds(parents);
      setSelectedSubcategoryIds(subs);
      setTags(Array.isArray(p.tags) ? p.tags.filter(Boolean) : []);
      setOriginalImage(p.image || '');

      setForm({
        name: p.name || '',
        brand: p.brand || '',
        sku: p.sku || '',
        short_description: p.short_description || '',
        description: p.description || '',
        price: p.price != null ? Number(p.price).toFixed(2) : '',
        cost_price: p.cost_price != null ? Number(p.cost_price).toFixed(2) : '',
        discount_price: p.discount_price != null ? Number(p.discount_price).toFixed(2) : '0.00',
        discount_expiry: p.discount_expiry ? p.discount_expiry.slice(0, 16) : '',
        stock: String(p.base_stock ?? p.stock ?? 0),
        status: p.status === 'draft' ? 'draft' : 'active',
        is_featured: !!p.is_featured,
        is_new: !!p.is_new,
        image: p.image || '',
        imageUrl: '',
        sizes: Array.isArray(p.sizes) ? p.sizes.join(', ') : '',
      });
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load product.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadProduct();
  }, [productId]);

  // Hydrate contentEditable rich-text editor when loaded or toggled back from code mode
  useEffect(() => {
    if (!loading && !codeMode && editorRef.current && editorRef.current.innerHTML !== form.description) {
      editorRef.current.innerHTML = form.description || '';
    }
  }, [loading, codeMode]);

  const execFmt = (command: string, value?: string) => {
    if (codeMode) return;
    editorRef.current?.focus();
    try {
      document.execCommand(command, false, value);
      if (editorRef.current) {
        setForm(prev => ({ ...prev, description: editorRef.current!.innerHTML }));
      }
    } catch {
      // ignore unsupported command
    }
  };

  const parentCategories = useMemo(() => categories.filter(c => !c.parent_id), [categories]);
  const childCategories = useMemo(() => {
    if (selectedCategoryIds.length === 0) return [];
    return categories.filter(
      c => !!c.parent_id && selectedCategoryIds.includes(c.parent_id) && !selectedCategoryIds.includes(c.id)
    );
  }, [categories, selectedCategoryIds]);

  const handleCategoriesChange = (nextIds: number[]) => {
    setSelectedCategoryIds(nextIds);
    setSelectedSubcategoryIds(prev =>
      prev.filter(subId => {
        const sub = categories.find(c => c.id === subId);
        return Boolean(sub?.parent_id && nextIds.includes(sub.parent_id));
      })
    );
  };

  const handleCreateCategoryInline = async (rawName: string, parentId: number | null): Promise<Category | null> => {
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: rawName,
          name_en: rawName,
          name_rw: rawName,
          parent_id: parentId,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok || data.status !== 'success' || !data.category) {
        throw new Error(data.message || 'Unable to create category.');
      }
      const created = data.category as Category;
      setCategories(prev => [...prev, created]);
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: parentId ? `Subcategory "${created.name}" added` : `Category "${created.name}" added`,
        timer: 1500,
        showConfirmButton: false,
      });
      return created;
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to create category.', 'error');
      return null;
    }
  };

  const filteredParents = useMemo(() => {
    const q = categorySearch.trim().toLowerCase();
    return parentCategories.filter(
      c => !selectedCategoryIds.includes(c.id) && (!q || c.name.toLowerCase().includes(q) || (c.name_en || '').toLowerCase().includes(q))
    );
  }, [parentCategories, selectedCategoryIds, categorySearch]);

  const filteredChildren = useMemo(() => {
    const q = subcategorySearch.trim().toLowerCase();
    return childCategories.filter(
      c => !selectedSubcategoryIds.includes(c.id) && (!q || c.name.toLowerCase().includes(q) || (c.name_en || '').toLowerCase().includes(q))
    );
  }, [childCategories, selectedSubcategoryIds, subcategorySearch]);

  const galleryPhotos = variants.filter(v => {
    const c = (v.color_name || '').trim().toLowerCase();
    return (v.is_gallery && c === 'gallery') || c === 'gallery';
  });
  const variantStockSum = variationGroups.reduce(
    (s, g) => s + g.rows.reduce((rs, r) => rs + (Number(r.stock) || 0), 0),
    0
  );
  const totalInventory = variationGroups.length > 0 ? variantStockSum : (Number(form.stock) || 0);

  const checkDuplicate = async () => {
    if (!form.name.trim() && !form.sku.trim()) return;
    try {
      const qs = new URLSearchParams({ name: form.name, excludeId: String(productId) });
      if (form.sku.trim()) qs.set('sku', form.sku.trim());
      const res = await fetch(`/api/products/check-duplicate?${qs.toString()}`, { credentials: 'include' });
      const data = await res.json();
      setDuplicateMatches(Array.isArray(data.matches) ? data.matches : []);
    } catch {
      // non-fatal
    }
  };

  // Tag helpers
  const addTag = (text: string) => {
    const cleaned = text.replace(/^[\s\d.\-*•#–—]+/, '').replace(/^["'`]|["'`]$/g, '').trim();
    if (cleaned && !tags.includes(cleaned)) setTags(prev => [...prev, cleaned]);
  };
  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (tagInput.trim()) {
        addTag(tagInput);
        setTagInput('');
      }
    } else if (e.key === 'Backspace' && !tagInput && tags.length > 0) {
      setTags(prev => prev.slice(0, -1));
    }
  };
  const handleTagPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    e.clipboardData.getData('text').split(/[,;\n\r\t•#\-]/).forEach(p => addTag(p));
  };

  // Upload one or more new photos (first replaces primary if desired, others saved to gallery)
  const handlePhotosUpload = async (files: FileList) => {
    const list = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (!list.length) return;
    const fd = new FormData();
    fd.append('action', 'product_gallery');
    fd.append('label', form.name.trim() || `product-${productId}`);
    list.forEach(file => fd.append('files', file));
    try {
      const res = await fetch('/api/upload', { method: 'POST', credentials: 'include', body: fd });
      const raw = await res.text();
      let data: any = {};
      if (raw) {
        try {
          data = JSON.parse(raw);
        } catch {
          throw new Error(`Image upload failed (HTTP ${res.status}). Check that the backend API is reachable and try again.`);
        }
      }
      if (!res.ok || data.status !== 'success' || !Array.isArray(data.filenames) || data.filenames.length === 0) {
        throw new Error(data.message || 'Image upload failed.');
      }
      const uploaded: string[] = data.filenames;
      if (!form.image) {
        setForm(prev => ({ ...prev, image: uploaded[0], imageUrl: '' }));
      }
      // Save uploaded photos to gallery table
      for (const fn of uploaded) {
        const gRes = await fetch(`/api/products/${productId}/colors`, {
          method: 'POST',
          credentials: 'include',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ color_name: 'Gallery', image_path: fn, is_gallery: true }),
        });
        if (!gRes.ok) {
          const gErr = await gRes.json().catch(() => ({}));
          throw new Error(gErr.message || 'Failed to attach uploaded image to gallery.');
        }
      }
      const colRes = await fetch(`/api/products/${productId}/colors`, { credentials: 'include', cache: 'no-store' });
      const colData = await colRes.json().catch(() => null);
      if (colData && Array.isArray(colData.colors)) setVariants(colData.colors);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `${uploaded.length} photo(s) added`, timer: 1400, showConfirmButton: false });
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Image upload failed.';
      Swal.fire(
        'Error',
        /failed to fetch|networkerror|load failed/i.test(msg)
          ? 'Cannot reach the backend API. Please check your connection and backend service status, then try again.'
          : msg,
        'error'
      );
    }
  };

  const handleSetPrimary = async (imagePath: string) => {
    try {
      const res = await fetch(`/api/products/${productId}/set-primary-image`, {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ image_path: imagePath }),
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        setForm(prev => ({ ...prev, image: imagePath, imageUrl: '' }));
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Primary photo updated', timer: 1300, showConfirmButton: false });
      }
    } catch {
      Swal.fire('Error', 'Failed to set primary photo.', 'error');
    }
  };

  const handleDeleteGalleryPhoto = async (photo: ProductColor) => {
    const confirm = await Swal.fire({
      title: 'Delete this gallery photo?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Delete',
    });
    if (!confirm.isConfirmed) return;
    try {
      const res = await fetch(`/api/products/${productId}/colors?imageId=${photo.id}`, {
        method: 'DELETE',
        credentials: 'include',
      });
      if (res.ok) {
        setVariants(prev => prev.filter(v => v.id !== photo.id));
      }
    } catch {
      Swal.fire('Error', 'Failed to delete photo.', 'error');
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const allCatIds = Array.from(new Set([...selectedCategoryIds, ...selectedSubcategoryIds]));

    // Validate duplicate colors
    const seenColors = new Set<string>();
    for (const g of variationGroups) {
      const c = g.color.trim().toLowerCase();
      if (!c) {
        Swal.fire('Missing Color', 'Every variation card must have a color name.', 'warning');
        return;
      }
      if (seenColors.has(c)) {
        Swal.fire('Duplicate Color', `Color "${g.color.trim()}" appears twice. Use "+ Add size" inside one card instead.`, 'warning');
        return;
      }
      seenColors.add(c);
    }

    setSaving(true);
    const parseJsonSafe = async (response: Response, fallbackMsg: string) => {
      const raw = await response.text();
      if (!raw) return {};
      try {
        return JSON.parse(raw);
      } catch {
        throw new Error(`${fallbackMsg} (HTTP ${response.status}). Check that the backend API is reachable and try again.`);
      }
    };
    const friendlyError = (err: unknown) => {
      const msg = err instanceof Error ? err.message : 'Unable to save product.';
      if (/failed to fetch|networkerror|load failed/i.test(msg)) {
        return 'Cannot reach the backend API. Please check your connection and backend service status, then try again.';
      }
      return msg;
    };
    try {
      // Upload any new color-group images first
      const syncedGroups: Array<{
        color: string;
        main_image: string;
        extra_images: string[];
        rows: Array<{ id?: number; size: string; stock: number; price: number | null }>;
      }> = [];

      for (const g of variationGroups) {
        let colorMain = g.existingMainImage || form.image || 'default_product.jpg';
        const extraUploads: string[] = [];
        if (g.newFiles.length > 0) {
          const vfd = new FormData();
          vfd.append('action', 'product_variant');
          vfd.append('label', form.name.trim() || `product-${productId}`);
          vfd.append('variant', g.color.trim());
          g.newFiles.forEach(file => vfd.append('files', file));
          const vUpRes = await fetch('/api/upload', { method: 'POST', credentials: 'include', body: vfd });
          const vUpData = await parseJsonSafe(vUpRes, `Image upload failed for color "${g.color.trim()}"`);
          if (!vUpRes.ok || vUpData.status !== 'success' || !Array.isArray(vUpData.filenames) || vUpData.filenames.length === 0) {
            throw new Error(vUpData.message || `Image upload failed for color "${g.color.trim()}". Changes were not saved.`);
          }
          if (!g.existingMainImage) {
            colorMain = vUpData.filenames[0];
            extraUploads.push(...vUpData.filenames.slice(1));
          } else {
            extraUploads.push(...vUpData.filenames);
          }
        }
        syncedGroups.push({
          color: g.color.trim(),
          main_image: colorMain,
          extra_images: extraUploads,
          rows: g.rows.map(r => ({
            id: r.id,
            size: r.size.trim(),
            stock: Math.max(0, Math.floor(Number(r.stock) || 0)),
            price: r.price.trim() !== '' ? Number(r.price) : null,
          })),
        });
      }

      const finalImage = form.imageUrl.trim() || form.image || undefined;
      const discountNum = Number(form.discount_price || 0);
      const payload = {
        name: form.name.trim(),
        brand: form.brand.trim(),
        sku: form.sku.trim(),
        short_description: form.short_description.trim(),
        description: form.description,
        price: Number(form.price),
        cost_price: form.cost_price.trim() !== '' ? Number(form.cost_price) : null,
        discount_price: discountNum > 0 ? discountNum : null,
        discount_expiry: form.discount_expiry ? new Date(form.discount_expiry).toISOString() : null,
        stock: totalInventory,
        base_stock: variationGroups.length > 0 ? 0 : Number(form.stock || 0),
        category_id: allCatIds[0] ?? null,
        category_ids: allCatIds,
        status: form.status,
        is_featured: form.is_featured,
        is_new: form.is_new,
        image: finalImage,
        tags,
        sizes: form.sizes.split(',').map(s => s.trim()).filter(Boolean),
        variation_groups: syncedGroups,
        deleted_variant_ids: deletedVariantIds,
      };
      const res = await fetch(`/api/products/${productId}`, {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await parseJsonSafe(res, 'Save failed');
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Save failed.');
      await Swal.fire({ icon: 'success', title: 'Product Updated', timer: 1300, showConfirmButton: false });
      router.push('/admin/products');
    } catch (err) {
      Swal.fire('Error', friendlyError(err), 'error');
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

  if (loadError) {
    return (
      <div className="admin-card p-4 text-center">
        <div className="text-danger fw-semibold mb-3">
          <i className="fas fa-exclamation-circle me-2"></i>{loadError}
        </div>
        <div className="d-flex justify-content-center gap-2">
          <button type="button" className="btn btn-sm btn-primary" onClick={loadProduct}>Retry</button>
          <Link href="/admin/products" className="btn btn-sm btn-secondary">Back to Products</Link>
        </div>
      </div>
    );
  }

  const previewImgUrl = imgSrc(form.imageUrl.trim() || form.image);
  const plainDesc = form.description.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

  return (
    <div className="pb-5">
      {/* Top Action Row (1:1 from PHP screenshot) */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div className="small fw-semibold" style={{ color: 'var(--text2)' }}>
          <i className="fas fa-tag me-1"></i> {form.name || `Product #${productId}`}
        </div>
        <div className="d-flex align-items-center gap-2">
          <Link href={productUrl(productId)} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-primary fw-semibold px-3">
            <i className="fas fa-external-link-alt me-1"></i> View Live
          </Link>
          <Link href="/admin/products" className="btn btn-sm btn-secondary fw-semibold px-3">
            <i className="fas fa-arrow-left me-1"></i> Back to Products
          </Link>
        </div>
      </div>

      {duplicateMatches.length > 0 && (
        <div className="alert alert-warning py-2 px-3 small mb-3">
          <i className="fas fa-exclamation-triangle me-1"></i>
          <strong>Possible duplicate(s) found:</strong>{' '}
          {duplicateMatches.map(m => `${m.name} (#${m.id})`).join(', ')}
        </div>
      )}

      <form onSubmit={handleSave}>
        <div className="row g-3 align-items-start">
          {/* LEFT COLUMN (66%): Basic Information, Short Description, Product Description, Product Variations */}
          <div className="col-12 col-lg-8 d-flex flex-column gap-3">
            {/* 1. Basic Information */}
            <div className="php-form-card">
              <div className="php-form-card-title">
                <i className="fas fa-info-circle"></i> Basic Information
              </div>
              <div className="row g-3">
                <div className="col-12">
                  <label className="form-label small fw-bold mb-1">
                    Product Name <span className="text-danger">*</span>
                  </label>
                  <input
                    className="form-control"
                    value={form.name}
                    onChange={e => setForm({ ...form, name: e.target.value })}
                    onBlur={checkDuplicate}
                    required
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-bold mb-1">
                    Brand <span className="text-muted fw-normal">(Optional)</span>
                  </label>
                  <input
                    className="form-control"
                    placeholder="e.g. Nike"
                    value={form.brand}
                    onChange={e => setForm({ ...form, brand: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-bold mb-1">
                    SKU <span className="text-muted fw-normal">(Optional)</span>
                  </label>
                  <input
                    className="form-control"
                    placeholder="e.g. NK-AIR-001"
                    value={form.sku}
                    onChange={e => setForm({ ...form, sku: e.target.value })}
                    onBlur={checkDuplicate}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-bold mb-1">
                    Base Price (RFW) <span className="text-danger">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    value={form.price}
                    onChange={e => setForm({ ...form, price: e.target.value })}
                    required={variationGroups.length === 0}
                  />
                </div>
                <div className="col-md-4">
                  <label className="form-label small fw-bold mb-1">
                    Cost Price (RFW) <span className="text-muted fw-normal">(Optional)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    placeholder="Purchase cost"
                    value={form.cost_price}
                    onChange={e => setForm({ ...form, cost_price: e.target.value })}
                  />
                  {Number(form.price) > 0 && form.cost_price.trim() !== '' && (
                    <small
                      className="d-block mt-1 fw-semibold"
                      style={{
                        fontSize: '0.7rem',
                        color: Number(form.price) - Number(form.cost_price) >= 0 ? '#16a34a' : '#dc2626',
                      }}
                    >
                      Profit: {(Number(form.price) - Number(form.cost_price)).toLocaleString()} RFW
                    </small>
                  )}
                </div>
                <div className={`col-md-4${variationGroups.length > 0 ? ' base-stock-disabled' : ''}`}>
                  <label className="form-label small fw-bold mb-1">
                    Base Stock <span className="text-danger">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="form-control"
                    value={form.stock}
                    disabled={variationGroups.length > 0}
                    onChange={e => setForm({ ...form, stock: e.target.value })}
                    required={variationGroups.length === 0}
                  />
                  <div className="php-inv-chip">
                    <i className="fas fa-calculator"></i>
                    <span>
                      Total Inventory: <strong className="text-primary">{totalInventory}</strong> units
                    </span>
                  </div>
                  <small className="text-muted d-block mt-1" style={{ fontSize: '0.7rem' }}>
                    {variationGroups.length > 0 ? 'Calculated from variation quantities.' : 'Main stock quantity for the base product.'}
                  </small>
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-bold mb-1">
                    Discount Price (RFW) <span className="text-muted fw-normal">(Optional)</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    className="form-control"
                    value={form.discount_price}
                    onChange={e => setForm({ ...form, discount_price: e.target.value })}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-bold mb-1">
                    Discount Expiry <span className="text-muted fw-normal">(Optional)</span>
                  </label>
                  <input
                    type="datetime-local"
                    className="form-control"
                    value={form.discount_expiry}
                    onChange={e => setForm({ ...form, discount_expiry: e.target.value })}
                  />
                  <small className="text-muted d-block mt-1" style={{ fontSize: '0.7rem', lineHeight: 1.35 }}>
                    <i className="far fa-clock me-1"></i>
                    Kigali time (EAT): <strong>{kigaliNow || '—'}</strong> — discount is removed automatically at this time.
                  </small>
                </div>
              </div>
            </div>

            {/* 2. Short Description */}
            <div className="php-form-card">
              <div className="php-form-card-title mb-2">Short Description</div>
              <input
                type="text"
                className="form-control"
                maxLength={500}
                placeholder="A short summary shown below the product name"
                value={form.short_description}
                onChange={e => setForm({ ...form, short_description: e.target.value })}
              />
              <small className="text-muted d-block mt-1" style={{ fontSize: '0.7rem' }}>
                Keep this brief so customers can scan it quickly.
              </small>
            </div>

            {/* 3. Product Description (Rich Text Editor matching PHP screenshot) */}
            <div className="php-form-card">
              <div className="php-form-card-title mb-2">Product Description</div>
              <div className="php-rte-wrap">
                <div className="php-rte-toolbar" role="toolbar" aria-label="Text formatting">
                  <div className="php-rte-group">
                    <button type="button" className="php-rte-btn" title="Bold" onMouseDown={e => { e.preventDefault(); execFmt('bold'); }}><i className="fas fa-bold"></i></button>
                    <button type="button" className="php-rte-btn" title="Italic" onMouseDown={e => { e.preventDefault(); execFmt('italic'); }}><i className="fas fa-italic"></i></button>
                    <button type="button" className="php-rte-btn" title="Underline" onMouseDown={e => { e.preventDefault(); execFmt('underline'); }}><i className="fas fa-underline"></i></button>
                    <button type="button" className="php-rte-btn" title="Clear formatting" onMouseDown={e => { e.preventDefault(); execFmt('removeFormat'); }}><i className="fas fa-eraser"></i></button>
                  </div>
                  <div className="php-rte-group">
                    <button type="button" className="php-rte-btn" title="Strikethrough" onMouseDown={e => { e.preventDefault(); execFmt('strikeThrough'); }}><i className="fas fa-strikethrough"></i></button>
                    <button type="button" className="php-rte-btn" title="Superscript" onMouseDown={e => { e.preventDefault(); execFmt('superscript'); }}><i className="fas fa-superscript"></i></button>
                    <button type="button" className="php-rte-btn" title="Subscript" onMouseDown={e => { e.preventDefault(); execFmt('subscript'); }}><i className="fas fa-subscript"></i></button>
                  </div>
                  <div className="php-rte-group">
                    <button type="button" className="php-rte-btn" title="Bullet list" onMouseDown={e => { e.preventDefault(); execFmt('insertUnorderedList'); }}><i className="fas fa-list-ul"></i></button>
                    <button type="button" className="php-rte-btn" title="Numbered list" onMouseDown={e => { e.preventDefault(); execFmt('insertOrderedList'); }}><i className="fas fa-list-ol"></i></button>
                    <button type="button" className="php-rte-btn" title="Align left" onMouseDown={e => { e.preventDefault(); execFmt('justifyLeft'); }}><i className="fas fa-align-left"></i></button>
                    <button type="button" className="php-rte-btn" title="Align center" onMouseDown={e => { e.preventDefault(); execFmt('justifyCenter'); }}><i className="fas fa-align-center"></i></button>
                  </div>
                  <div className="php-rte-group">
                    <button
                      type="button"
                      className={`php-rte-btn${codeMode ? ' is-active' : ''}`}
                      title="Toggle HTML Code View"
                      onClick={() => setCodeMode(m => !m)}
                    >
                      <i className="fas fa-code"></i>
                    </button>
                  </div>
                </div>
                {codeMode ? (
                  <textarea
                    className="form-control border-0 rounded-0 font-monospace small"
                    style={{ minHeight: '190px', boxShadow: 'none' }}
                    value={form.description}
                    onChange={e => setForm({ ...form, description: e.target.value })}
                  />
                ) : (
                  <div
                    ref={editorRef}
                    className="php-rte-body"
                    style={{ minHeight: '190px' }}
                    contentEditable
                    suppressContentEditableWarning
                    data-placeholder="Detailed product description..."
                    onInput={e => setForm(prev => ({ ...prev, description: e.currentTarget.innerHTML }))}
                  />
                )}
              </div>
              <small className="text-muted d-block mt-2" style={{ fontSize: '0.72rem' }}>
                Rich formatting, bullet points, and product details are preserved.
              </small>
            </div>

            {/* 4. Product Variations (Color-Grouped Builder matching PHP screenshot) */}
            <ProductVariationsBuilder
              groups={variationGroups}
              onChange={setVariationGroups}
              onMarkDeletedIds={ids => setDeletedVariantIds(prev => Array.from(new Set([...prev, ...ids])))}
              imgSrc={imgSrc}
            />
          </div>

          {/* RIGHT COLUMN (34%): 1. Category & Discovery, 2. Primary Product Image, 3. Live Search & Image SEO Preview, 4. Visibility & Status */}
          <div className="col-12 col-lg-4 d-flex flex-column gap-3">
            {/* 1. Category & Discovery */}
            <div className="php-form-card">
              <div className="php-form-card-title">
                <i className="fas fa-layer-group"></i> Category &amp; Discovery
              </div>

              {/* Categories chips */}
              <CategoryChipSelect
                label="Categories"
                required
                categories={parentCategories}
                allCategories={categories}
                selectedIds={selectedCategoryIds}
                onChange={handleCategoriesChange}
                placeholder="Search or type a new category..."
                helperText={
                  canManageCategories
                    ? 'Type to search existing categories, or press "+ Add" to create a new one right here.'
                    : 'Type to auto-search by English or Kinyarwanda name, press Enter or click to select.'
                }
                chipVariant="primary"
                onCreateNew={canManageCategories ? name => handleCreateCategoryInline(name, null) : undefined}
                createLabel="New Category"
              />

              {/* Subcategory chips (only visible once a parent category is selected) */}
              {selectedCategoryIds.length > 0 && (
                <CategoryChipSelect
                  label="Subcategory"
                  categories={childCategories}
                  allCategories={categories}
                  selectedIds={selectedSubcategoryIds}
                  preferredParentIds={selectedCategoryIds}
                  onChange={setSelectedSubcategoryIds}
                  placeholder={
                    childCategories.length > 0
                      ? 'Search or type a new subcategory...'
                      : 'Type a new subcategory to create...'
                  }
                  helperText={
                    canManageCategories
                      ? 'Only subcategories of selected categories are shown. Type a new name to add one under the selected category.'
                      : 'Only subcategories belonging to your selected categories are shown. Removing a category removes its subcategories.'
                  }
                  chipVariant="neutral"
                  emptyText="No subcategories available for the selected categories."
                  onCreateNew={
                    canManageCategories
                      ? name => handleCreateCategoryInline(name, selectedCategoryIds[0] || null)
                      : undefined
                  }
                  createLabel="New Subcategory"
                />
              )}

              {/* Search Tags chips */}
              <div>
                <label className="form-label small fw-bold mb-1">Search Tags</label>
                <div
                  className="form-control d-flex flex-wrap align-items-center gap-1 p-2"
                  style={{ minHeight: '46px', background: 'var(--bg2)' }}
                >
                  {tags.map((t, idx) => (
                    <span
                      key={idx}
                      className="badge d-inline-flex align-items-center gap-1 px-2 py-1"
                      style={{ background: 'var(--bg3)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '0.73rem', fontWeight: 500 }}
                    >
                      {t}
                      <button
                        type="button"
                        className="btn-close"
                        style={{ fontSize: '0.5rem' }}
                        onClick={() => setTags(prev => prev.filter((_, i) => i !== idx))}
                      />
                    </span>
                  ))}
                  <input
                    type="text"
                    className="border-0 bg-transparent flex-grow-1"
                    style={{ outline: 'none', minWidth: '90px', fontSize: '0.82rem', color: 'var(--text)' }}
                    placeholder={tags.length === 0 ? 'Add keywords...' : ''}
                    value={tagInput}
                    onChange={e => setTagInput(e.target.value)}
                    onKeyDown={handleTagKeyDown}
                    onPaste={handleTagPaste}
                  />
                </div>
                <small className="text-muted d-block mt-1" style={{ fontSize: '0.7rem', lineHeight: 1.35 }}>
                  Paste any keywords separated by commas or newlines. Products are matched directly by these tags.
                </small>
              </div>
            </div>

            {/* 2. Primary Product Image (matching PHP screenshot 2) */}
            <div className="php-form-card">
              <div className="php-form-card-title mb-2">
                <i className="fas fa-image"></i> Primary Product Image
              </div>
              <p className="text-muted mb-2" style={{ fontSize: '0.73rem', lineHeight: 1.45 }}>
                Main photo displayed on catalog and product screen. You can select <strong>one or more new images</strong> or click{' '}
                <strong style={{ color: '#d97706' }}>★ Set 1st</strong> on any gallery photo below to make it the <strong>First on Screen</strong>.
              </p>

              <div className="php-dropzone-dashed position-relative" onClick={() => fileInputRef.current?.click()}>
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: 'none' }}
                  onChange={e => e.target.files?.length && void handlePhotosUpload(e.target.files)}
                />
                <div
                  className="position-absolute top-0 start-0 m-2 px-2 py-1 rounded fw-bold"
                  style={{ background: '#facc15', color: '#111', fontSize: '0.68rem', boxShadow: '0 2px 6px rgba(0,0,0,0.12)' }}
                >
                  ★ First on Screen (Main Photo)
                </div>
                <img
                  src={previewImgUrl}
                  alt={form.name}
                  className="rounded mx-auto d-block mt-3"
                  style={{ width: '130px', height: '130px', objectFit: 'cover' }}
                  onError={(e: any) => { e.currentTarget.src = '/uploads/default_product.jpg'; }}
                />
              </div>

              <div className="d-flex justify-content-center gap-2 mt-2">
                <button type="button" className="btn btn-sm btn-primary fw-semibold px-3" onClick={() => fileInputRef.current?.click()}>
                  <i className="fas fa-plus me-1"></i> Add More Photos
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-danger fw-semibold px-3"
                  onClick={() => setForm(prev => ({ ...prev, image: originalImage, imageUrl: '' }))}
                >
                  <i className="fas fa-undo me-1"></i> Reset Selection
                </button>
              </div>

              <div className="mt-3">
                <label className="form-label text-muted small text-uppercase fw-bold mb-1" style={{ fontSize: '0.68rem' }}>
                  Or Provide New Image URL
                </label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="https://example.com/image.jpg"
                  value={form.imageUrl}
                  onChange={e => setForm({ ...form, imageUrl: e.target.value })}
                />
              </div>

              {galleryPhotos.length > 0 && (
                <div className="mt-3 pt-2 border-top" style={{ borderColor: 'var(--border)' }}>
                  <div className="text-muted text-uppercase fw-bold" style={{ fontSize: '0.68rem' }}>
                    Current Gallery Photos ({galleryPhotos.length})
                  </div>
                  <div className="text-muted mb-2" style={{ fontSize: '0.7rem' }}>
                    Click <strong style={{ color: '#d97706' }}>★ Set 1st</strong> on any photo to make it the first photo on screen
                  </div>
                  <div className="d-flex flex-wrap gap-2">
                    {galleryPhotos.map(photo => (
                      <div
                        key={photo.id}
                        className="position-relative rounded overflow-hidden border"
                        style={{ width: '74px', height: '74px', borderColor: form.image === photo.image_path ? '#facc15' : 'var(--border)' }}
                      >
                        <img src={imgSrc(photo.image_path)} alt="" className="w-100 h-100" style={{ objectFit: 'cover' }} />
                        <button
                          type="button"
                          onClick={() => void handleDeleteGalleryPhoto(photo)}
                          className="btn btn-danger btn-sm p-0 position-absolute top-0 end-0"
                          style={{ width: '18px', height: '18px', borderRadius: '50%', fontSize: '0.6rem', lineHeight: 1 }}
                          title="Delete photo"
                        >
                          ×
                        </button>
                        <button
                          type="button"
                          onClick={() => void handleSetPrimary(photo.image_path)}
                          className="border-0 position-absolute bottom-0 start-0 end-0 fw-bold py-0"
                          style={{
                            background: form.image === photo.image_path ? '#facc15' : 'rgba(15,23,42,0.85)',
                            color: form.image === photo.image_path ? '#111' : '#facc15',
                            fontSize: '0.6rem',
                            lineHeight: '18px',
                          }}
                        >
                          ★ {form.image === photo.image_path ? '1st' : 'Set 1st'}
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* 3. Live Search & Image SEO Preview (matching PHP screenshot 3) */}
            <div className="php-form-card">
              <div className="php-form-card-title mb-1">
                <i className="fab fa-google text-primary"></i> Live Search &amp; Image SEO Preview
              </div>
              <p className="text-muted mb-2" style={{ fontSize: '0.73rem', lineHeight: 1.4 }}>
                See how customers find this product on Google Search and Google Images from the name, photo, price, and description you enter.
              </p>
              <div className="d-flex flex-wrap gap-1 mb-2">
                <button
                  type="button"
                  className={`php-seo-toggle-btn${seoTab === 'search' ? ' is-active' : ''}`}
                  onClick={() => setSeoTab('search')}
                >
                  <i className="fas fa-search"></i> Google Search
                </button>
                <button
                  type="button"
                  className={`php-seo-toggle-btn${seoTab === 'images' ? ' is-active' : ''}`}
                  onClick={() => setSeoTab('images')}
                >
                  <i className="far fa-image"></i> Google Images
                </button>
              </div>

              {seoTab === 'search' ? (
                <div className="php-seo-card-inner">
                  <div className="php-seo-site-row">
                    <div className="php-seo-favicon-wrap">
                      <img src="/uploads/favicon-96.png" alt="Zora Shop Rwanda" />
                    </div>
                    <div className="php-seo-site-meta">
                      <div className="php-seo-site-name">Zora Shop Rwanda</div>
                      <div className="php-seo-url">
                        zorashoprw.com &rsaquo; products &rsaquo; {form.name ? form.name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : productId}
                      </div>
                    </div>
                  </div>
                  <div className="d-flex gap-2 align-items-start" style={{ minWidth: 0 }}>
                    <div className="flex-grow-1" style={{ minWidth: 0 }}>
                      <div className="php-seo-title">
                        {form.name.trim() || 'Product Name'} | Zora Shop Rwanda
                      </div>
                      <div className="mt-1" style={{ fontSize: '0.73rem', fontWeight: 700 }}>
                        <span className="text-success">RWF {Number(form.price || 0).toLocaleString()}</span>
                        <span className="mx-1 text-muted">&bull;</span>
                        <span style={{ color: form.status === 'draft' ? '#d97706' : '#16a34a' }}>
                          {form.status === 'draft' ? 'Draft (hidden from Google)' : 'In stock'}
                        </span>
                      </div>
                      <div className="php-seo-desc mt-1">
                        {form.short_description.trim() || plainDesc.slice(0, 140) || 'Shop quality products delivered across Kigali and Rwanda.'}
                      </div>
                    </div>
                    <div className="php-seo-thumb">
                      <img src={previewImgUrl} alt="" onError={(e: any) => { e.currentTarget.style.display = 'none'; }} />
                    </div>
                  </div>
                </div>
              ) : (
                <div className="php-seo-card-inner text-center">
                  <div
                    className="rounded-3 border overflow-hidden mx-auto mb-2"
                    style={{ width: '100%', aspectRatio: '4 / 3', background: 'var(--bg2)', borderColor: 'var(--border)' }}
                  >
                    <img src={previewImgUrl} alt="" className="w-100 h-100" style={{ objectFit: 'cover' }} />
                  </div>
                  <div className="d-flex align-items-center gap-2 text-start" style={{ minWidth: 0 }}>
                    <div className="php-seo-favicon-wrap" style={{ width: '22px', height: '22px', padding: '3px' }}>
                      <img src="/uploads/favicon-96.png" alt="Zora" />
                    </div>
                    <div className="php-seo-site-meta">
                      <div className="fw-semibold small text-truncate" style={{ color: 'var(--text)' }}>
                        {form.name.trim() || 'Product Name'} | Zora Shop Rwanda
                      </div>
                      <div className="php-seo-url">zorashoprw.com &bull; RWF {Number(form.price || 0).toLocaleString()}</div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 4. Visibility & Status */}
            <div className="php-form-card">
              <div className="php-form-card-title mb-2">
                <i className="fas fa-eye"></i> Visibility &amp; Status
              </div>
              <div className="mb-2">
                <label className="form-label small fw-bold mb-1">
                  Status <span className="text-danger">*</span>
                </label>
                <select className="form-select form-select-sm" value={form.status} onChange={e => setForm({ ...form, status: e.target.value as 'active' | 'draft' })}>
                  <option value="active">Active (Published)</option>
                  <option value="draft">Draft (Hidden)</option>
                </select>
              </div>
              <div className="form-check mb-1">
                <input id="chkFeat" type="checkbox" className="form-check-input" checked={form.is_featured} onChange={e => setForm({ ...form, is_featured: e.target.checked })} />
                <label htmlFor="chkFeat" className="form-check-label small">Featured Product</label>
              </div>
              <div className="form-check">
                <input id="chkNew" type="checkbox" className="form-check-input" checked={form.is_new} onChange={e => setForm({ ...form, is_new: e.target.checked })} />
                <label htmlFor="chkNew" className="form-check-label small">Mark as New Arrival</label>
              </div>
            </div>

            {/* Save / Cancel */}
            <div className="d-flex gap-2 justify-content-end">
              <Link href="/admin/products" className="btn btn-sm btn-outline-secondary px-3 fw-semibold">
                Cancel
              </Link>
              <button type="submit" disabled={saving} className="btn btn-sm btn-primary px-4 fw-bold shadow-sm">
                <i className="fas fa-save me-1"></i> {saving ? 'Saving...' : 'Save Changes'}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
