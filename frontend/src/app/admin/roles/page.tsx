'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import Swal from 'sweetalert2';
import { useAuth } from '@/context/AuthContext';
import ActionMenu from '@/components/admin/ActionMenu';
import { AdminPagination, usePagination } from '@/components/admin/AdminPagination';

interface StaffUser {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  phone?: string | null;
  created_at: string;
  added_products_count?: number;
  added_active_count?: number;
  added_draft_count?: number;
}

const FONT_OPTIONS = [
  { value: "'DM Sans', sans-serif", label: 'DM Sans (Default)' },
  { value: "'Roboto', sans-serif", label: 'Roboto' },
  { value: "'Open Sans', sans-serif", label: 'Open Sans' },
  { value: "'Montserrat', sans-serif", label: 'Montserrat' },
  { value: "'Playfair Display', serif", label: 'Playfair Display' },
  { value: "'Inter', sans-serif", label: 'Inter' },
];

const STAFF_ROLES = new Set(['admin', 'store_manager', 'data_entry']);

export default function AdminRolesPage() {
  const { user: currentUser } = useAuth();
  const [users, setUsers] = useState<StaffUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  // Add Staff Modal
  const [showAdd, setShowAdd] = useState(false);
  const [savingAdd, setSavingAdd] = useState(false);
  const [addForm, setAddForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    password: '',
    role: 'store_manager',
  });

  // Edit Staff Modal
  const [editStaff, setEditStaff] = useState<StaffUser | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [editForm, setEditForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    role: 'store_manager',
    password: '',
  });

  // Site Appearance
  const [heroBg, setHeroBg] = useState('hero_background_image.webp');
  const [heroBgPreview, setHeroBgPreview] = useState('/uploads/hero_background_image.webp');
  const [heroBgFile, setHeroBgFile] = useState<File | null>(null);
  const [logoName, setLogoName] = useState('logo.png');
  const [logoPreview, setLogoPreview] = useState('/uploads/logo.png');
  const [logoFile, setLogoFile] = useState<File | null>(null);
  const [fontFamily, setFontFamily] = useState("'DM Sans', sans-serif");
  const [savingAppearance, setSavingAppearance] = useState(false);

  const loadData = async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [rolesRes, settingsRes] = await Promise.all([
        fetch('/api/admin/roles', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/admin/settings', { credentials: 'include', cache: 'no-store' }),
      ]);
      const rolesData = await rolesRes.json().catch(() => null);
      if (!rolesRes.ok || !rolesData || !Array.isArray(rolesData.users)) {
        throw new Error(rolesData?.message || `Failed to load staff accounts (${rolesRes.status}).`);
      }
      // Match PHP roles.php: show admin, store_manager, data_entry sorted oldest first
      const staffOnly = rolesData.users.filter((u: StaffUser) =>
        STAFF_ROLES.has(String(u.role || '').trim().toLowerCase())
      );
      setUsers(staffOnly);

      const settingsData = await settingsRes.json().catch(() => null);
      if (settingsData?.status === 'success' && settingsData.settings) {
        const s = settingsData.settings;
        if (s.site_background_image) {
          const clean = String(s.site_background_image).replace(/^\/?uploads\//i, '').replace(/^\/+/, '');
          setHeroBg(clean);
          setHeroBgPreview(`/uploads/${clean}`);
        }
        if (s.site_font_family) {
          setFontFamily(String(s.site_font_family));
        }
      }
    } catch (e) {
      console.error(e);
      setLoadError(e instanceof Error ? e.message : 'Unable to load staff accounts from database.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const rolesPager = usePagination(users, 12);
  const selectableIds = users.filter(u => u.id !== currentUser?.id).map(u => u.id);
  const allChecked = selectableIds.length > 0 && selectableIds.every(id => selectedIds.includes(id));

  const toggleAll = (checked: boolean) => {
    setSelectedIds(checked ? selectableIds : []);
  };

  const toggleOne = (id: number) => {
    if (id === currentUser?.id) return;
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAdd(true);
    try {
      const res = await fetch('/api/admin/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(addForm),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Unable to add staff member.');
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Staff added successfully', timer: 1600, showConfirmButton: false });
      setShowAdd(false);
      setAddForm({ first_name: '', last_name: '', email: '', phone: '', password: '', role: 'store_manager' });
      loadData();
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to add staff.', 'error');
    } finally {
      setSavingAdd(false);
    }
  };

  const openEditModal = (staff: StaffUser) => {
    setEditStaff(staff);
    setEditForm({
      first_name: staff.first_name || '',
      last_name: staff.last_name || '',
      email: staff.email || '',
      phone: staff.phone || '',
      role: staff.role || 'store_manager',
      password: '',
    });
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editStaff) return;
    setSavingEdit(true);
    try {
      const payload: Record<string, any> = {
        first_name: editForm.first_name.trim(),
        last_name: editForm.last_name.trim(),
        phone: editForm.phone.trim(),
        role: editForm.role,
      };
      if (editForm.password.trim()) payload.password = editForm.password;
      const res = await fetch(`/api/admin/roles/${editStaff.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Update failed.');
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Staff updated successfully', timer: 1500, showConfirmButton: false });
      setEditStaff(null);
      loadData();
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Failed to update staff.', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleRevoke = async (staff: StaffUser) => {
    const confirm = await Swal.fire({
      title: 'Revoke staff access and delete this user?',
      text: `${staff.first_name} ${staff.last_name} (${staff.email})`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Revoke & Delete',
    });
    if (!confirm.isConfirmed) return;
    try {
      const res = await fetch(`/api/admin/roles/${staff.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Delete failed.');
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Staff access revoked', timer: 1400, showConfirmButton: false });
      setSelectedIds(prev => prev.filter(x => x !== staff.id));
      loadData();
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to revoke staff.', 'error');
    }
  };

  const handleBulkRemove = async () => {
    if (!selectedIds.length) return;
    const confirm = await Swal.fire({
      title: 'Remove selected staff members?',
      text: `${selectedIds.length} staff account(s) will be removed.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Remove Selected',
    });
    if (!confirm.isConfirmed) return;
    try {
      const res = await fetch('/api/admin/roles/bulk-delete', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedIds }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Bulk remove failed.');
      setSelectedIds([]);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Removed ${data.deleted || 0} staff member(s)`, timer: 1500, showConfirmButton: false });
      loadData();
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to remove selected staff.', 'error');
    }
  };

  const previewFile = (file: File, setPreview: (v: string) => void, setLabel: (v: string) => void) => {
    const reader = new FileReader();
    reader.onload = e => {
      if (typeof e.target?.result === 'string') setPreview(e.target.result);
    };
    reader.readAsDataURL(file);
    setLabel(`${file.name} (Ready to save)`);
  };

  const handleSaveAppearance = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAppearance(true);
    try {
      let nextBg = heroBg;
      if (heroBgFile) {
        const fd = new FormData();
        fd.append('action', 'appearance');
        fd.append('label', 'hero-background');
        fd.append('file', heroBgFile);
        const upRes = await fetch('/api/upload', { method: 'POST', body: fd });
        const upData = await upRes.json();
        if (!upRes.ok || upData.status !== 'success') {
          throw new Error(upData.message || 'Failed to upload background image.');
        }
        if (upData.filename || upData.filenames?.[0]) {
          nextBg = upData.filename || upData.filenames[0];
        }
      }
      if (logoFile) {
        const fd = new FormData();
        fd.append('action', 'logo');
        fd.append('label', 'logo');
        fd.append('file', logoFile);
        const logoRes = await fetch('/api/upload', { method: 'POST', body: fd });
        if (!logoRes.ok) {
          const logoData = await logoRes.json().catch(() => ({}));
          throw new Error(logoData.message || 'Failed to upload logo.');
        }
      }
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          site_font_family: fontFamily,
          site_background_image: nextBg,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to save appearance.');
      setHeroBg(nextBg);
      setHeroBgFile(null);
      setLogoFile(null);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Appearance saved', timer: 1600, showConfirmButton: false });
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to save appearance.', 'error');
    } finally {
      setSavingAppearance(false);
    }
  };

  const getRoleBadge = (role: string) => {
    if (role === 'store_manager') return { cls: 'bg-info text-dark', title: 'Store Manager' };
    if (role === 'data_entry') return { cls: 'bg-warning text-dark', title: 'Data Entry' };
    return { cls: 'bg-primary', title: 'Administrator' };
  };

  return (
    <div>
      {/* Top Action Button (1:1 from legacy-php-new/admin/roles.php) */}
      <div className="d-flex justify-content-end align-items-center mb-2">
        <button type="button" className="btn btn-sm btn-primary" onClick={() => setShowAdd(true)}>
          <i className="fas fa-user-plus me-1"></i> Add Staff
        </button>
      </div>

      {loadError && (
        <div className="alert alert-danger border-0 shadow-sm rounded-3 d-flex align-items-center justify-content-between gap-2 mb-3">
          <span>
            <i className="fas fa-exclamation-circle me-2"></i>
            {loadError}
          </span>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={loadData}>
            Retry
          </button>
        </div>
      )}

      {/* Bulk Action Bar */}
      {selectedIds.length > 0 && (
        <div className="bulk-action-bar d-flex align-items-center justify-content-between p-2 px-3 mb-3 rounded-3 shadow-sm">
          <div className="d-flex align-items-center gap-2">
            <i className="fas fa-check-square text-primary"></i>
            <span className="fw-bold count-selected">{selectedIds.length} selected</span>
          </div>
          <div>
            <button type="button" className="btn btn-sm btn-danger rounded-pill px-3" onClick={handleBulkRemove}>
              <i className="fas fa-trash-alt me-1"></i> Remove Selected
            </button>
          </div>
        </div>
      )}

      {/* Staff Table Card */}
      <div className="admin-card admin-table-card p-3 p-md-4">
        <div className="table-responsive">
          <table className="table admin-table align-middle mb-0">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={allChecked}
                    onChange={e => toggleAll(e.target.checked)}
                    title="Select All"
                  />
                </th>
                <th style={{ width: '50px' }}>No</th>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Products Added</th>
                <th>Joined</th>
                <th style={{ width: '70px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-4 text-muted">
                    <div className="spinner-border spinner-border-sm text-primary me-2"></div> Loading staff...
                  </td>
                </tr>
              ) : users.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-4 text-muted">No staff accounts found.</td>
                </tr>
              ) : (
                rolesPager.paginatedItems.map((row, idx) => {
                  const rowNum = rolesPager.startIndex + idx + 1;
                  const badge = getRoleBadge(row.role);
                  const isSelf = row.id === currentUser?.id;
                  const addedTotal = Number(row.added_products_count || 0);
                  const addedActive = Number(row.added_active_count || 0);
                  const addedDraft = Number(row.added_draft_count || 0);

                  return (
                    <tr key={row.id}>
                      <td>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={selectedIds.includes(row.id)}
                          disabled={isSelf}
                          title={isSelf ? 'Your account cannot be deleted' : 'Select staff'}
                          onChange={() => toggleOne(row.id)}
                        />
                      </td>
                      <td className="text-muted fw-bold">{rowNum}</td>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <div
                            className="rounded-circle bg-primary d-flex align-items-center justify-content-center text-white fw-bold flex-shrink-0"
                            style={{ width: '35px', height: '35px', fontSize: '0.85rem' }}
                          >
                            {(row.first_name?.[0] || 'U').toUpperCase()}
                          </div>
                          <div className="fw-bold">{row.first_name} {row.last_name}</div>
                        </div>
                      </td>
                      <td className="text-muted">{row.email}</td>
                      <td>
                        <span className={`badge ${badge.cls} px-2 py-1`}>{badge.title}</span>
                      </td>
                      <td>
                        <Link
                          href={`/admin/products?added_by=${row.id}`}
                          className="text-decoration-none d-inline-flex flex-column"
                          title={`View products added by ${row.first_name} ${row.last_name}`}
                        >
                          <span
                            className={`badge ${addedTotal > 0 ? 'bg-success-subtle text-success border border-success-subtle' : 'bg-secondary-subtle text-secondary border'} px-2 py-1`}
                            style={{ width: 'fit-content' }}
                          >
                            <i className="fas fa-box-open me-1"></i> {addedTotal.toLocaleString()} {addedTotal === 1 ? 'Product' : 'Products'}
                          </span>
                          {addedTotal > 0 && (
                            <small className="text-muted mt-1" style={{ fontSize: '0.68rem' }}>
                              {addedActive} Active &bull; {addedDraft} Draft
                            </small>
                          )}
                        </Link>
                      </td>
                      <td className="text-muted text-nowrap">
                        {new Date(row.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}
                      </td>
                      <td>
                        <ActionMenu
                          items={[
                            {
                              label: 'Edit Staff / Role',
                              icon: 'fas fa-edit',
                              iconClass: 'text-primary',
                              onClick: () => openEditModal(row),
                            },
                            ...(row.email
                              ? [{ label: 'Email Staff', icon: 'fas fa-envelope', iconClass: 'text-info', href: `mailto:${row.email}`, external: true }]
                              : []),
                            isSelf
                              ? {
                                  label: 'Current Account (You)',
                                  icon: 'fas fa-user-check',
                                  iconClass: 'text-success',
                                  dividerBefore: true,
                                  disabled: true,
                                }
                              : {
                                  label: 'Revoke Access / Delete',
                                  icon: 'fas fa-user-slash',
                                  iconClass: 'text-danger',
                                  className: 'text-danger',
                                  dividerBefore: true,
                                  onClick: () => handleRevoke(row),
                                },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <AdminPagination
          page={rolesPager.page}
          pageSize={rolesPager.pageSize}
          totalItems={rolesPager.totalItems}
          onPageChange={rolesPager.setPage}
          onPageSizeChange={rolesPager.setPageSize}
        />
      </div>

      {/* Site Appearance Card (1:1 from legacy-php-new/admin/roles.php) */}
      <div className="admin-card p-3 p-md-4 mt-4">
        <div className="d-flex justify-content-between align-items-center mb-3">
          <h5 className="m-0 fw-bold">
            <i className="fas fa-paint-roller me-2 text-primary"></i> Site Appearance
          </h5>
        </div>
        <form onSubmit={handleSaveAppearance}>
          <div className="row g-4">
            {/* Hero Background Image */}
            <div className="col-md-5">
              <label className="form-label fw-bold">
                <i className="fas fa-image me-1 text-primary"></i> Hero Background Image
              </label>
              <div className="card p-2 border mb-2" style={{ background: 'var(--bg3)', borderRadius: '10px', borderColor: 'var(--border)' }}>
                <div className="d-flex align-items-center gap-3">
                  <img
                    src={heroBgPreview}
                    alt="Hero Background Image"
                    style={{ width: '100px', height: '60px', objectFit: 'cover', borderRadius: '6px', border: '1px solid var(--border)' }}
                    onError={(e: any) => { e.currentTarget.src = '/uploads/hero_background_image.webp'; }}
                  />
                  <div className="min-w-0">
                    <div className="fw-bold" style={{ fontSize: '0.9rem' }}>Hero Background Image</div>
                    <small className="text-muted d-block text-truncate" style={{ maxWidth: '180px' }}>{heroBg}</small>
                  </div>
                </div>
              </div>
              <input
                type="file"
                className="form-control"
                accept="image/*"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setHeroBgFile(file);
                    previewFile(file, setHeroBgPreview, setHeroBg);
                  }
                }}
              />
              <small className="text-muted mt-1 d-block">Recommended: 1920x600px wide image</small>
            </div>

            {/* Website Logo */}
            <div className="col-md-4">
              <label className="form-label fw-bold">
                <i className="fas fa-crown me-1 text-warning"></i> Website Logo
              </label>
              <div className="card p-2 border mb-2" style={{ background: 'var(--bg3)', borderRadius: '10px', borderColor: 'var(--border)' }}>
                <div className="d-flex align-items-center gap-3">
                  <div
                    style={{
                      background: 'var(--bg2)',
                      padding: '5px 10px',
                      borderRadius: '6px',
                      border: '1px solid var(--border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      width: '100px',
                      height: '60px',
                    }}
                  >
                    <img
                      src={logoPreview}
                      alt="Website Logo"
                      style={{ maxWidth: '80px', maxHeight: '45px', objectFit: 'contain' }}
                    />
                  </div>
                  <div className="min-w-0">
                    <div className="fw-bold" style={{ fontSize: '0.9rem' }}>Website Logo</div>
                    <small className="text-muted d-block text-truncate" style={{ maxWidth: '140px' }}>{logoName}</small>
                  </div>
                </div>
              </div>
              <input
                type="file"
                className="form-control"
                accept="image/*"
                onChange={e => {
                  const file = e.target.files?.[0];
                  if (file) {
                    setLogoFile(file);
                    previewFile(file, setLogoPreview, setLogoName);
                  }
                }}
              />
              <small className="text-muted mt-1 d-block">Recommended: Transparent PNG (approx. 200x60px)</small>
            </div>

            {/* Font Family & Save */}
            <div className="col-md-3 d-flex flex-column justify-content-between">
              <div>
                <label className="form-label fw-bold">
                  <i className="fas fa-font me-1 text-primary"></i> Font Family
                </label>
                <select className="form-select mb-3" value={fontFamily} onChange={e => setFontFamily(e.target.value)}>
                  {FONT_OPTIONS.map(f => (
                    <option key={f.value} value={f.value}>{f.label}</option>
                  ))}
                </select>
              </div>
              <div>
                <button type="submit" disabled={savingAppearance} className="btn btn-primary w-100 py-2 fw-bold shadow-sm">
                  <i className="fas fa-save me-1"></i> {savingAppearance ? 'Saving...' : 'Save Appearance'}
                </button>
              </div>
            </div>
          </div>
        </form>
      </div>

      {/* Add Staff Modal */}
      {showAdd && (
        <div className="modal d-block" style={{ background: 'rgba(15, 23, 42, 0.55)', zIndex: 1055 }} onClick={() => setShowAdd(false)}>
          <div className="modal-dialog modal-dialog-centered" onClick={e => e.stopPropagation()}>
            <div className="modal-content border-0 shadow" style={{ borderRadius: '12px', background: 'var(--card)', color: 'var(--text)' }}>
              <div className="modal-header border-bottom-0 pb-0">
                <h5 className="modal-title fw-bold">
                  <i className="fas fa-user-plus me-2 text-primary"></i> Add Staff
                </h5>
                <button type="button" className="btn-close" onClick={() => setShowAdd(false)} aria-label="Close"></button>
              </div>
              <div className="modal-body">
                <form onSubmit={handleAddStaff}>
                  <div className="mb-3">
                    <label className="form-label">First Name</label>
                    <input type="text" className="form-control" placeholder="e.g. Jean" value={addForm.first_name} onChange={e => setAddForm({ ...addForm, first_name: e.target.value })} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Last Name</label>
                    <input type="text" className="form-control" placeholder="e.g. Bosco" value={addForm.last_name} onChange={e => setAddForm({ ...addForm, last_name: e.target.value })} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Email</label>
                    <input type="email" className="form-control" placeholder="staff@zorarwanda.com" value={addForm.email} onChange={e => setAddForm({ ...addForm, email: e.target.value })} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Phone Number</label>
                    <input type="text" className="form-control" placeholder="078... or +250..." value={addForm.phone} onChange={e => setAddForm({ ...addForm, phone: e.target.value })} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Password</label>
                    <input type="password" className="form-control" placeholder="Temporary password" value={addForm.password} onChange={e => setAddForm({ ...addForm, password: e.target.value })} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Role</label>
                    <select className="form-select" value={addForm.role} onChange={e => setAddForm({ ...addForm, role: e.target.value })} required>
                      <option value="store_manager">Store Manager (Orders, Inventory, Reports)</option>
                      <option value="data_entry">Data Entry (Add Products Only / Read-Only Categories)</option>
                      <option value="admin">Administrator (Full System Access)</option>
                    </select>
                  </div>
                  <button type="submit" disabled={savingAdd} className="btn btn-success w-100 fw-bold">
                    {savingAdd ? 'Adding...' : 'Add Staff'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Edit Staff Modal */}
      {editStaff && (
        <div className="modal d-block" style={{ background: 'rgba(15, 23, 42, 0.55)', zIndex: 1055 }} onClick={() => setEditStaff(null)}>
          <div className="modal-dialog modal-dialog-centered" onClick={e => e.stopPropagation()}>
            <div className="modal-content border-0 shadow" style={{ borderRadius: '12px', background: 'var(--card)', color: 'var(--text)' }}>
              <div className="modal-header border-bottom-0 pb-0">
                <h5 className="modal-title fw-bold">
                  <i className="fas fa-user-edit me-2 text-primary"></i> Edit Staff Info
                </h5>
                <button type="button" className="btn-close" onClick={() => setEditStaff(null)} aria-label="Close"></button>
              </div>
              <div className="modal-body">
                <form onSubmit={handleSaveEdit}>
                  <div className="mb-3">
                    <label className="form-label">First Name</label>
                    <input type="text" className="form-control" value={editForm.first_name} onChange={e => setEditForm({ ...editForm, first_name: e.target.value })} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Last Name</label>
                    <input type="text" className="form-control" value={editForm.last_name} onChange={e => setEditForm({ ...editForm, last_name: e.target.value })} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Email</label>
                    <input type="email" className="form-control" value={editForm.email} disabled readOnly />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Phone Number</label>
                    <input type="text" className="form-control" placeholder="078... or +250..." value={editForm.phone} onChange={e => setEditForm({ ...editForm, phone: e.target.value })} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Role</label>
                    <select className="form-select" value={editForm.role} onChange={e => setEditForm({ ...editForm, role: e.target.value })} required>
                      <option value="store_manager">Store Manager (Orders, Inventory, Reports)</option>
                      <option value="data_entry">Data Entry (Add Products Only / Read-Only Categories)</option>
                      <option value="admin">Administrator (Full System Access)</option>
                    </select>
                  </div>
                  <div className="mb-3">
                    <label className="form-label">New Password <small className="text-muted">(Leave blank to keep current)</small></label>
                    <input type="password" className="form-control" placeholder="Enter new password if changing" value={editForm.password} onChange={e => setEditForm({ ...editForm, password: e.target.value })} />
                  </div>
                  <button type="submit" disabled={savingEdit} className="btn btn-primary w-100 fw-bold">
                    {savingEdit ? 'Saving...' : 'Save Changes'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
