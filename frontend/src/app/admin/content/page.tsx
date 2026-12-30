'use client';

import React, { useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import { ActionMenu } from '@/components/admin/ActionMenu';
import { AdminPagination, usePagination } from '@/components/admin/AdminPagination';

interface PageRow {
  id: number;
  title: string;
  slug: string;
  content: string;
  updated_at: string;
}

export default function AdminContentPage() {
  const [pages, setPages] = useState<PageRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [showAdd, setShowAdd] = useState(false);

  const [newTitle, setNewTitle] = useState('');
  const [newSlug, setNewSlug] = useState('');
  const [newContent, setNewContent] = useState('');
  const [savingNew, setSavingNew] = useState(false);

  const [editPage, setEditPage] = useState<PageRow | null>(null);
  const [editTitle, setEditTitle] = useState('');
  const [editSlug, setEditSlug] = useState('');
  const [editContent, setEditContent] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadPages = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/content');
      const data = await res.json();
      setPages(Array.isArray(data.pages) ? data.pages : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPages();
  }, []);

  const handleAdd = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingNew(true);
    try {
      const res = await fetch('/api/admin/content', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: newTitle, slug: newSlug, content: newContent }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Save failed.');
      setShowAdd(false);
      setNewTitle('');
      setNewSlug('');
      setNewContent('');
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Page saved', timer: 1400, showConfirmButton: false });
      loadPages();
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to save page.', 'error');
    } finally {
      setSavingNew(false);
    }
  };

  const openEdit = (p: PageRow) => {
    setEditPage(p);
    setEditTitle(p.title);
    setEditSlug(p.slug);
    setEditContent(p.content);
  };

  const handleUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editPage) return;
    setSavingEdit(true);
    try {
      const res = await fetch(`/api/admin/content/${editPage.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title: editTitle, slug: editSlug, content: editContent }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Update failed.');
      setEditPage(null);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Page updated', timer: 1400, showConfirmButton: false });
      loadPages();
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to update page.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (p: PageRow) => {
    const confirm = await Swal.fire({
      title: 'Confirm Deletion',
      text: 'Move this page to Trash?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, Delete',
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch(`/api/admin/content/${p.id}`, { method: 'DELETE' });
    if (res.ok) {
      setSelectedIds(prev => prev.filter(id => id !== p.id));
      loadPages();
    }
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    const confirm = await Swal.fire({
      title: 'Confirm Deletion',
      text: 'Move selected pages to Trash?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Delete Selected',
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch('/api/admin/content/bulk-delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: selectedIds }),
    });
    if (res.ok) {
      setSelectedIds([]);
      loadPages();
    }
  };

  const contentPager = usePagination(pages, 12);
  const toggleAll = (checked: boolean) => setSelectedIds(checked ? pages.map(p => p.id) : []);
  const toggleOne = (id: number) => setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

  return (
    <div>
      <div className="d-flex justify-content-end align-items-center mb-2">
        <button type="button" className="btn btn-sm btn-primary" onClick={() => setShowAdd(v => !v)}>
          <i className="fas fa-plus me-1"></i> New Page
        </button>
      </div>

      {showAdd && (
        <div className="admin-card p-4 mb-3">
          <form onSubmit={handleAdd}>
            <div className="row g-3">
              <div className="col-md-6">
                <label className="form-label">Page Title</label>
                <input type="text" className="form-control" value={newTitle} onChange={e => setNewTitle(e.target.value)} required />
              </div>
              <div className="col-md-6">
                <label className="form-label">Slug (URL)</label>
                <input type="text" className="form-control" placeholder="e.g. about-us" value={newSlug} onChange={e => setNewSlug(e.target.value)} required />
              </div>
              <div className="col-12">
                <label className="form-label">Content (HTML allowed)</label>
                <textarea className="form-control" rows={8} value={newContent} onChange={e => setNewContent(e.target.value)} required />
              </div>
              <div className="col-12 text-end">
                <button type="submit" className="btn btn-success px-4" disabled={savingNew}>
                  {savingNew ? 'Saving...' : 'Save Page'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}

      {selectedIds.length > 0 && (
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

      <div className="admin-card admin-table-card p-3 p-md-4">
        <div className="table-responsive">
          <table className="table admin-table align-middle mb-0">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={pages.length > 0 && selectedIds.length === pages.length}
                    onChange={e => toggleAll(e.target.checked)}
                    title="Select All"
                  />
                </th>
                <th style={{ width: '50px' }}>No</th>
                <th>Title</th>
                <th>URL Slug</th>
                <th>Last Updated</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={6} className="text-center text-muted py-4">Loading pages...</td></tr>
              ) : pages.length === 0 ? (
                <tr><td colSpan={6} className="text-center text-muted py-4">No custom pages created yet.</td></tr>
              ) : (
                contentPager.paginatedItems.map((row, idx) => (
                  <tr key={row.id}>
                    <td>
                      <input type="checkbox" className="form-check-input" checked={selectedIds.includes(row.id)} onChange={() => toggleOne(row.id)} />
                    </td>
                    <td className="text-muted fw-bold">{contentPager.startIndex + idx + 1}</td>
                    <td className="fw-bold" style={{ color: 'var(--text)' }}>{row.title}</td>
                    <td><span className="badge bg-light text-dark border">/page/{row.slug}</span></td>
                    <td className="text-muted text-nowrap">
                      {new Date(row.updated_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}
                    </td>
                    <td>
                      <ActionMenu
                        items={[
                          { label: 'Edit Page', icon: 'fas fa-edit', iconClass: 'text-primary', onClick: () => openEdit(row) },
                          {
                            label: 'Copy Slug URL',
                            icon: 'fas fa-link',
                            iconClass: 'text-info',
                            onClick: () => {
                              void navigator.clipboard.writeText(`/page/${row.slug}`);
                              Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Copied /page/${row.slug}`, timer: 1400, showConfirmButton: false });
                            },
                          },
                          { divider: true },
                          { label: 'Delete Page', icon: 'fas fa-trash', iconClass: 'text-danger', danger: true, onClick: () => void handleDelete(row) },
                        ]}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
        <AdminPagination
          page={contentPager.page}
          pageSize={contentPager.pageSize}
          totalItems={contentPager.totalItems}
          onPageChange={contentPager.setPage}
          onPageSizeChange={contentPager.setPageSize}
        />
      </div>

      {editPage && (
        <div className="modal d-block" style={{ background: 'rgba(15,23,42,0.55)', zIndex: 1055 }} onClick={() => setEditPage(null)}>
          <div className="modal-dialog modal-lg modal-dialog-centered" onClick={e => e.stopPropagation()}>
            <div className="modal-content" style={{ background: 'var(--card)', color: 'var(--text)', border: '1px solid var(--border)' }}>
              <form onSubmit={handleUpdate}>
                <div className="modal-header border-0">
                  <h5 className="modal-title fw-bold">Edit Page</h5>
                  <button type="button" className="btn-close" onClick={() => setEditPage(null)} />
                </div>
                <div className="modal-body">
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label">Title</label>
                      <input type="text" className="form-control" value={editTitle} onChange={e => setEditTitle(e.target.value)} required />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label">Slug</label>
                      <input type="text" className="form-control" value={editSlug} onChange={e => setEditSlug(e.target.value)} required />
                    </div>
                    <div className="col-12">
                      <label className="form-label">Content</label>
                      <textarea className="form-control" rows={10} value={editContent} onChange={e => setEditContent(e.target.value)} required />
                    </div>
                  </div>
                </div>
                <div className="modal-footer border-0">
                  <button type="button" className="btn btn-secondary" onClick={() => setEditPage(null)}>Close</button>
                  <button type="submit" className="btn btn-primary" disabled={savingEdit}>{savingEdit ? 'Saving...' : 'Save Changes'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
