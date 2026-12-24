'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import Swal from 'sweetalert2';
import { Category } from '@/types';

interface VariantSize {
  size: string;
  stock: number;
}

interface VariantItem {
  id: string;
  color_name: string;
  price: string;
  files: File[];
  previewUrls: string[];
  sizes: VariantSize[];
}

export default function AddProductPage() {
  const router = useRouter();

  // Basic Information
  const [categories, setCategories] = useState<Category[]>([]);
  const [name, setName] = useState('');
  const [categoryId, setCategoryId] = useState<number | ''>('');
  const [price, setPrice] = useState<string>('');
  const [discountPrice, setDiscountPrice] = useState<string>('');
  const [discountExpiry, setDiscountExpiry] = useState<string>('');
  const [stock, setStock] = useState<string>('0');
  const [description, setDescription] = useState('');
  const [productStatus, setProductStatus] = useState<'active' | 'draft'>('active');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');

  // Primary Images
  const [primaryFiles, setPrimaryFiles] = useState<File[]>([]);
  const [primaryPreviews, setPrimaryPreviews] = useState<string[]>([]);
  const [imageUrl, setImageUrl] = useState('');
  const [isDragOver, setIsDragOver] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Dynamic Variants
  const [variants, setVariants] = useState<VariantItem[]>([]);
  const [duplicateMatches, setDuplicateMatches] = useState<Array<{ id: number; name: string; sku?: string; status?: string }>>([]);
  const [saving, setSaving] = useState(false);

  const checkDuplicateName = async (productName: string) => {
    const trimmed = productName.trim();
    if (trimmed.length < 2) {
      setDuplicateMatches([]);
      return;
    }
    try {
      const res = await fetch(`/api/products/check-duplicate?name=${encodeURIComponent(trimmed)}`);
      const data = await res.json();
      setDuplicateMatches(Array.isArray(data.matches) ? data.matches : []);
    } catch {
      // non-fatal
    }
  };

  useEffect(() => {
    fetch('/api/categories')
      .then((r) => r.json())
      .then((d) => {
        if (d.categories && d.categories.length > 0) {
          setCategories(d.categories);
          setCategoryId(d.categories[0].id);
        }
      })
      .catch((e) => console.error(e));
  }, []);

  // Update total stock from variants if variants exist
  useEffect(() => {
    if (variants.length > 0) {
      let total = 0;
      variants.forEach((v) => {
        v.sizes.forEach((s) => {
          total += Number(s.stock) || 0;
        });
      });
      setStock(total.toString());
    }
  }, [variants]);

  // Handle Tag Input (supports commas, Enter, pasting bullets/numbered lists)
  const addTag = (text: string) => {
    const cleaned = text
      .replace(/^[\s\d.\-*•#–—]+/, '')
      .replace(/^["'`]|["'`]$/g, '')
      .trim();
    if (cleaned && !tags.includes(cleaned)) {
      setTags((prev) => [...prev, cleaned]);
    }
  };

  const handleTagKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' || e.key === ',') {
      e.preventDefault();
      if (tagInput.trim()) {
        addTag(tagInput);
        setTagInput('');
      }
    } else if (e.key === 'Backspace' && !tagInput && tags.length > 0) {
      setTags((prev) => prev.slice(0, -1));
    }
  };

  const handleTagPaste = (e: React.ClipboardEvent<HTMLInputElement>) => {
    e.preventDefault();
    const pasted = e.clipboardData.getData('text');
    const parts = pasted.split(/[,;\n\r\t•#\-]/);
    parts.forEach((p) => addTag(p));
  };

  const removeTag = (indexToRemove: number) => {
    setTags((prev) => prev.filter((_, i) => i !== indexToRemove));
  };

  // Primary Image Handling
  const handleFilesAdded = (files: FileList | File[]) => {
    const newFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (newFiles.length === 0) return;

    setPrimaryFiles((prev) => [...prev, ...newFiles]);

    newFiles.forEach((file) => {
      const reader = new FileReader();
      reader.onload = (e) => {
        if (e.target?.result) {
          setPrimaryPreviews((prev) => [...prev, e.target!.result as string]);
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const removePrimaryImage = (index: number) => {
    setPrimaryFiles((prev) => prev.filter((_, i) => i !== index));
    setPrimaryPreviews((prev) => prev.filter((_, i) => i !== index));
  };

  const clearAllImages = () => {
    setPrimaryFiles([]);
    setPrimaryPreviews([]);
    setImageUrl('');
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  // Variant Helpers
  const addVariant = () => {
    const newVariant: VariantItem = {
      id: Math.random().toString(36).substring(2, 9),
      color_name: '',
      price: '',
      files: [],
      previewUrls: [],
      sizes: [{ size: '', stock: 0 }],
    };
    setVariants((prev) => [...prev, newVariant]);
  };

  const removeVariant = (id: string) => {
    setVariants((prev) => prev.filter((v) => v.id !== id));
  };

  const updateVariantField = (id: string, field: 'color_name' | 'price', value: string) => {
    setVariants((prev) =>
      prev.map((v) => (v.id === id ? { ...v, [field]: value } : v))
    );
  };

  const handleVariantFilesAdded = (id: string, files: FileList | File[]) => {
    const newFiles = Array.from(files).filter((f) => f.type.startsWith('image/'));
    if (newFiles.length === 0) return;

    setVariants((prev) =>
      prev.map((v) => {
        if (v.id !== id) return v;
        const updatedFiles = [...v.files, ...newFiles];
        const newPreviews: string[] = [...v.previewUrls];

        newFiles.forEach((file) => {
          const reader = new FileReader();
          reader.onload = (e) => {
            if (e.target?.result) {
              setVariants((current) =>
                current.map((currV) => {
                  if (currV.id !== id) return currV;
                  if (!currV.previewUrls.includes(e.target!.result as string)) {
                    return { ...currV, previewUrls: [...currV.previewUrls, e.target!.result as string] };
                  }
                  return currV;
                })
              );
            }
          };
          reader.readAsDataURL(file);
        });

        return { ...v, files: updatedFiles, previewUrls: newPreviews };
      })
    );
  };

  const removeVariantFile = (variantId: string, fileIndex: number) => {
    setVariants((prev) =>
      prev.map((v) => {
        if (v.id !== variantId) return v;
        return {
          ...v,
          files: v.files.filter((_, i) => i !== fileIndex),
          previewUrls: v.previewUrls.filter((_, i) => i !== fileIndex),
        };
      })
    );
  };

  const addVariantSize = (variantId: string) => {
    setVariants((prev) =>
      prev.map((v) => {
        if (v.id !== variantId) return v;
        return { ...v, sizes: [...v.sizes, { size: '', stock: 0 }] };
      })
    );
  };

  const updateVariantSize = (
    variantId: string,
    sizeIndex: number,
    field: 'size' | 'stock',
    value: string | number
  ) => {
    setVariants((prev) =>
      prev.map((v) => {
        if (v.id !== variantId) return v;
        const newSizes = [...v.sizes];
        newSizes[sizeIndex] = {
          ...newSizes[sizeIndex],
          [field]: field === 'stock' ? Math.max(0, Number(value)) : value,
        };
        return { ...v, sizes: newSizes };
      })
    );
  };

  const removeVariantSize = (variantId: string, sizeIndex: number) => {
    setVariants((prev) =>
      prev.map((v) => {
        if (v.id !== variantId) return v;
        return { ...v, sizes: v.sizes.filter((_, i) => i !== sizeIndex) };
      })
    );
  };

  // Submit Handler
  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      Swal.fire('Required', 'Please enter a product title.', 'warning');
      return;
    }
    if (!price || Number(price) <= 0) {
      Swal.fire('Required', 'Please enter a valid base price.', 'warning');
      return;
    }
    if (primaryPreviews.length === 0 && !imageUrl.trim()) {
      Swal.fire('Required', 'Please add at least 1 product image or provide an image URL.', 'warning');
      return;
    }

    // Check duplicate color names
    const seenColors = new Set<string>();
    for (const v of variants) {
      const c = v.color_name.trim().toLowerCase();
      if (c) {
        if (seenColors.has(c)) {
          Swal.fire(
            'Duplicate Variant',
            `Variant color "${v.color_name.trim()}" is duplicated. Please use unique variation names.`,
            'warning'
          );
          return;
        }
        seenColors.add(c);
      }
    }

    setSaving(true);

    try {
      // 1. Upload primary images if any files exist
      let uploadedPrimaryNames: string[] = [];
      if (primaryFiles.length > 0) {
        const formData = new FormData();
        primaryFiles.forEach((file) => formData.append('files', file));
        const upRes = await fetch('/api/upload', { method: 'POST', body: formData });
        const upData = await upRes.json();
        if (upData.status === 'success' && upData.filenames) {
          uploadedPrimaryNames = upData.filenames;
        }
      }

      const mainImage = uploadedPrimaryNames[0] || imageUrl || 'default_product.jpg';
      const galleryImages = uploadedPrimaryNames.length > 1 ? uploadedPrimaryNames.slice(1) : [];

      // 2. Upload variant images if any
      const processedVariants: any[] = [];
      const inventoryRows: any[] = [];

      for (const v of variants) {
        let vImageName = mainImage;
        if (v.files.length > 0) {
          const vFormData = new FormData();
          v.files.forEach((file) => vFormData.append('files', file));
          const vUpRes = await fetch('/api/upload', { method: 'POST', body: vFormData });
          const vUpData = await vUpRes.json();
          if (vUpData.status === 'success' && vUpData.filenames && vUpData.filenames.length > 0) {
            vImageName = vUpData.filenames[0];
          }
        }

        const sizeList = v.sizes.map((s) => s.size).filter(Boolean);
        const vPrice = v.price ? Number(v.price) : Number(price);

        processedVariants.push({
          color_name: v.color_name,
          price: vPrice,
          image_path: vImageName,
          sizes: sizeList,
        });

        v.sizes.forEach((s) => {
          inventoryRows.push({
            color_name: v.color_name || 'Standard',
            size_name: s.size || 'Standard',
            price: vPrice,
            stock: Number(s.stock) || 0,
          });
        });
      }

      // 3. Build product payload
      const payload = {
        name,
        category_id: categoryId ? Number(categoryId) : null,
        price: Number(price),
        discount_price: discountPrice ? Number(discountPrice) : null,
        discount_expiry: discountExpiry || null,
        stock: Number(stock),
        description,
        image: mainImage,
        gallery_images: galleryImages,
        tags,
        colors: processedVariants,
        inventory: inventoryRows,
        sizes: Array.from(new Set(inventoryRows.map((r) => r.size_name).filter(Boolean))),
        is_featured: false,
        is_new: true,
        status: productStatus,
      };

      const res = await fetch('/api/products', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });

      const data = await res.json();

      if (data.status === 'success' || data.product) {
        await Swal.fire({
          icon: 'success',
          title: 'Product Saved!',
          text: productStatus === 'draft'
            ? `"${name}" has been saved as a draft.`
            : `"${name}" has been published to the catalog.`,
          timer: 1600,
          showConfirmButton: false,
        });
        router.push('/admin/products');
      } else {
        Swal.fire('Error', data.message || 'Failed to create product', 'error');
      }
    } catch (err: any) {
      Swal.fire('Error', err.message || 'Network error occurred', 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="pb-5">
      {/* HEADER */}
      <div className="d-flex justify-content-end align-items-center mb-2 gap-2">
        <Link href="/admin/products" className="btn btn-sm btn-secondary">
          <i className="fas fa-arrow-left me-1"></i> Back to Products
        </Link>
      </div>

      <form onSubmit={handleSubmit}>
        <div className="row g-4">
          {/* LEFT COLUMN: IMAGES */}
          <div className="col-12 col-lg-5">
            <div className="dashboard-card p-4 h-100 d-flex flex-column justify-content-between">
              <div>
                <h4 className="fw-bold mb-2" style={{ color: 'var(--primary)' }}>
                  Product Images
                </h4>
                <p className="text-muted small mb-3">
                  Drag &amp; drop 2 or more images. The first image will be set as the main product photo,
                  and other photos will be added to the product gallery.
                </p>

                {/* DRAG & DROP ZONE */}
                <div
                  className="rounded-3 d-flex flex-column align-items-center justify-content-center p-3 text-center position-relative"
                  style={{
                    border: isDragOver ? '2px dashed #2563eb' : '2px dashed var(--border)',
                    background: isDragOver ? 'rgba(37, 99, 235, 0.08)' : 'var(--bg2)',
                    minHeight: '230px',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                  }}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setIsDragOver(true);
                  }}
                  onDragLeave={() => setIsDragOver(false)}
                  onDrop={(e) => {
                    e.preventDefault();
                    setIsDragOver(false);
                    if (e.dataTransfer.files?.length) {
                      handleFilesAdded(e.dataTransfer.files);
                    }
                  }}
                  onClick={() => fileInputRef.current?.click()}
                >
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    multiple
                    style={{ display: 'none' }}
                    onChange={(e) => {
                      if (e.target.files?.length) {
                        handleFilesAdded(e.target.files);
                      }
                    }}
                  />

                  {primaryPreviews.length === 0 && !imageUrl ? (
                    <div>
                      <i
                        className="fas fa-cloud-upload-alt mb-2"
                        style={{ fontSize: '3rem', color: 'var(--accent)' }}
                      ></i>
                      <div className="fw-bold" style={{ fontSize: '1.05rem', color: 'var(--text)' }}>
                        Drag &amp; Drop 2 or more images, or click to browse
                      </div>
                      <small className="text-muted d-block mt-2">
                        Supports JPG, PNG, WEBP (Select multiple)
                      </small>
                    </div>
                  ) : (
                    <div
                      className="d-flex flex-wrap gap-2 justify-content-center w-100"
                      onClick={(e) => e.stopPropagation()}
                    >
                      {primaryPreviews.map((url, idx) => (
                        <div
                          key={idx}
                          className="position-relative shadow-sm"
                          style={{
                            width: '95px',
                            height: '95px',
                            borderRadius: '10px',
                            overflow: 'hidden',
                            border: idx === 0 ? '2px solid #2563eb' : '1px solid var(--border)',
                          }}
                        >
                          <img
                            src={url}
                            alt={`Preview ${idx + 1}`}
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                          <span
                            className={`badge position-absolute bottom-0 start-50 translate-middle-x mb-1 ${
                              idx === 0 ? 'bg-primary' : 'bg-secondary'
                            }`}
                            style={{ fontSize: '0.65rem', padding: '2px 5px' }}
                          >
                            {idx === 0 ? 'Primary' : `Photo ${idx + 1}`}
                          </span>
                          <button
                            type="button"
                            className="btn btn-sm btn-danger position-absolute top-0 end-0 m-1"
                            style={{
                              width: '22px',
                              height: '22px',
                              padding: 0,
                              borderRadius: '50%',
                              fontSize: '0.7rem',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              zIndex: 10,
                            }}
                            onClick={() => removePrimaryImage(idx)}
                          >
                            <i className="fas fa-times"></i>
                          </button>
                        </div>
                      ))}

                      {imageUrl && primaryPreviews.length === 0 && (
                        <div
                          className="position-relative shadow-sm"
                          style={{
                            width: '105px',
                            height: '105px',
                            borderRadius: '10px',
                            overflow: 'hidden',
                            border: '2px solid #2563eb',
                          }}
                        >
                          <img
                            src={imageUrl}
                            alt="URL Preview"
                            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          />
                          <span
                            className="badge bg-primary position-absolute bottom-0 start-50 translate-middle-x mb-1"
                            style={{ fontSize: '0.65rem' }}
                          >
                            Primary URL
                          </span>
                        </div>
                      )}
                    </div>
                  )}
                </div>

                {(primaryPreviews.length > 0 || imageUrl) && (
                  <div className="mt-3 text-center">
                    <button
                      type="button"
                      className="btn btn-sm btn-outline-danger shadow-sm"
                      onClick={clearAllImages}
                    >
                      <i className="fas fa-trash me-1"></i> Clear All Images
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-top">
                <label className="form-label text-muted small text-uppercase fw-bold mb-1">
                  Or Provide Image URL
                </label>
                <input
                  type="url"
                  className="form-control"
                  placeholder="https://example.com/image.jpg"
                  value={imageUrl}
                  onChange={(e) => setImageUrl(e.target.value)}
                />
              </div>
            </div>
          </div>

          {/* RIGHT COLUMN: DETAILS */}
          <div className="col-12 col-lg-7">
            <div className="dashboard-card p-4">
              <h4 className="fw-bold mb-4" style={{ color: 'var(--primary)' }}>
                Basic Information
              </h4>

              <div className="row g-3">
                {/* Product Name */}
                <div className="col-12">
                  <label className="form-label fw-semibold">
                    Product Name <span className="text-danger">*</span>
                  </label>
                  <input
                    type="text"
                    className="form-control"
                    placeholder="e.g. Nike Air Max"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    onBlur={(e) => void checkDuplicateName(e.target.value)}
                    required
                  />
                  {duplicateMatches.length > 0 && (
                    <div className="alert alert-warning py-2 px-3 small mt-2 mb-0" role="alert">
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

                {/* Base Price */}
                <div className="col-12 col-md-4">
                  <label className="form-label fw-semibold">
                    Base Price (RWF) <span className="text-danger">*</span>
                  </label>
                  <div className="input-group">
                    <input
                      type="number"
                      step="0.01"
                      className="form-control"
                      placeholder="0.00"
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      required
                    />
                    <span className="input-group-text bg-light small fw-bold text-muted">RWF</span>
                  </div>
                </div>

                {/* Discount Price */}
                <div className="col-12 col-md-4">
                  <label className="form-label fw-semibold">
                    Discount Price (RWF) <span className="text-muted small">(Optional)</span>
                  </label>
                  <div className="input-group">
                    <input
                      type="number"
                      step="0.01"
                      className="form-control"
                      placeholder="0.00"
                      value={discountPrice}
                      onChange={(e) => setDiscountPrice(e.target.value)}
                    />
                    <span className="input-group-text bg-light small fw-bold text-muted">RWF</span>
                  </div>
                </div>

                {/* Discount Expiry */}
                <div className="col-12 col-md-4">
                  <label className="form-label fw-semibold">
                    Discount Expiry <span className="text-muted small">(Optional)</span>
                  </label>
                  <input
                    type="datetime-local"
                    className="form-control"
                    value={discountExpiry}
                    onChange={(e) => setDiscountExpiry(e.target.value)}
                  />
                </div>

                {/* Base Stock */}
                <div className="col-12 col-md-6">
                  <label className="form-label fw-semibold">
                    Base Stock (Units) <span className="text-danger">*</span>
                  </label>
                  <input
                    type="number"
                    min="0"
                    className="form-control"
                    placeholder="0"
                    value={stock}
                    onChange={(e) => setStock(e.target.value)}
                    readOnly={variants.length > 0}
                    title={variants.length > 0 ? 'Automatically calculated from variant sizes' : ''}
                    style={variants.length > 0 ? { background: 'var(--bg2)', cursor: 'not-allowed' } : {}}
                    required
                  />
                  {variants.length > 0 && (
                    <small className="text-muted d-block mt-1">
                      <i className="fas fa-calculator me-1"></i> Summed from all variant sizes
                    </small>
                  )}
                </div>

                {/* Category */}
                <div className="col-12 col-md-6">
                  <label className="form-label fw-semibold">
                    Category <span className="text-danger">*</span>
                  </label>
                  <select
                    className="form-select"
                    value={categoryId}
                    onChange={(e) => setCategoryId(Number(e.target.value))}
                    required
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Description */}
                <div className="col-12">
                  <label className="form-label fw-semibold">Description</label>
                  <textarea
                    className="form-control"
                    placeholder="Detailed product description, features, and specifications..."
                    rows={4}
                    value={description}
                    onChange={(e) => setDescription(e.target.value)}
                  />
                </div>

                {/* Search Tags */}
                <div className="col-12">
                  <label className="form-label fw-semibold">
                    Search Tags <span className="text-muted small">(Type and press Enter or comma)</span>
                  </label>
                  <div
                    className="form-control d-flex flex-wrap align-items-center gap-1 p-2"
                    style={{ minHeight: '44px', background: 'var(--bg2)' }}
                  >
                    {tags.map((t, idx) => (
                      <span
                        key={idx}
                        className="badge bg-primary d-flex align-items-center gap-1 px-2 py-1"
                        style={{ fontSize: '0.8rem', borderRadius: '6px' }}
                      >
                        {t}
                        <button
                          type="button"
                          className="btn-close btn-close-white"
                          style={{ fontSize: '0.55rem' }}
                          onClick={() => removeTag(idx)}
                        ></button>
                      </span>
                    ))}
                    <input
                      type="text"
                      className="border-0 bg-transparent flex-grow-1"
                      style={{ outline: 'none', minWidth: '130px', fontSize: '0.9rem' }}
                      placeholder={tags.length === 0 ? 'e.g. electronics, modern, fast' : 'Add tag...'}
                      value={tagInput}
                      onChange={(e) => setTagInput(e.target.value)}
                      onKeyDown={handleTagKeyDown}
                      onPaste={handleTagPaste}
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* VARIANTS BUILDER */}
        <div className="dashboard-card p-4 mt-4">
          <div className="d-flex justify-content-between align-items-center mb-3 flex-wrap gap-2">
            <div>
              <h4 className="fw-bold mb-1" style={{ color: 'var(--primary)' }}>
                Product Variants (Colors &amp; Sizes)
              </h4>
              <p className="text-muted small mb-0">
                Add different colors or specific characteristics. The product name remains the same, but
                customers can choose these options.
              </p>
            </div>
            <button
              type="button"
              className="btn btn-outline-primary shadow-sm"
              onClick={addVariant}
            >
              <i className="fas fa-plus me-1"></i> Add Variant
            </button>
          </div>

          {variants.length === 0 ? (
            <div className="p-4 text-center text-muted border rounded-3" style={{ background: 'var(--bg2)' }}>
              <i className="fas fa-palette fa-2x mb-2" style={{ opacity: 0.4 }}></i>
              <p className="small mb-0">No variants added yet. Click &quot;Add Variant&quot; if this item comes in multiple colors or sizes.</p>
            </div>
          ) : (
            <div className="d-flex flex-column gap-3">
              {variants.map((variant, vIdx) => (
                <div
                  key={variant.id}
                  className="rounded-3 p-3 position-relative shadow-sm"
                  style={{
                    background: 'var(--bg2)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <button
                    type="button"
                    className="btn btn-sm btn-outline-danger position-absolute top-0 end-0 m-3"
                    onClick={() => removeVariant(variant.id)}
                    title="Remove this variant"
                  >
                    <i className="fas fa-times"></i>
                  </button>

                  <div className="row g-3 align-items-center mb-3">
                    {/* Variant Name */}
                    <div className="col-12 col-md-7">
                      <label
                        className="form-label fw-bold small text-uppercase mb-1"
                        style={{ letterSpacing: '0.5px', color: 'var(--primary)' }}
                      >
                        <i className="fas fa-palette me-1" style={{ color: 'var(--accent)' }}></i>
                        Variant Name / Color <span className="text-danger">*</span>
                      </label>
                      <input
                        type="text"
                        className="form-control fw-medium"
                        placeholder="e.g. Red, Midnight Blue"
                        value={variant.color_name}
                        onChange={(e) => updateVariantField(variant.id, 'color_name', e.target.value)}
                        required
                      />
                    </div>

                    {/* Variant Price */}
                    <div className="col-12 col-md-4">
                      <div className="d-flex justify-content-between align-items-center mb-1">
                        <label
                          className="form-label fw-bold small text-uppercase mb-0"
                          style={{ letterSpacing: '0.5px', color: 'var(--primary)' }}
                        >
                          <i className="fas fa-tag me-1" style={{ color: 'var(--accent)' }}></i>
                          Variant Price
                        </label>
                        <span className="badge bg-secondary-subtle text-muted border px-2 py-0" style={{ fontSize: '0.68rem' }}>
                          Optional
                        </span>
                      </div>
                      <div className="input-group">
                        <input
                          type="number"
                          step="0.01"
                          min="0"
                          className="form-control fw-semibold"
                          placeholder="Same as base"
                          value={variant.price}
                          onChange={(e) => updateVariantField(variant.id, 'price', e.target.value)}
                        />
                        <span className="input-group-text bg-light fw-bold text-muted small">RWF</span>
                      </div>
                    </div>
                  </div>

                  {/* Variant Images Upload */}
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">
                      Variant Images <span className="text-muted">(Optional - Drag &amp; drop multiple images)</span>
                    </label>
                    <div
                      className="rounded p-3 text-center position-relative"
                      style={{
                        border: '2px dashed var(--border)',
                        background: 'var(--card)',
                        cursor: 'pointer',
                        minHeight: '100px',
                      }}
                      onClick={() => {
                        const input = document.getElementById(`variant-file-${variant.id}`) as HTMLInputElement;
                        input?.click();
                      }}
                    >
                      <input
                        id={`variant-file-${variant.id}`}
                        type="file"
                        accept="image/*"
                        multiple
                        style={{ display: 'none' }}
                        onChange={(e) => {
                          if (e.target.files?.length) {
                            handleVariantFilesAdded(variant.id, e.target.files);
                          }
                        }}
                      />

                      {variant.previewUrls.length === 0 ? (
                        <div>
                          <i className="fas fa-images fs-4 text-muted mb-1"></i>
                          <p className="mb-0 text-muted small">
                            Click to browse or drag &amp; drop images for this color
                          </p>
                        </div>
                      ) : (
                        <div
                          className="d-flex flex-wrap gap-2 justify-content-center"
                          onClick={(e) => e.stopPropagation()}
                        >
                          {variant.previewUrls.map((pUrl, pIdx) => (
                            <div
                              key={pIdx}
                              className="position-relative shadow-sm"
                              style={{
                                width: '70px',
                                height: '70px',
                                borderRadius: '8px',
                                overflow: 'hidden',
                                border: '1px solid var(--border)',
                              }}
                            >
                              <img
                                src={pUrl}
                                alt="Variant"
                                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                              />
                              <button
                                type="button"
                                className="btn btn-sm btn-danger position-absolute top-0 end-0 m-1"
                                style={{
                                  width: '20px',
                                  height: '20px',
                                  padding: 0,
                                  borderRadius: '50%',
                                  fontSize: '0.65rem',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  zIndex: 10,
                                }}
                                onClick={() => removeVariantFile(variant.id, pIdx)}
                              >
                                <i className="fas fa-times"></i>
                              </button>
                            </div>
                          ))}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* SIZES & INVENTORY */}
                  <div
                    className="p-3 rounded"
                    style={{ background: 'var(--card)', border: '1px solid var(--border)' }}
                  >
                    <div className="d-flex justify-content-between align-items-center mb-2">
                      <label className="form-label mb-0 fw-bold small text-uppercase">
                        Sizes &amp; Inventory for this Variant
                      </label>
                      <button
                        type="button"
                        className="btn btn-sm btn-outline-primary"
                        onClick={() => addVariantSize(variant.id)}
                      >
                        <i className="fas fa-plus me-1"></i> Add Size
                      </button>
                    </div>

                    <div className="d-flex flex-column gap-2">
                      {variant.sizes.map((sItem, sIdx) => (
                        <div key={sIdx} className="row g-2 align-items-center">
                          <div className="col-5">
                            <input
                              type="text"
                              className="form-control form-control-sm"
                              placeholder="Size (e.g. S, M, 42)"
                              value={sItem.size}
                              onChange={(e) =>
                                updateVariantSize(variant.id, sIdx, 'size', e.target.value)
                              }
                            />
                          </div>
                          <div className="col-5">
                            <input
                              type="number"
                              min="0"
                              className="form-control form-control-sm"
                              placeholder="Stock Qty"
                              value={sItem.stock}
                              onChange={(e) =>
                                updateVariantSize(variant.id, sIdx, 'stock', e.target.value)
                              }
                              required
                            />
                          </div>
                          <div className="col-2 text-end">
                            <button
                              type="button"
                              className="btn btn-sm btn-outline-danger"
                              disabled={variant.sizes.length <= 1}
                              onClick={() => removeVariantSize(variant.id, sIdx)}
                            >
                              <i className="fas fa-trash"></i>
                            </button>
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* LIVE GOOGLE SEO PREVIEW */}
        <div className="dashboard-card p-4 mt-4">
          <div className="d-flex align-items-center justify-content-between mb-2">
            <h5 className="fw-bold mb-0" style={{ color: 'var(--primary)' }}>
              <i className="fab fa-google me-2 text-primary"></i>Search Engine (SEO) Preview
            </h5>
            <span className="badge bg-light text-muted border small">Live Preview</span>
          </div>
          <div className="p-3 rounded-3 border bg-white">
            <div style={{ color: '#202124', fontSize: '0.78rem' }}>
              zorashoprw.com &rsaquo; product &rsaquo; {name ? name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') : 'product-name'}
            </div>
            <div style={{ color: '#1a0dab', fontSize: '1.08rem', fontWeight: 500, marginTop: '2px' }}>
              {name.trim() || 'Product Name'} | Zora Shop Rwanda
            </div>
            <div style={{ color: '#4d5156', fontSize: '0.84rem', marginTop: '2px', lineHeight: 1.45 }}>
              {description.replace(/<[^>]+>/g, '').trim().slice(0, 155) ||
                'Shop quality products at Zora Shop Rwanda with fast delivery across Kigali and Rwanda.'}
              {price ? ` — ${Number(price).toLocaleString()} RWF.` : ''}
            </div>
          </div>
        </div>

        {/* SUBMIT BUTTON */}
        <div className="mt-4 d-flex justify-content-between align-items-end flex-wrap gap-3">
          <div style={{ width: 'min(100%, 260px)' }}>
            <label htmlFor="productStatus" className="form-label small fw-semibold">Visibility</label>
            <select
              id="productStatus"
              className="form-select"
              value={productStatus}
              onChange={event => setProductStatus(event.target.value as 'active' | 'draft')}
            >
              <option value="active">Publish now</option>
              <option value="draft">Save as draft</option>
            </select>
          </div>
          <button
            type="submit"
            disabled={saving}
            className="btn btn-success btn-lg px-5 shadow-sm fw-bold"
            style={{ borderRadius: '8px' }}
          >
            {saving ? (
              <>
                <i className="fas fa-spinner fa-spin me-2"></i>
                Optimizing &amp; Saving Product...
              </>
            ) : (
              <>
                <i className="fas fa-save me-2"></i>
                {productStatus === 'draft' ? 'Save Draft' : 'Publish Product'}
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
