'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import Swal from 'sweetalert2';
import { Category } from '@/types';
import { useAuth } from '@/context/AuthContext';
import { ActionMenu } from '@/components/admin/ActionMenu';
import { AdminPagination, usePagination } from '@/components/admin/AdminPagination';

function imgSrc(img?: string | null) {
  if (!img) return '';
  if (/^https?:\/\//i.test(img) || img.startsWith('/')) return img;
  return `/uploads/${img}`;
}

export default function AdminCategoriesPage() {
  const { role } = useAuth();
  const isDataEntry = role === 'data_entry';

  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Add modal
  const [showAdd, setShowAdd] = useState(false);
  const [addNameRw, setAddNameRw] = useState('');
  const [addNameEn, setAddNameEn] = useState('');
  const [addParentId, setAddParentId] = useState<string>('');
  const [addImageUrl, setAddImageUrl] = useState('');
  const [addImageFile, setAddImageFile] = useState<File | null>(null);
  const [savingAdd, setSavingAdd] = useState(false);

  // Edit modal
  const [editCat, setEditCat] = useState<Category | null>(null);
  const [editNameRw, setEditNameRw] = useState('');
  const [editNameEn, setEditNameEn] = useState('');
  const [editParentId, setEditParentId] = useState<string>('');
  const [editImageUrl, setEditImageUrl] = useState('');
  const [editImageFile, setEditImageFile] = useState<File | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadCategories = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const res = await fetch('/api/categories', { credentials: 'include', cache: 'no-store' });
      const data = await res.json().catch(() => null);
      if (!res.ok || !data || !Array.isArray(data.categories)) {
        throw new Error(data?.message || 'Unable to load categories.');
      }
      setCategories(data.categories);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load categories.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  // Sort matching PHP: parent_id ASC, name ASC (top-level grouped cleanly with children right underneath)
  const orderedCategories = useMemo(() => {
    const byId = new Map(categories.map(c => [c.id, c]));
    const subCounts = new Map<number, number>();
    for (const c of categories) {
      if (c.parent_id) subCounts.set(c.parent_id, (subCounts.get(c.parent_id) || 0) + 1);
    }
    const sorted = [...categories].sort((a, b) => {
      const pa = a.parent_id || 0;
      const pb = b.parent_id || 0;
      if (pa !== pb) return pa - pb;
      return (a.name || '').localeCompare(b.name || '');
    });
    return sorted.map(c => ({
      ...c,
      parent_name: c.parent_id ? byId.get(c.parent_id)?.name || null : null,
      subcategory_count: subCounts.get(c.id) || 0,
    }));
  }, [categories]);

  const topLevelCategories = useMemo(
    () => categories.filter(c => !c.parent_id).sort((a, b) => a.name.localeCompare(b.name)),
    [categories]
  );

  const uploadIfNeeded = async (file: File | null, fallbackUrl: string, categoryLabel?: string): Promise<string | undefined> => {
    if (file) {
      const fd = new FormData();
      fd.append('action', 'category');
      if (categoryLabel?.trim()) fd.append('label', categoryLabel.trim());
      fd.append('file', file);
      const up = await fetch('/api/upload', { method: 'POST', credentials: 'include', body: fd });
      const data = await up.json();
      if (!up.ok || data.status !== 'success') {
        throw new Error(data.message || 'Category image upload failed.');
      }
      if (data.filename) return data.filename;
      if (Array.isArray(data.filenames) && data.filenames[0]) return data.filenames[0];
    }
    const trimmed = fallbackUrl.trim();
    return trimmed || undefined;
  };

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    const rw = addNameRw.trim();
    const en = addNameEn.trim();
    const finalName = rw || en;
    if (!finalName) {
      Swal.fire('Required', 'Enter a Kinyarwanda or English category name.', 'warning');
      return;
    }
    setSavingAdd(true);
    try {
      const image = await uploadIfNeeded(addImageFile, addImageUrl, finalName);
      const res = await fetch('/api/categories', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: finalName,
          name_rw: rw || finalName,
          name_en: en || finalName,
          parent_id: addParentId ? Number(addParentId) : null,
          image: image ?? null,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to save category.');
      setShowAdd(false);
      setAddNameRw('');
      setAddNameEn('');
      setAddParentId('');
      setAddImageUrl('');
      setAddImageFile(null);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Category saved', timer: 1400, showConfirmButton: false });
      loadCategories();
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to save category.', 'error');
    } finally {
      setSavingAdd(false);
    }
  };

  const openEdit = (cat: Category) => {
    setEditCat(cat);
    setEditNameRw(cat.name_rw || cat.name || '');
    setEditNameEn(cat.name_en || cat.name || '');
    setEditParentId(cat.parent_id ? String(cat.parent_id) : '');
    setEditImageUrl('');
    setEditImageFile(null);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCat) return;
    const rw = editNameRw.trim();
    const en = editNameEn.trim();
    const finalName = rw || en;
    if (!finalName) return;
    setSavingEdit(true);
    try {
      const image = await uploadIfNeeded(editImageFile, editImageUrl, finalName);
      const payload: Record<string, any> = {
        id: editCat.id,
        name: finalName,
        name_rw: rw || finalName,
        name_en: en || finalName,
        parent_id: editParentId ? Number(editParentId) : null,
      };
      if (image) payload.image = image;
      const res = await fetch('/api/categories', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to update category.');
      setEditCat(null);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Category updated', timer: 1400, showConfirmButton: false });
      loadCategories();
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to update category.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    const confirm = await Swal.fire({
      title: 'Confirm Deletion',
      text: 'Delete category? It will also delete its subcategories.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, Delete',
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch(`/api/categories?id=${cat.id}`, { method: 'DELETE', credentials: 'include' });
    const data = await res.json();
    if (res.ok && data.status === 'success') {
      setSelectedIds(prev => prev.filter(id => id !== cat.id));
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Category deleted', timer: 1400, showConfirmButton: false });
      loadCategories();
    } else {
      Swal.fire('Error', data.message || 'Unable to delete category.', 'error');
    }
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    const confirm = await Swal.fire({
      title: 'Confirm Deletion',
      text: `Delete ${selectedIds.length} selected categories? This will also delete their subcategories.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Delete Selected',
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;
    let deleted = 0;
    for (const id of selectedIds) {
      const res = await fetch(`/api/categories?id=${id}`, { method: 'DELETE', credentials: 'include' });
      if (res.ok) deleted++;
    }
    setSelectedIds([]);
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Deleted ${deleted} categories`, timer: 1400, showConfirmButton: false });
    loadCategories();
  };

  const catPager = usePagination(orderedCategories, 12);
  const toggleAll = (checked: boolean) => setSelectedIds(checked ? orderedCategories.map(c => c.id) : []);
  const toggleOne = (id: number) => setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

  return (
    <div>
      {loadError && (
        <div className="alert alert-danger border-0 shadow-sm rounded-3 mb-3 d-flex align-items-center justify-content-between gap-2">
          <span><i className="fas fa-exclamation-circle me-2"></i>{loadError}</span>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={loadCategories}>Retry</button>
        </div>
      )}

      {isDataEntry ? (
        <div
          className="alert alert-info border-0 shadow-sm rounded-3 mb-3 py-2 px-3 d-flex align-items-center justify-content-between flex-wrap gap-2"
          style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)', fontSize: '0.82rem' }}
        >
          <div>
            <i className="fas fa-lock text-primary me-2"></i>
            <strong>Read-Only View:</strong> Categories are read-only for Data Entry accounts. You can add new products in{' '}
            <Link href="/admin/products/add" className="fw-bold text-primary text-decoration-none">Add Product</Link>.
          </div>
        </div>
      ) : (
        <div className="d-flex justify-content-end align-items-center mb-2">
          <button type="button" className="btn btn-sm btn-primary" onClick={() => setShowAdd(true)}>
            <i className="fas fa-plus me-1"></i> Add Category
          </button>
        </div>
      )}

      {!isDataEntry && selectedIds.length > 0 && (
        <div className="bulk-action-bar d-flex align-items-center justify-content-between p-2 px-3 mb-3 rounded-3 shadow-sm">
          <div className="d-flex align-items-center gap-2">
            <i className="fas fa-check-square text-primary"></i>
            <span className="fw-bold">{selectedIds.length} selected</span>
          </div>
          <button type="button" className="btn btn-sm btn-danger rounded-pill px-3" onClick={handleBulkDelete}>
            <i className="fas fa-trash-alt me-1"></i> Delete Selected
          </button>
        </div>
      )}

      {/* EXACT TABLE FROM legacy-php-new/admin/categories.php */}
      <div className="admin-card admin-table-card">
        <div className="table-responsive">
          <table className="table admin-table align-middle mb-0">
            <thead>
              <tr>
                {!isDataEntry && (
                  <th style={{ width: '40px' }}>
                    <input
                      type="checkbox"
                      className="form-check-input"
                      checked={orderedCategories.length > 0 && selectedIds.length === orderedCategories.length}
                      onChange={e => toggleAll(e.target.checked)}
                      title="Select All"
                    />
                  </th>
                )}
                <th style={{ width: '50px' }}>No</th>
                <th>Image</th>
                <th>Name</th>
                <th>Parent Category</th>
                <th>Subcategories</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={isDataEntry ? 6 : 7} className="text-center py-5 text-muted">
                    <div className="spinner-border spinner-border-sm text-primary me-2" role="status" />
                    Loading categories...
                  </td>
                </tr>
              ) : orderedCategories.length === 0 ? (
                <tr>
                  <td colSpan={isDataEntry ? 6 : 7} className="text-center py-5 text-muted">
                    No categories found.
                  </td>
                </tr>
              ) : (
                catPager.paginatedItems.map((c, idx) => {
                  const rowNum = catPager.startIndex + idx + 1;
                  const pic = imgSrc(c.image);
                  return (
                    <tr key={c.id} className={selectedIds.includes(c.id) ? 'table-active' : ''}>
                      {!isDataEntry && (
                        <td>
                          <input
                            type="checkbox"
                            className="form-check-input"
                            checked={selectedIds.includes(c.id)}
                            onChange={() => toggleOne(c.id)}
                          />
                        </td>
                      )}
                      <td className="text-muted fw-bold">{rowNum}</td>
                      <td>
                        {pic ? (
                          <img
                            src={pic}
                            alt={c.name}
                            style={{ width: '40px', height: '40px', objectFit: 'contain', borderRadius: '5px', background: 'var(--bg3)' }}
                            onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                          />
                        ) : (
                          <div
                            className="d-flex align-items-center justify-content-center text-muted"
                            style={{ width: '40px', height: '40px', borderRadius: '5px', background: 'var(--bg3)', fontSize: '0.72rem' }}
                          >
                            None
                          </div>
                        )}
                      </td>
                      <td>
                        {c.parent_id ? <span className="text-muted ms-3 me-1">↳</span> : null}
                        <span className="fw-semibold" style={{ color: 'var(--text)' }}>{c.name}</span>
                        {c.name_en && c.name_en !== c.name && (
                          <div className="text-muted" style={{ fontSize: '0.7rem', marginLeft: c.parent_id ? '1.65rem' : 0 }}>
                            {c.name_en}
                          </div>
                        )}
                      </td>
                      <td>
                        {c.parent_name ? (
                          <span>{c.parent_name}</span>
                        ) : (
                          <span className="badge bg-secondary">Top Level</span>
                        )}
                      </td>
                      <td className="tabular-nums">{c.subcategory_count}</td>
                      <td>
                        {isDataEntry ? (
                          <Link
                            href={`/admin/products?category=${c.id}`}
                            className="btn btn-sm btn-outline-secondary"
                            title="View your products in this category"
                          >
                            <i className="fas fa-eye me-1"></i> View
                          </Link>
                        ) : (
                          <ActionMenu
                            title="Category Options"
                            items={[
                              { label: 'Edit Category', icon: 'fas fa-edit', iconClass: 'text-primary', onClick: () => openEdit(c) },
                              { label: 'View Products', icon: 'fas fa-boxes', iconClass: 'text-info', href: `/admin/products?category=${c.id}` },
                              { label: 'View on Store', icon: 'fas fa-external-link-alt', iconClass: 'text-secondary', href: `/shop?category=${c.id}`, target: '_blank' },
                              { divider: true },
                              { label: 'Delete Category', icon: 'fas fa-trash', iconClass: 'text-danger', danger: true, onClick: () => void handleDelete(c) },
                            ]}
                          />
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <AdminPagination
          page={catPager.page}
          pageSize={catPager.pageSize}
          totalItems={catPager.totalItems}
          onPageChange={catPager.setPage}
          onPageSizeChange={catPager.setPageSize}
        />
      </div>

      {/* Add Category Modal */}
      {showAdd && (
        <div className="modal d-block" style={{ background: 'rgba(15,23,42,0.55)', zIndex: 1055 }} onClick={() => setShowAdd(false)}>
          <div className="modal-dialog modal-dialog-centered" onClick={e => e.stopPropagation()}>
            <div className="modal-content" style={{ background: 'var(--card)', color: 'var(--text)', border: '1px solid var(--border)' }}>
              <div className="modal-header">
                <h5 className="modal-title fw-bold">Add Category</h5>
                <button type="button" className="btn-close" onClick={() => setShowAdd(false)} />
              </div>
              <form onSubmit={handleAdd}>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Kinyarwanda Name</label>
                    <input type="text" className="form-control" placeholder="e.g. Ubwiza" value={addNameRw} onChange={e => setAddNameRw(e.target.value)} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">English Name</label>
                    <input type="text" className="form-control" placeholder="e.g. Beauty" value={addNameEn} onChange={e => setAddNameEn(e.target.value)} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Category Image (File or URL)</label>
                    <input type="file" accept="image/*" className="form-control mb-2" onChange={e => setAddImageFile(e.target.files?.[0] || null)} />
                    <input type="url" className="form-control" placeholder="OR Paste Image URL here" value={addImageUrl} onChange={e => setAddImageUrl(e.target.value)} />
                    {(addImageFile || addImageUrl.trim()) && (
                      <div className="mt-2 d-flex align-items-center gap-2 p-2 rounded border" style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}>
                        <img
                          src={addImageFile ? URL.createObjectURL(addImageFile) : addImageUrl.trim()}
                          alt="Preview"
                          style={{ width: '48px', height: '48px', objectFit: 'cover', borderRadius: '6px' }}
                          onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                        />
                        <span className="small text-muted text-truncate">
                          {addImageFile ? addImageFile.name : addImageUrl.trim()}
                        </span>
                      </div>
                    )}
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Parent Category</label>
                    <select className="form-select" value={addParentId} onChange={e => setAddParentId(e.target.value)}>
                      <option value="">No Parent (Top Level)</option>
                      {topLevelCategories.map(c => (
                        <option key={c.id} value={c.id}>
                          {c.name}{c.name_en && c.name_en !== c.name ? ` (${c.name_en})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <div className="modal-footer">
                  <button type="button" className="btn btn-secondary" onClick={() => setShowAdd(false)}>Cancel</button>
                  <button type="submit" className="btn btn-success" disabled={savingAdd}>{savingAdd ? 'Saving...' : 'Save'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Edit Category Modal */}
      {editCat && (
        <div className="modal d-block" style={{ background: 'rgba(15,23,42,0.55)', zIndex: 1055 }} onClick={() => setEditCat(null)}>
          <div className="modal-dialog modal-dialog-centered" onClick={e => e.stopPropagation()}>
            <div className="modal-content" style={{ background: 'var(--card)', color: 'var(--text)', border: '1px solid var(--border)' }}>
              <form onSubmit={handleSaveEdit}>
                <div className="modal-header border-0">
                  <h5 className="modal-title fw-bold">Edit Category</h5>
                  <button type="button" className="btn-close" onClick={() => setEditCat(null)} />
                </div>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Kinyarwanda Name</label>
                    <input type="text" className="form-control" value={editNameRw} onChange={e => setEditNameRw(e.target.value)} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">English Name</label>
                    <input type="text" className="form-control" value={editNameEn} onChange={e => setEditNameEn(e.target.value)} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Parent Category</label>
                    <select className="form-select" value={editParentId} onChange={e => setEditParentId(e.target.value)}>
                      <option value="">No Parent (Top Level)</option>
                      {topLevelCategories.map(c => (
                        <option key={c.id} value={c.id} disabled={c.id === editCat.id}>
                          {c.name}{c.name_en && c.name_en !== c.name ? ` (${c.name_en})` : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold">Category Image (File or URL - leave empty to keep current)</label>
                    <input type="file" accept="image/*" className="form-control mb-2" onChange={e => setEditImageFile(e.target.files?.[0] || null)} />
                    <input type="url" className="form-control" placeholder="OR Paste Image URL here" value={editImageUrl} onChange={e => setEditImageUrl(e.target.value)} />
                    {(editImageFile || editImageUrl.trim() || editCat.image) && (
                      <div className="mt-2 d-flex align-items-center gap-2 p-2 rounded border" style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}>
                        <img
                          src={editImageFile ? URL.createObjectURL(editImageFile) : editImageUrl.trim() || imgSrc(editCat.image)}
                          alt="Preview"
                          style={{ width: '48px', height: '48px', objectFit: 'cover', borderRadius: '6px' }}
                          onError={e => { (e.currentTarget as HTMLImageElement).style.display = 'none'; }}
                        />
                        <span className="small text-muted text-truncate">
                          {editImageFile ? editImageFile.name : editImageUrl.trim() || 'Current image'}
                        </span>
                      </div>
                    )}
                  </div>
                </div>
                <div className="modal-footer border-0">
                  <button type="button" className="btn btn-secondary" onClick={() => setEditCat(null)}>Close</button>
                  <button type="submit" className="btn btn-primary" disabled={savingEdit}>{savingEdit ? 'Saving...' : 'Save changes'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
