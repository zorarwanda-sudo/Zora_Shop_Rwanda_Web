'use client';

import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Swal from 'sweetalert2';
import type { Category } from '@/types';
import {
  ProductVariationsBuilder,
  type VariationColorGroup,
} from '@/components/admin/ProductVariationsBuilder';

export default function AddProductPage() {
  const router = useRouter();

  // Categories
  const [categories, setCategories] = useState<Category[]>([]);
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<number[]>([]);
  const [selectedSubcategoryIds, setSelectedSubcategoryIds] = useState<number[]>([]);
  const [categorySearch, setCategorySearch] = useState('');
  const [subcategorySearch, setSubcategorySearch] = useState('');
  const [showCatMenu, setShowCatMenu] = useState(false);
  const [showSubMenu, setShowSubMenu] = useState(false);

  // Basic Information
  const [name, setName] = useState('');
  const [brand, setBrand] = useState('');
  const [sku, setSku] = useState('');
  const [price, setPrice] = useState('');
  const [costPrice, setCostPrice] = useState('');
  const [stock, setStock] = useState('');
  const [discountPrice, setDiscountPrice] = useState('');
  const [discountExpiry, setDiscountExpiry] = useState('');
  const [shortDescription, setShortDescription] = useState('');
  const [description, setDescription] = useState('');
  const [productStatus, setProductStatus] = useState<'active' | 'draft'>('active');
  const [seoTab, setSeoTab] = useState<'search' | 'images'>('search');
  const [codeMode, setCodeMode] = useState(false);
  const editorRef = useRef<HTMLDivElement>(null);

  const execFmt = (command: string, value?: string) => {
    if (codeMode) return;
    editorRef.current?.focus();
    try {
      document.execCommand(command, false, value);
      if (editorRef.current) setDescription(editorRef.current.innerHTML);
    } catch {
      // ignore unsupported command
    }
  };

  // Search Tags
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');

  // Primary Images
  const [primaryFiles, setPrimaryFiles] = useState<File[]>([]);
  const [primaryPreviews, setPrimaryPreviews] = useState<string[]>([]);
  const [primaryIndex, setPrimaryIndex] = useState(0);
  const [imageUrl, setImageUrl] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Variants (color-grouped cards matching PHP)
  const [variationGroups, setVariationGroups] = useState<VariationColorGroup[]>([]);
  const [duplicateMatches, setDuplicateMatches] = useState<Array<{ id: number; name: string; sku?: string }>>([]);
  const [saving, setSaving] = useState(false);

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

  useEffect(() => {
    fetch('/api/categories', { credentials: 'include' })
      .then(r => r.json())
      .then(d => {
        if (Array.isArray(d.categories)) setCategories(d.categories);
      })
      .catch(() => {});
  }, []);

  const parentCategories = useMemo(() => categories.filter(c => !c.parent_id), [categories]);
  const childCategories = useMemo(() => {
    const allChildren = categories.filter(c => !!c.parent_id);
    if (selectedCategoryIds.length === 0) return allChildren;
    return allChildren.filter(c => c.parent_id && selectedCategoryIds.includes(c.parent_id));
  }, [categories, selectedCategoryIds]);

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

  const totalVariantStock = useMemo(
    () =>
      variationGroups.reduce(
        (sum, g) => sum + g.rows.reduce((s, row) => s + (Number(row.stock) || 0), 0),
        0
      ),
    [variationGroups]
  );
  const totalInventory = variationGroups.length > 0 ? totalVariantStock : (Number(stock) || 0);

  const checkDuplicateName = async (productName: string) => {
    const trimmed = productName.trim();
    if (trimmed.length < 2) {
      setDuplicateMatches([]);
      return;
    }
    try {
      const res = await fetch(`/api/products/check-duplicate?name=${encodeURIComponent(trimmed)}`, { credentials: 'include' });
      const data = await res.json();
      setDuplicateMatches(Array.isArray(data.matches) ? data.matches : []);
    } catch {
      // non-fatal
    }
  };

  // Tag Helpers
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

  // Primary Image Helpers
  const handleFilesAdded = (files: FileList | File[]) => {
    const newFiles = Array.from(files).filter(f => f.type.startsWith('image/'));
    if (newFiles.length === 0) return;
    setPrimaryFiles(prev => [...prev, ...newFiles]);
    newFiles.forEach(file => {
      const reader = new FileReader();
      reader.onload = e => {
        if (typeof e.target?.result === 'string') {
          setPrimaryPreviews(prev => [...prev, e.target!.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const removePrimaryImage = (index: number) => {
    setPrimaryFiles(prev => prev.filter((_, i) => i !== index));
    setPrimaryPreviews(prev => prev.filter((_, i) => i !== index));
    setPrimaryIndex(prev => (prev === index ? 0 : prev > index ? prev - 1 : prev));
  };

  const clearAllImages = () => {
    setPrimaryFiles([]);
    setPrimaryPreviews([]);
    setPrimaryIndex(0);
    setImageUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleClearForm = async () => {
    const confirm = await Swal.fire({
      title: 'Clear all form fields?',
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Clear Form',
    });
    if (!confirm.isConfirmed) return;
    setName('');
    setBrand('');
    setSku('');
    setPrice('');
    setCostPrice('');
    setStock('');
    setDiscountPrice('');
    setDiscountExpiry('');
    setShortDescription('');
    setDescription('');
    if (editorRef.current) editorRef.current.innerHTML = '';
    setSelectedCategoryIds([]);
    setSelectedSubcategoryIds([]);
    setTags([]);
    setTagInput('');
    setVariationGroups([]);
    clearAllImages();
    setDuplicateMatches([]);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const allCatIds = Array.from(new Set([...selectedCategoryIds, ...selectedSubcategoryIds]));
    if (!name.trim()) {
      Swal.fire('Missing Name', 'Please enter a product name.', 'warning');
      return;
    }
    if (allCatIds.length === 0) {
      Swal.fire('Missing Category', 'Please add at least one category.', 'warning');
      return;
    }
    if (variationGroups.length === 0 && !price) {
      Swal.fire('Missing Price', 'Base price is required when no variations are added.', 'warning');
      return;
    }

    // Validate duplicate colors & sizes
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
    try {
      const uploadedPrimaryNames: string[] = [];
      if (primaryFiles.length > 0) {
        const fd = new FormData();
        primaryFiles.forEach(file => fd.append('files', file));
        const upRes = await fetch('/api/upload', { method: 'POST', credentials: 'include', body: fd });
        const upData = await upRes.json();
        if (upData.status === 'success' && Array.isArray(upData.filenames)) {
          uploadedPrimaryNames.push(...upData.filenames);
        }
      }

      let mainImage = imageUrl.trim() || 'default_product.jpg';
      let galleryImages: string[] = [];
      if (uploadedPrimaryNames.length > 0) {
        const pIdx = Math.min(primaryIndex, uploadedPrimaryNames.length - 1);
        mainImage = uploadedPrimaryNames[pIdx];
        galleryImages = uploadedPrimaryNames.filter((_, i) => i !== pIdx);
      }

      const processedVariants: any[] = [];
      const inventoryRows: any[] = [];
      const extraGallery: string[] = [...galleryImages];

      for (const g of variationGroups) {
        let colorMainImage = mainImage;
        if (g.newFiles.length > 0) {
          const vfd = new FormData();
          g.newFiles.forEach(file => vfd.append('files', file));
          const vUpRes = await fetch('/api/upload', { method: 'POST', credentials: 'include', body: vfd });
          const vUpData = await vUpRes.json();
          if (vUpData.status === 'success' && Array.isArray(vUpData.filenames) && vUpData.filenames.length > 0) {
            colorMainImage = vUpData.filenames[0];
            vUpData.filenames.slice(1).forEach((fn: string) => extraGallery.push(fn));
          }
        }
        for (const r of g.rows) {
          const rowPrice = r.price.trim() !== '' ? Number(r.price) : Number(price || 0);
          const rowStock = Math.max(0, Math.floor(Number(r.stock) || 0));
          processedVariants.push({
            color_name: g.color.trim(),
            price: r.price.trim() !== '' ? rowPrice : null,
            image_path: colorMainImage,
            sizes: r.size.trim(),
            stock: rowStock,
          });
          inventoryRows.push({
            color_name: g.color.trim() || 'Standard',
            size_name: r.size.trim() || 'Standard',
            price: rowPrice,
            stock: rowStock,
          });
        }
      }

      const payload = {
        name: name.trim(),
        brand: brand.trim(),
        sku: sku.trim(),
        short_description: shortDescription.trim(),
        description,
        category_id: allCatIds[0],
        category_ids: allCatIds,
        price: Number(price || 0),
        cost_price: costPrice.trim() !== '' ? Number(costPrice) : null,
        discount_price: discountPrice ? Number(discountPrice) : null,
        discount_expiry: discountExpiry || null,
        stock: totalInventory,
        base_stock: variationGroups.length > 0 ? 0 : (Number(stock) || 0),
        image: mainImage,
        gallery_images: extraGallery,
        tags,
        colors: processedVariants,
        inventory: inventoryRows,
        sizes: Array.from(new Set(inventoryRows.map(r => r.size_name).filter(Boolean))),
        is_featured: false,
        is_new: true,
        status: productStatus,
      };

      const res = await fetch('/api/products', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || (data.status !== 'success' && !data.product)) {
        throw new Error(data.message || 'Failed to save product.');
      }

      await Swal.fire({
        icon: 'success',
        title: 'Product Saved!',
        text: productStatus === 'draft' ? `"${name}" saved as draft.` : `"${name}" published to catalog.`,
        timer: 1500,
        showConfirmButton: false,
      });
      router.push('/admin/products');
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to save product.', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-5">
      {/* Top Right Action Buttons (1:1 from PHP screenshot) */}
      <div className="d-flex justify-content-end align-items-center gap-2 mb-3">
        <button type="button" className="btn btn-sm btn-outline-danger fw-semibold px-3" onClick={handleClearForm}>
          <i className="fas fa-trash-alt me-1"></i> Clear Form
        </button>
        <Link href="/admin/products" className="btn btn-sm btn-secondary fw-semibold px-3">
          Cancel
        </Link>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="row g-3 align-items-start">
          {/* LEFT COLUMN (66%): Basic Information, Short Description, Description, Variations, SEO */}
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
                    type="text"
                    className="form-control"
                    placeholder="e.g. Nike Air Max Sneakers"
                    value={name}
                    onChange={e => setName(e.target.value)}
                    onBlur={e => void checkDuplicateName(e.target.value)}
                    required
                  />
                  {duplicateMatches.length > 0 && (
                    <div className="alert alert-warning py-2 px-3 small mt-2 mb-0">
                      <i className="fas fa-exclamation-triangle me-1"></i>
                      <strong>Possible duplicate(s):</strong>{' '}
                      {duplicateMatches.map((m, i) => (
                        <span key={m.id}>
                          {i > 0 ? ', ' : ''}
                          <Link href={`/admin/products/${m.id}/edit`} className="fw-semibold text-decoration-underline">
                            {m.name} (#{m.id})
                          </Link>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="col-md-6">
                  <label className="form-label small fw-bold mb-1">
                    Brand <span className="text-muted fw-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Nike"
                    value={brand}
                    onChange={e => setBrand(e.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-bold mb-1">
                    SKU <span className="text-muted fw-normal">(Optional)</span>
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. NK-AIR-001"
                    value={sku}
                    onChange={e => setSku(e.target.value)}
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
                    placeholder="Selling price"
                    value={price}
                    onChange={e => setPrice(e.target.value)}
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
                    value={costPrice}
                    onChange={e => setCostPrice(e.target.value)}
                  />
                  {Number(price) > 0 && costPrice.trim() !== '' && (
                    <small
                      className="d-block mt-1 fw-semibold"
                      style={{
                        fontSize: '0.7rem',
                        color: Number(price) - Number(costPrice) >= 0 ? '#16a34a' : '#dc2626',
                      }}
                    >
                      Profit: {(Number(price) - Number(costPrice)).toLocaleString()} RFW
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
                    placeholder="Quantity"
                    value={stock}
                    disabled={variationGroups.length > 0}
                    onChange={e => setStock(e.target.value)}
                    required={variationGroups.length === 0}
                  />
                  <div className="php-inv-chip">
                    <i className="fas fa-calculator"></i>
                    <span>
                      Total Inventory: <strong className="text-primary">{totalInventory}</strong> units
                    </span>
                  </div>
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
                    placeholder="e.g. 20000"
                    value={discountPrice}
                    onChange={e => setDiscountPrice(e.target.value)}
                  />
                </div>
                <div className="col-md-6">
                  <label className="form-label small fw-bold mb-1">
                    Discount Expiry <span className="text-muted fw-normal">(Optional)</span>
                  </label>
                  <input
                    type="datetime-local"
                    className="form-control"
                    value={discountExpiry}
                    onChange={e => setDiscountExpiry(e.target.value)}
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
              <textarea
                className="form-control"
                rows={2}
                maxLength={500}
                placeholder="A short summary shown below the product name"
                value={shortDescription}
                onChange={e => setShortDescription(e.target.value)}
              />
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
                    style={{ minHeight: '155px', boxShadow: 'none' }}
                    value={description}
                    onChange={e => setDescription(e.target.value)}
                    placeholder="<p>Detailed HTML product description...</p>"
                  />
                ) : (
                  <div
                    ref={editorRef}
                    className="php-rte-body"
                    contentEditable
                    suppressContentEditableWarning
                    data-placeholder="Detailed product description, features, and specifications..."
                    onInput={e => setDescription(e.currentTarget.innerHTML)}
                  />
                )}
              </div>
              <small className="text-muted d-block mt-2" style={{ fontSize: '0.72rem' }}>
                Rich formatting, bullet points, and exact original styling are preserved.
              </small>
            </div>

            {/* 4. Product Variations (Color-Grouped Builder matching PHP screenshot) */}
            <ProductVariationsBuilder
              groups={variationGroups}
              onChange={setVariationGroups}
            />

          </div>

          {/* RIGHT COLUMN (34%): 1. Category & Discovery, 2. Primary Product Image, 3. Live Search & Image SEO Preview, 4. Visibility & Status */}
          <div className="col-12 col-lg-4 d-flex flex-column gap-3">
            {/* 1. Category & Discovery */}
            <div className="php-form-card">
              <div className="php-form-card-title">
                <i className="fas fa-layer-group"></i> Category &amp; Discovery
              </div>

              {/* Categories Multi-Tag Picker */}
              <div className="mb-3 position-relative">
                <label className="form-label small fw-bold mb-1">
                  Categories <span className="text-danger">*</span>
                </label>
                <div
                  className="form-control d-flex flex-wrap align-items-center gap-1 p-2"
                  style={{ minHeight: '42px', background: 'var(--bg2)', cursor: 'text' }}
                  onClick={() => setShowCatMenu(true)}
                >
                  {selectedCategoryIds.map(cid => {
                    const cat = categories.find(c => c.id === cid);
                    if (!cat) return null;
                    return (
                      <span key={cid} className="badge bg-primary-subtle text-primary border border-primary-subtle d-inline-flex align-items-center gap-1 px-2 py-1" style={{ fontSize: '0.73rem' }}>
                        {cat.name}
                        <button
                          type="button"
                          className="btn-close"
                          style={{ fontSize: '0.5rem' }}
                          onClick={e => {
                            e.stopPropagation();
                            setSelectedCategoryIds(prev => prev.filter(id => id !== cid));
                          }}
                        />
                      </span>
                    );
                  })}
                  <input
                    type="text"
                    className="border-0 bg-transparent flex-grow-1"
                    style={{ outline: 'none', minWidth: '120px', fontSize: '0.82rem', color: 'var(--text)' }}
                    placeholder={selectedCategoryIds.length === 0 ? 'Search and add one or more categories' : 'Add category...'}
                    value={categorySearch}
                    onFocus={() => setShowCatMenu(true)}
                    onBlur={() => setTimeout(() => setShowCatMenu(false), 180)}
                    onChange={e => setCategorySearch(e.target.value)}
                  />
                </div>
                {showCatMenu && filteredParents.length > 0 && (
                  <div className="position-absolute start-0 end-0 mt-1 border rounded-3 shadow-sm overflow-auto" style={{ maxHeight: '180px', background: 'var(--card)', zIndex: 25, borderColor: 'var(--border)' }}>
                    {filteredParents.map(c => (
                      <button
                        key={c.id}
                        type="button"
                        className="dropdown-item py-2 px-3 small text-start w-100"
                        onMouseDown={e => {
                          e.preventDefault();
                          setSelectedCategoryIds(prev => [...prev, c.id]);
                          setCategorySearch('');
                        }}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                )}
                <small className="text-muted d-block mt-1" style={{ fontSize: '0.7rem' }}>
                  Add all categories that apply to this product.
                </small>
              </div>

              {/* Subcategory Multi-Tag Picker */}
              <div className="mb-3 position-relative">
                <label className="form-label small fw-bold mb-1">Subcategory</label>
                <div
                  className="form-control d-flex flex-wrap align-items-center gap-1 p-2"
                  style={{ minHeight: '42px', background: 'var(--bg2)', cursor: 'text' }}
                  onClick={() => setShowSubMenu(true)}
                >
                  {selectedSubcategoryIds.map(sid => {
                    const cat = categories.find(c => c.id === sid);
                    if (!cat) return null;
                    return (
                      <span key={sid} className="badge bg-secondary-subtle text-secondary border d-inline-flex align-items-center gap-1 px-2 py-1" style={{ fontSize: '0.73rem' }}>
                        {cat.name}
                        <button
                          type="button"
                          className="btn-close"
                          style={{ fontSize: '0.5rem' }}
                          onClick={e => {
                            e.stopPropagation();
                            setSelectedSubcategoryIds(prev => prev.filter(id => id !== sid));
                          }}
                        />
                      </span>
                    );
                  })}
                  <input
                    type="text"
                    className="border-0 bg-transparent flex-grow-1"
                    style={{ outline: 'none', minWidth: '120px', fontSize: '0.82rem', color: 'var(--text)' }}
                    placeholder={selectedSubcategoryIds.length === 0 ? 'Select subcategories (optional)' : 'Add subcategory...'}
                    value={subcategorySearch}
                    onFocus={() => setShowSubMenu(true)}
                    onBlur={() => setTimeout(() => setShowSubMenu(false), 180)}
                    onChange={e => setSubcategorySearch(e.target.value)}
                  />
                </div>
                {showSubMenu && filteredChildren.length > 0 && (
                  <div className="position-absolute start-0 end-0 mt-1 border rounded-3 shadow-sm overflow-auto" style={{ maxHeight: '180px', background: 'var(--card)', zIndex: 25, borderColor: 'var(--border)' }}>
                    {filteredChildren.map(c => (
                      <button
                        key={c.id}
                        type="button"
                        className="dropdown-item py-2 px-3 small text-start w-100"
                        onMouseDown={e => {
                          e.preventDefault();
                          setSelectedSubcategoryIds(prev => [...prev, c.id]);
                          setSubcategorySearch('');
                        }}
                      >
                        {c.name}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Search Tags */}
              <div>
                <label className="form-label small fw-bold mb-1">Search Tags</label>
                <div
                  className="form-control d-flex flex-wrap align-items-center gap-1 p-2"
                  style={{ minHeight: '42px', background: 'var(--bg2)' }}
                >
                  {tags.map((t, idx) => (
                    <span key={idx} className="badge bg-light text-dark border d-inline-flex align-items-center gap-1 px-2 py-1" style={{ fontSize: '0.73rem' }}>
                      {t}
                      <button type="button" className="btn-close" style={{ fontSize: '0.5rem' }} onClick={() => setTags(prev => prev.filter((_, i) => i !== idx))} />
                    </span>
                  ))}
                  <input
                    type="text"
                    className="border-0 bg-transparent flex-grow-1"
                    style={{ outline: 'none', minWidth: '120px', fontSize: '0.82rem', color: 'var(--text)' }}
                    placeholder={tags.length === 0 ? 'Type a tag and press comma or Enter (e.g. shoes, fashion)' : 'Add tag...'}
                    value={tagInput}
                    onChange={e => setTagInput(e.target.value)}
                    onKeyDown={handleTagKeyDown}
                    onPaste={handleTagPaste}
                  />
                </div>
                <small className="text-muted d-block mt-1" style={{ fontSize: '0.7rem', lineHeight: 1.35 }}>
                  Enter keywords separated by commas or newlines. The exact original tags are saved to optimize storefront searches.
                </small>
              </div>
            </div>

            {/* 2. Primary Product Image */}
            <div className="php-form-card">
              <div className="php-form-card-title mb-2">
                <i className="fas fa-image"></i> Primary Product Image
              </div>
              <p className="text-muted mb-2" style={{ fontSize: '0.74rem', lineHeight: 1.45 }}>
                Main photo displayed on catalog and product screen. You can select <strong>one or more images</strong>: pick which photo is the{' '}
                <strong style={{ color: '#d97706' }}>★ First on Screen</strong>. Remaining photos are automatically saved into the gallery.
              </p>

              <div
                className={`php-dropzone-dashed${isDragOver ? ' dragover' : ''}`}
                onDragOver={e => { e.preventDefault(); setIsDragOver(true); }}
                onDragLeave={() => setIsDragOver(false)}
                onDrop={e => {
                  e.preventDefault();
                  setIsDragOver(false);
                  if (e.dataTransfer.files?.length) handleFilesAdded(e.dataTransfer.files);
                }}
                onClick={() => fileInputRef.current?.click()}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/*"
                  multiple
                  style={{ display: 'none' }}
                  onChange={e => e.target.files?.length && handleFilesAdded(e.target.files)}
                />
                <button
                  type="button"
                  className="btn btn-sm btn-primary fw-bold px-3"
                  onClick={e => {
                    e.stopPropagation();
                    fileInputRef.current?.click();
                  }}
                >
                  <i className="fas fa-folder-open me-1"></i> Choose Photos
                </button>
              </div>

              {primaryPreviews.length > 0 && (
                <div className="mt-2">
                  <div className="d-flex flex-wrap gap-2">
                    {primaryPreviews.map((src, idx) => (
                      <div
                        key={idx}
                        onClick={() => setPrimaryIndex(idx)}
                        className="position-relative rounded overflow-hidden"
                        style={{
                          width: '68px',
                          height: '68px',
                          cursor: 'pointer',
                          border: idx === primaryIndex ? '2.5px solid #2563eb' : '1.5px solid var(--border)',
                        }}
                      >
                        <img src={src} alt="" className="w-100 h-100" style={{ objectFit: 'cover' }} />
                        <button
                          type="button"
                          className="btn btn-danger btn-sm p-0 position-absolute top-0 end-0"
                          style={{ width: '18px', height: '18px', fontSize: '0.6rem', borderRadius: '50%' }}
                          onClick={e => { e.stopPropagation(); removePrimaryImage(idx); }}
                        >
                          ×
                        </button>
                        {idx === primaryIndex && (
                          <div
                            className="position-absolute bottom-0 start-0 end-0 text-center fw-bold"
                            style={{ background: '#facc15', color: '#111', fontSize: '0.56rem', padding: '1px 2px' }}
                          >
                            ★ First
                          </div>
                        )}
                      </div>
                    ))}
                  </div>
                  <div className="d-flex gap-2 mt-2">
                    <button type="button" className="btn btn-sm btn-primary" onClick={() => fileInputRef.current?.click()}>
                      <i className="fas fa-plus me-1"></i> Add More
                    </button>
                    <button type="button" className="btn btn-sm btn-outline-danger" onClick={clearAllImages}>
                      Clear
                    </button>
                  </div>
                </div>
              )}

              <div className="mt-3">
                <label className="form-label text-muted small text-uppercase fw-bold mb-1" style={{ fontSize: '0.68rem' }}>
                  Or Provide Image URL
                </label>
                <input
                  type="text"
                  className="form-control form-control-sm"
                  placeholder="https://example.com/product.jpg"
                  value={imageUrl}
                  onChange={e => setImageUrl(e.target.value)}
                />
              </div>
            </div>

            {/* 3. Live Search & Image SEO Preview (moved to right column matching PHP screenshot) */}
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
                  <div className="d-flex align-items-center gap-2 mb-1">
                    <img
                      src="/uploads/logo.png"
                      alt="Zora"
                      style={{ width: '20px', height: '20px', borderRadius: '50%', objectFit: 'cover', border: '1px solid var(--border)' }}
                    />
                    <div className="min-w-0">
                      <div className="fw-bold" style={{ fontSize: '0.72rem', lineHeight: 1.1, color: 'var(--text)' }}>Zora Shop Rwanda</div>
                      <div className="text-muted text-truncate" style={{ fontSize: '0.66rem' }}>
                        zorashoprw.com &rsaquo; products &rsaquo; {name ? name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : 'new-product'}
                      </div>
                    </div>
                  </div>
                  <div className="d-flex gap-2 align-items-start mt-1">
                    <div className="flex-grow-1 min-w-0">
                      <div className="fw-semibold" style={{ color: '#1a0dab', fontSize: '0.92rem', lineHeight: 1.25 }}>
                        {name.trim() || 'Your Product Name'} | Zora Shop Rwanda
                      </div>
                      <div className="mt-1" style={{ fontSize: '0.72rem', fontWeight: 700 }}>
                        <span className="text-success">RWF {Number(price || 0).toLocaleString()}</span>
                        <span className="mx-1 text-muted">&bull;</span>
                        <span style={{ color: productStatus === 'draft' ? '#d97706' : '#16a34a' }}>
                          {productStatus === 'draft' ? 'Draft (hidden from Google)' : 'In stock'}
                        </span>
                      </div>
                      <div className="text-muted mt-1" style={{ fontSize: '0.72rem', lineHeight: 1.38 }}>
                        {shortDescription.trim() ||
                          description.replace(/<[^>]+>/g, '').trim().slice(0, 120) ||
                          `Buy ${name.trim() || 'Your Product Name'} at Zora Online Shopping Rwanda. Fast delivery in Kigali.`}
                      </div>
                    </div>
                    <div className="php-seo-thumb">
                      {primaryPreviews[primaryIndex] || imageUrl.trim() ? (
                        <img src={primaryPreviews[primaryIndex] || imageUrl.trim()} alt="" />
                      ) : (
                        <i className="fas fa-image"></i>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="php-seo-card-inner text-center">
                  <div
                    className="rounded border d-flex align-items-center justify-content-center overflow-hidden mx-auto mb-2"
                    style={{ width: '100%', aspectRatio: '4 / 3', background: 'var(--bg2)', borderColor: 'var(--border)' }}
                  >
                    {primaryPreviews[primaryIndex] || imageUrl.trim() ? (
                      <img src={primaryPreviews[primaryIndex] || imageUrl.trim()} alt="" className="w-100 h-100" style={{ objectFit: 'cover' }} />
                    ) : (
                      <i className="fas fa-image fa-2x text-muted opacity-50"></i>
                    )}
                  </div>
                  <div className="text-start">
                    <div className="fw-semibold small text-truncate">{name.trim() || 'Your Product Name'} | Zora Shop Rwanda</div>
                    <div className="text-muted" style={{ fontSize: '0.68rem' }}>zorashoprw.com &bull; RWF {Number(price || 0).toLocaleString()}</div>
                  </div>
                </div>
              )}
            </div>

            {/* 4. Visibility & Status */}
            <div className="php-form-card">
              <div className="php-form-card-title mb-2">
                <i className="fas fa-eye"></i> Visibility &amp; Status
              </div>
              <label className="form-label small fw-bold mb-1">
                Status <span className="text-danger">*</span>
              </label>
              <select
                className="form-select form-select-sm"
                value={productStatus}
                onChange={e => setProductStatus(e.target.value as 'active' | 'draft')}
              >
                <option value="active">Active (Published)</option>
                <option value="draft">Draft (Hidden)</option>
              </select>
            </div>

            {/* Bottom Submit Actions */}
            <div className="d-flex gap-2 justify-content-end">
              <button type="button" className="btn btn-sm btn-outline-danger px-3" onClick={handleClearForm}>
                Clear Form
              </button>
              <Link href="/admin/products" className="btn btn-sm btn-outline-secondary px-3">
                Cancel
              </Link>
              <button type="submit" disabled={saving} className="btn btn-sm btn-success px-4 fw-bold">
                <i className="fas fa-save me-1"></i> {saving ? 'Saving...' : productStatus === 'draft' ? 'Save Draft' : 'Save Product'}
              </button>
            </div>
          </div>
        </div>
      </form>
    </div>
  );
}
