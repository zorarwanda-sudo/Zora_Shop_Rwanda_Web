'use client';

import React, { useState, useEffect } from 'react';
import { Category } from '@/types';
import Swal from 'sweetalert2';

const POPULAR_ICONS = [
  'fas fa-tags',
  'fas fa-tshirt',
  'fas fa-laptop',
  'fas fa-shoe-prints',
  'fas fa-clock',
  'fas fa-mobile-alt',
  'fas fa-pump-soap',
  'fas fa-shopping-bag',
  'fas fa-gem',
  'fas fa-couch',
  'fas fa-baby',
  'fas fa-heartbeat',
  'fas fa-box',
];

export default function AdminCategoriesPage() {
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  // New category form state
  const [name, setName] = useState('');
  const [slug, setSlug] = useState('');
  const [icon, setIcon] = useState('fas fa-tags');
  const [description, setDescription] = useState('');
  const [saving, setSaving] = useState(false);

  // Edit category form state
  const [editCategory, setEditCategory] = useState<Category | null>(null);
  const [editName, setEditName] = useState('');
  const [editIcon, setEditIcon] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadCategories = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/categories');
      const data = await res.json();
      if (data.categories) setCategories(data.categories);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCategories();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;

    setSaving(true);
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name,
          slug: slug || name.toLowerCase().replace(/\s+/g, '-'),
          icon,
          description,
        }),
      });
      const data = await res.json();
      if (data.status === 'success') {
        Swal.fire({
          icon: 'success',
          title: 'Category Created',
          timer: 1400,
          showConfirmButton: false,
        });
        setShowModal(false);
        setName('');
        setSlug('');
        setDescription('');
        loadCategories();
      } else {
        Swal.fire('Error', data.message || 'Failed to save', 'error');
      }
    } catch {
      Swal.fire('Error', 'An error occurred', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (cat: Category) => {
    setEditCategory(cat);
    setEditName(cat.name);
    setEditIcon(cat.icon || 'fas fa-box');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editCategory || !editName.trim()) return;

    setSavingEdit(true);
    try {
      const res = await fetch('/api/categories', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editCategory.id,
          name: editName,
          icon: editIcon,
        }),
      });
      const data = await res.json();
      if (data.status === 'success') {
        Swal.fire({
          icon: 'success',
          title: 'Category Updated',
          timer: 1400,
          showConfirmButton: false,
        });
        setEditCategory(null);
        loadCategories();
      } else {
        Swal.fire('Error', data.message || 'Failed to update category', 'error');
      }
    } catch {
      Swal.fire('Error', 'An error occurred', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (cat: Category) => {
    const res = await Swal.fire({
      title: `Delete "${cat.name}"?`,
      text: 'Are you sure you want to remove this category?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Yes, Delete',
    });

    if (res.isConfirmed) {
      try {
        const delRes = await fetch(`/api/categories?id=${cat.id}`, { method: 'DELETE' });
        const d = await delRes.json();
        if (d.status === 'success') {
          Swal.fire({ icon: 'success', title: 'Deleted', timer: 1200, showConfirmButton: false });
          loadCategories();
        }
      } catch {
        Swal.fire('Error', 'Failed to delete category', 'error');
      }
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h2 className="admin-page-title mb-1 fw-bold" style={{ color: 'var(--primary)', fontFamily: 'Playfair Display, serif' }}>
            <i className="fas fa-tags me-2" style={{ color: 'var(--accent)' }}></i>
            Categories Management
          </h2>
          <p className="text-muted small mb-0">
            Structure your shop catalog into browsable departments and collections
          </p>
        </div>
        <button
          onClick={() => setShowModal(true)}
          className="btn btn-primary d-flex align-items-center gap-2 px-3 py-2 fw-semibold shadow-sm"
          style={{ background: 'var(--accent)', borderColor: 'var(--accent)', borderRadius: '8px' }}
        >
          <i className="fas fa-plus"></i>
          <span>Add New Category</span>
        </button>
      </div>

      {/* CATEGORIES GRID */}
      <div className="row g-3">
        {loading ? (
          <div className="col-12 text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
          </div>
        ) : (
          categories.map((cat) => (
            <div key={cat.id} className="col-12 col-sm-6 col-lg-4 col-xl-3">
              <div className="dashboard-card h-100 d-flex flex-column justify-content-between p-3">
                <div>
                  <div className="d-flex align-items-center justify-content-between mb-3">
                    <div
                      style={{
                        width: '46px',
                        height: '46px',
                        borderRadius: '10px',
                        background: 'rgba(1, 42, 94, 0.08)',
                        color: 'var(--primary)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: '1.25rem',
                      }}
                    >
                      <i className={cat.icon || 'fas fa-box'}></i>
                    </div>
                    <div className="btn-group btn-group-sm">
                      <button
                        onClick={() => openEditModal(cat)}
                        className="btn btn-sm btn-outline-primary"
                        title="Edit Category"
                      >
                        <i className="fas fa-edit"></i>
                      </button>
                      <button
                        onClick={() => handleDelete(cat)}
                        className="btn btn-sm btn-outline-danger"
                        title="Delete Category"
                      >
                        <i className="fas fa-trash"></i>
                      </button>
                    </div>
                  </div>
                  <h5 className="fw-bold mb-1" style={{ color: 'var(--primary)' }}>
                    {cat.name}
                  </h5>
                  <div className="text-muted small mb-2">
                    <code>/{cat.slug || cat.name.toLowerCase().replace(/\s+/g, '-')}</code>
                  </div>
                  {cat.description && (
                    <p className="text-muted small mb-0" style={{ fontSize: '0.78rem', lineHeight: 1.4 }}>
                      {cat.description}
                    </p>
                  )}
                </div>
                <div className="pt-3 mt-3 border-top d-flex justify-content-between align-items-center">
                  <span className="badge bg-light text-muted border small">
                    Department #{cat.id}
                  </span>
                  <a
                    href={`/shop?category=${cat.id}`}
                    target="_blank"
                    className="small text-decoration-none text-primary fw-semibold"
                  >
                    View Catalog <i className="fas fa-arrow-right small ms-1"></i>
                  </a>
                </div>
              </div>
            </div>
          ))
        )}
      </div>

      {/* CREATE MODAL */}
      {showModal && (
        <div
          className="modal d-block"
          style={{ background: 'rgba(0,0,0,0.5)', zIndex: 1050 }}
          onClick={() => setShowModal(false)}
        >
          <div
            className="modal-dialog modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header p-3 border-bottom">
                <h5 className="modal-title fw-bold" style={{ color: 'var(--primary)' }}>
                  Add New Category
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowModal(false)}
                ></button>
              </div>
              <form onSubmit={handleCreate}>
                <div className="modal-body p-4">
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Category Title *</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Smart Watches"
                      value={name}
                      onChange={(e) => {
                        setName(e.target.value);
                        if (!slug) {
                          setSlug(e.target.value.toLowerCase().replace(/\s+/g, '-'));
                        }
                      }}
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">URL Slug</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. smart-watches"
                      value={slug}
                      onChange={(e) => setSlug(e.target.value)}
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Choose FontAwesome Icon</label>
                    <div className="d-flex flex-wrap gap-2 mb-2 p-2 border rounded" style={{ background: 'var(--bg2)' }}>
                      {POPULAR_ICONS.map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => setIcon(ic)}
                          className={`btn btn-sm ${icon === ic ? 'btn-primary' : 'btn-light border'}`}
                          style={{ width: '36px', height: '36px' }}
                        >
                          <i className={ic}></i>
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={icon}
                      onChange={(e) => setIcon(e.target.value)}
                      placeholder="Or type custom class e.g. fas fa-gem"
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Short Description</label>
                    <textarea
                      className="form-control"
                      rows={2}
                      placeholder="Optional collection description..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                    />
                  </div>
                </div>
                <div className="modal-footer p-3 border-top">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary"
                    disabled={saving}
                    style={{ background: 'var(--accent)', borderColor: 'var(--accent)' }}
                  >
                    {saving ? 'Creating...' : 'Save Category'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* EDIT MODAL */}
      {editCategory && (
        <div
          className="modal d-block"
          style={{ background: 'rgba(0,0,0,0.5)', zIndex: 1050 }}
          onClick={() => setEditCategory(null)}
        >
          <div
            className="modal-dialog modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header p-3 border-bottom">
                <h5 className="modal-title fw-bold" style={{ color: 'var(--primary)' }}>
                  Edit Category #{editCategory.id}
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setEditCategory(null)}
                ></button>
              </div>
              <form onSubmit={handleSaveEdit}>
                <div className="modal-body p-4">
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Category Name *</label>
                    <input
                      type="text"
                      className="form-control"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Icon Class</label>
                    <div className="d-flex flex-wrap gap-2 mb-2 p-2 border rounded" style={{ background: 'var(--bg2)' }}>
                      {POPULAR_ICONS.map((ic) => (
                        <button
                          key={ic}
                          type="button"
                          onClick={() => setEditIcon(ic)}
                          className={`btn btn-sm ${editIcon === ic ? 'btn-primary' : 'btn-light border'}`}
                          style={{ width: '36px', height: '36px' }}
                        >
                          <i className={ic}></i>
                        </button>
                      ))}
                    </div>
                    <input
                      type="text"
                      className="form-control form-control-sm"
                      value={editIcon}
                      onChange={(e) => setEditIcon(e.target.value)}
                      placeholder="e.g. fas fa-box"
                    />
                  </div>
                </div>
                <div className="modal-footer p-3 border-top">
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setEditCategory(null)}
                  >
                    Close
                  </button>
                  <button
                    type="submit"
                    disabled={savingEdit}
                    className="btn btn-primary"
                    style={{ background: 'var(--accent)', borderColor: 'var(--accent)' }}
                  >
                    {savingEdit ? 'Saving...' : 'Save changes'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
