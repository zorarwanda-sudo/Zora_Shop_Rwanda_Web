'use client';

import React, { useRef, useState } from 'react';
import Swal from 'sweetalert2';

export interface VariationSizeRow {
  id?: number; // existing product_images.id in edit mode
  size: string;
  stock: string;
  price: string; // optional override price
}

export interface VariationExtraImage {
  id?: number;
  image_path: string;
}

export interface VariationColorGroup {
  key: string;
  color: string;
  existingMainImage?: string;
  existingExtras: VariationExtraImage[];
  newFiles: File[];
  newPreviews: string[];
  rows: VariationSizeRow[];
}

interface ProductVariationsBuilderProps {
  groups: VariationColorGroup[];
  onChange: React.Dispatch<React.SetStateAction<VariationColorGroup[]>>;
  onMarkDeletedIds?: (ids: number[]) => void;
  imgSrc?: (path?: string | null) => string;
}

const defaultImgSrc = (path?: string | null) => {
  if (!path) return '/uploads/default_product.jpg';
  if (path.startsWith('http') || path.startsWith('/') || path.startsWith('data:')) return path;
  return `/uploads/${path}`;
};

export function ProductVariationsBuilder({
  groups,
  onChange,
  onMarkDeletedIds,
  imgSrc = defaultImgSrc,
}: ProductVariationsBuilderProps) {
  const [dragKey, setDragKey] = useState<string | null>(null);
  const fileInputsRef = useRef<Record<string, HTMLInputElement | null>>({});

  // Duplicate detection matching PHP's performDuplicateCheck()
  const duplicateInfo = (() => {
    const colorCounts = new Map<string, number>();
    groups.forEach(g => {
      const c = g.color.trim().toLowerCase();
      if (c) colorCounts.set(c, (colorCounts.get(c) || 0) + 1);
    });
    const dupColors = new Set<string>();
    colorCounts.forEach((cnt, c) => {
      if (cnt > 1) dupColors.add(c);
    });

    const dupRowKeys = new Set<string>();
    let message = '';
    for (const g of groups) {
      const c = g.color.trim().toLowerCase();
      if (dupColors.has(c) && !message) {
        message = `Duplicate color '${g.color.trim()}' is added in two cards. Use '+ Add size' inside the same color card instead.`;
      }
      const seenSizes = new Map<string, number>();
      g.rows.forEach((r, idx) => {
        const s = r.size.trim().toLowerCase();
        if (seenSizes.has(s)) {
          dupRowKeys.add(`${g.key}:${idx}`);
          dupRowKeys.add(`${g.key}:${seenSizes.get(s)}`);
          if (!message) {
            message = s
              ? `Duplicate size '${r.size.trim()}' under color '${g.color.trim() || 'Selected Color'}'. Each size in a color must be unique.`
              : `Multiple blank size rows exist under color '${g.color.trim() || 'Selected Color'}'. Specify distinct sizes or remove the extra row.`;
          }
        } else {
          seenSizes.set(s, idx);
        }
      });
    }
    return { dupColors, dupRowKeys, message };
  })();

  const addColorCard = () => {
    const key = `c_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    onChange(prev => [
      ...prev,
      {
        key,
        color: '',
        existingMainImage: '',
        existingExtras: [],
        newFiles: [],
        newPreviews: [],
        rows: [{ size: '', stock: '0', price: '' }],
      },
    ]);
  };

  const removeColorCard = async (group: VariationColorGroup) => {
    const existingIds = [
      ...group.rows.map(r => r.id || 0).filter(id => id > 0),
      ...group.existingExtras.map(e => e.id || 0).filter(id => id > 0),
    ];
    if (existingIds.length > 0) {
      const confirm = await Swal.fire({
        title: 'Remove this color variation?',
        text: 'Its sizes and images will be removed when you save the product.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc2626',
        confirmButtonText: 'Remove',
      });
      if (!confirm.isConfirmed) return;
      onMarkDeletedIds?.(existingIds);
    }
    onChange(prev => prev.filter(g => g.key !== group.key));
  };

  const updateColor = (key: string, color: string) => {
    onChange(prev => prev.map(g => (g.key === key ? { ...g, color } : g)));
  };

  const addSizeRow = (key: string) => {
    onChange(prev =>
      prev.map(g =>
        g.key === key
          ? { ...g, rows: [...g.rows, { size: '', stock: '0', price: '' }] }
          : g
      )
    );
  };

  const updateSizeRow = (key: string, idx: number, field: 'size' | 'stock' | 'price', value: string) => {
    onChange(prev =>
      prev.map(g => {
        if (g.key !== key) return g;
        const rows = [...g.rows];
        rows[idx] = { ...rows[idx], [field]: value };
        return { ...g, rows };
      })
    );
  };

  const removeSizeRow = async (group: VariationColorGroup, idx: number) => {
    if (group.rows.length <= 1) {
      onChange(prev =>
        prev.map(g =>
          g.key === group.key
            ? { ...g, rows: [{ ...g.rows[0], size: '', price: '' }] }
            : g
        )
      );
      return;
    }
    const target = group.rows[idx];
    if (target.id && target.id > 0) {
      const confirm = await Swal.fire({
        title: 'Remove this size option?',
        text: 'Changes apply when you save the product.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc2626',
        confirmButtonText: 'Remove',
      });
      if (!confirm.isConfirmed) return;
      onMarkDeletedIds?.([target.id]);
    }
    onChange(prev =>
      prev.map(g =>
        g.key === group.key
          ? { ...g, rows: g.rows.filter((_, i) => i !== idx) }
          : g
      )
    );
  };

  const appendFiles = (key: string, fileList: FileList | File[]) => {
    const valid = Array.from(fileList).filter(f => f.type.startsWith('image/'));
    if (!valid.length) return;
    onChange(prev =>
      prev.map(g => (g.key === key ? { ...g, newFiles: [...g.newFiles, ...valid] } : g))
    );
    valid.forEach(file => {
      const reader = new FileReader();
      reader.onload = ev => {
        if (typeof ev.target?.result === 'string') {
          onChange(curr =>
            curr.map(g =>
              g.key === key
                ? { ...g, newPreviews: [...g.newPreviews, ev.target!.result as string] }
                : g
            )
          );
        }
      };
      reader.readAsDataURL(file);
    });
  };

  const removeNewFile = (key: string, fileIdx: number) => {
    onChange(prev =>
      prev.map(g =>
        g.key === key
          ? {
              ...g,
              newFiles: g.newFiles.filter((_, i) => i !== fileIdx),
              newPreviews: g.newPreviews.filter((_, i) => i !== fileIdx),
            }
          : g
      )
    );
  };

  const removeExistingExtra = (key: string, extra: VariationExtraImage) => {
    if (extra.id && extra.id > 0) {
      onMarkDeletedIds?.([extra.id]);
    }
    onChange(prev =>
      prev.map(g =>
        g.key === key
          ? {
              ...g,
              existingExtras: g.existingExtras.filter(
                e => (extra.id ? e.id !== extra.id : e.image_path !== extra.image_path)
              ),
            }
          : g
      )
    );
  };

  return (
    <div className="php-form-card">
      <div className="d-flex justify-content-between align-items-start mb-3 flex-wrap gap-2">
        <div>
          <div className="php-form-card-title mb-1">
            <i className="fas fa-layer-group"></i> Product Variations
          </div>
          <p className="text-muted mb-0" style={{ fontSize: '0.78rem', lineHeight: 1.4 }}>
            Set a color, size, stock, price, and image for every option. Color is required. Recommended option photo size: 600 &times; 600 px square.
          </p>
        </div>
      </div>

      {duplicateInfo.message && (
        <div className="alert alert-danger d-flex align-items-center gap-2 mb-3 py-2 px-3 rounded-3 small">
          <i className="fas fa-exclamation-triangle flex-shrink-0"></i>
          <div>
            <strong>Duplicate Detected: </strong>
            {duplicateInfo.message}
          </div>
        </div>
      )}

      {groups.length === 0 ? (
        <div className="php-variations-empty">
          <i className="fas fa-box-open"></i>
          <div className="small">No variations added. This product will be sold as a single standard item.</div>
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {groups.map((g, gIdx) => {
            const isDupColor = duplicateInfo.dupColors.has(g.color.trim().toLowerCase()) && !!g.color.trim();
            const totalThumbs = (g.existingMainImage ? 1 : 0) + g.existingExtras.length + g.newPreviews.length;

            return (
              <div key={g.key} className="color-variant-card">
                <div className="color-variant-card-header">
                  <span className="color-variant-badge">VARIATION {gIdx + 1}</span>
                  <button
                    type="button"
                    className="color-variant-trash-btn"
                    title="Remove this color variation"
                    onClick={() => void removeColorCard(g)}
                  >
                    <i className="fas fa-trash-alt"></i>
                  </button>
                </div>

                <div>
                  <label className="form-label mb-1">
                    Color <span className="text-danger">*</span>
                  </label>
                  <input
                    type="text"
                    className={`form-control${isDupColor ? ' border-danger is-invalid' : ''}`}
                    value={g.color}
                    onChange={e => updateColor(g.key, e.target.value)}
                    placeholder="e.g. Black"
                    required
                  />
                </div>

                <hr className="color-variant-divider" />

                <div className="color-sizes-list">
                  {g.rows.map((r, rIdx) => {
                    const isDupSize = duplicateInfo.dupRowKeys.has(`${g.key}:${rIdx}`);
                    return (
                      <div key={r.id ? `row-${r.id}` : `new-${g.key}-${rIdx}`} className="color-size-row">
                        <div>
                          <label className="form-label mb-1">Size</label>
                          <input
                            type="text"
                            className={`form-control${isDupSize ? ' border-danger is-invalid' : ''}`}
                            value={r.size}
                            onChange={e => updateSizeRow(g.key, rIdx, 'size', e.target.value)}
                            placeholder="e.g. Small, 38"
                          />
                        </div>
                        <div>
                          <label className="form-label mb-1">
                            Quantity <span className="text-danger">*</span>
                          </label>
                          <input
                            type="number"
                            min="0"
                            className="form-control"
                            value={r.stock}
                            onChange={e => updateSizeRow(g.key, rIdx, 'stock', e.target.value)}
                            placeholder="0"
                            required
                          />
                        </div>
                        <div>
                          <label className="form-label mb-1">Price (RWF) Optional</label>
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            className="form-control"
                            value={r.price}
                            onChange={e => updateSizeRow(g.key, rIdx, 'price', e.target.value)}
                            placeholder="Uses product price if blank"
                          />
                        </div>
                        <div className="color-size-remove-cell">
                          <button
                            type="button"
                            className="color-size-remove-btn"
                            title="Remove this size row"
                            onClick={() => void removeSizeRow(g, rIdx)}
                          >
                            &times;
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>

                <div className="admin-add-size-row">
                  <button
                    type="button"
                    className="admin-add-size-btn"
                    onClick={() => addSizeRow(g.key)}
                  >
                    <span className="admin-add-size-icon">+</span>
                    <span>Add size</span>
                  </button>
                </div>

                <div
                  className={`color-images-dropzone${dragKey === g.key ? ' dragover' : ''}`}
                  title="Click or drop images shared by all sizes in this color"
                  onClick={() => fileInputsRef.current[g.key]?.click()}
                  onDragOver={e => {
                    e.preventDefault();
                    setDragKey(g.key);
                  }}
                  onDragLeave={() => setDragKey(null)}
                  onDrop={e => {
                    e.preventDefault();
                    setDragKey(null);
                    if (e.dataTransfer.files?.length) appendFiles(g.key, e.dataTransfer.files);
                  }}
                >
                  <div className="color-images-left">
                    {totalThumbs === 0 ? (
                      <div className="color-images-placeholder">
                        <i className="far fa-image"></i>
                      </div>
                    ) : (
                      <div className="color-images-thumbs" onClick={e => e.stopPropagation()}>
                        {g.existingMainImage && (
                          <div className="color-thumb-item" title="Current main photo for this color">
                            <img src={imgSrc(g.existingMainImage)} alt={g.color} />
                            <span className="color-thumb-main-badge">Main</span>
                          </div>
                        )}
                        {g.existingExtras.map((ex, eIdx) => (
                          <div key={ex.id || `ex-${eIdx}`} className="color-thumb-item">
                            <img src={imgSrc(ex.image_path)} alt="Extra" />
                            <button
                              type="button"
                              className="thumb-remove-btn"
                              title="Delete this photo"
                              onClick={() => removeExistingExtra(g.key, ex)}
                            >
                              <i className="fas fa-times"></i>
                            </button>
                          </div>
                        ))}
                        {g.newPreviews.map((src, fIdx) => (
                          <div key={`new-${fIdx}`} className="color-thumb-item">
                            <img src={src} alt="New upload" />
                            <button
                              type="button"
                              className="thumb-remove-btn"
                              title="Remove selected image"
                              onClick={() => removeNewFile(g.key, fIdx)}
                            >
                              <i className="fas fa-times"></i>
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="color-images-title">
                        {g.newFiles.length > 0
                          ? `${g.newFiles.length} new image${g.newFiles.length === 1 ? '' : 's'} selected (click to add more)`
                          : 'Add color images'}
                      </div>
                      <div className="color-images-subtitle">
                        One image set shared by all sizes in this color
                      </div>
                    </div>
                  </div>
                  <span className="color-images-upload-icon">
                    <i className="fas fa-upload"></i>
                  </span>
                  <input
                    ref={el => {
                      fileInputsRef.current[g.key] = el;
                    }}
                    type="file"
                    accept="image/*"
                    multiple
                    style={{ display: 'none' }}
                    onChange={e => {
                      if (e.target.files?.length) appendFiles(g.key, e.target.files);
                      e.target.value = '';
                    }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}

      <hr className="color-variant-divider" />
      <div className="d-flex justify-content-end">
        <button type="button" className="btn-add-color" onClick={addColorCard}>
          <i className="fas fa-plus me-1"></i> Add color
        </button>
      </div>
    </div>
  );
}
