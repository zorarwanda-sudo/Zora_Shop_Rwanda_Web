'use client';

import React, { useEffect, useState } from 'react';
import Swal from 'sweetalert2';

interface UserItem {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  phone?: string;
  created_at: string;
}

const ROLE_OPTIONS = [
  { value: 'admin', label: 'Admin', perms: 'Full System Access' },
  { value: 'store_manager', label: 'Store Manager', perms: 'Products, Orders & Settings' },
  { value: 'data_entry', label: 'Data Entry', perms: 'Products & Catalog Editing' },
  { value: 'rider', label: 'Rider', perms: 'Delivery Dispatch Portal' },
  { value: 'user', label: 'Customer', perms: 'Customer Storefront' },
];

export default function AdminRolesPage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [showAdd, setShowAdd] = useState(false);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
    password: '',
    role: 'data_entry',
  });

  const loadUsers = () => {
    setLoading(true);
    fetch('/api/admin/roles')
      .then(r => r.json())
      .then(d => {
        if (d.users) setUsers(d.users);
      })
      .catch(e => console.error(e))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadUsers();
  }, []);

  const roleColor = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-danger text-white';
      case 'store_manager': return 'bg-primary text-white';
      case 'data_entry': return 'bg-info text-dark';
      case 'rider': return 'bg-warning text-dark';
      default: return 'bg-secondary text-white';
    }
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      const res = await fetch('/api/admin/roles', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') {
        throw new Error(data.message || 'Unable to add staff member.');
      }
      Swal.fire({ icon: 'success', title: 'Staff Added', timer: 1400, showConfirmButton: false });
      setShowAdd(false);
      setForm({ first_name: '', last_name: '', email: '', phone: '', password: '', role: 'data_entry' });
      loadUsers();
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to add staff.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (user: UserItem, newRole: string) => {
    if (newRole === user.role) return;
    try {
      const res = await fetch(`/api/admin/roles/${user.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ role: newRole }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Update failed.');
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Role updated', timer: 1400, showConfirmButton: false });
      loadUsers();
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Failed to update role.', 'error');
    }
  };

  const handleDelete = async (user: UserItem) => {
    const confirm = await Swal.fire({
      title: `Remove ${user.first_name} ${user.last_name}?`,
      text: user.email,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Delete Account',
    });
    if (!confirm.isConfirmed) return;
    try {
      const res = await fetch(`/api/admin/roles/${user.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Delete failed.');
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Account deleted', timer: 1400, showConfirmButton: false });
      loadUsers();
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to delete account.', 'error');
    }
  };

  return (
    <div className="admin-page-container">
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <div>
          <h2 className="admin-page-title m-0" style={{ fontFamily: "'Playfair Display', serif", color: 'var(--primary)', fontWeight: 700 }}>
            <i className="fas fa-user-shield me-2 text-primary"></i> Roles &amp; Permissions
          </h2>
          <small className="text-muted">Manage administrators, store managers, data entry staff, riders, and customers.</small>
        </div>
        <button type="button" className="btn btn-primary btn-sm fw-semibold" onClick={() => setShowAdd(v => !v)}>
          <i className={`fas ${showAdd ? 'fa-times' : 'fa-user-plus'} me-1`}></i>
          {showAdd ? 'Close Form' : 'Add Staff Member'}
        </button>
      </div>

      {showAdd && (
        <div className="dashboard-card p-4 mb-4">
          <h5 className="fw-bold mb-3">Create Staff / Admin Account</h5>
          <form onSubmit={handleAddStaff}>
            <div className="row g-3">
              <div className="col-md-4">
                <label className="form-label small fw-semibold">First Name</label>
                <input className="form-control form-control-sm" value={form.first_name} onChange={e => setForm({ ...form, first_name: e.target.value })} required />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Last Name</label>
                <input className="form-control form-control-sm" value={form.last_name} onChange={e => setForm({ ...form, last_name: e.target.value })} required />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Role</label>
                <select className="form-select form-select-sm" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                  {ROLE_OPTIONS.map(r => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Email</label>
                <input type="email" className="form-control form-control-sm" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Phone</label>
                <input className="form-control form-control-sm" value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
              </div>
              <div className="col-md-4">
                <label className="form-label small fw-semibold">Password</label>
                <input type="password" minLength={6} className="form-control form-control-sm" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required />
              </div>
            </div>
            <div className="mt-3 d-flex justify-content-end gap-2">
              <button type="button" className="btn btn-light btn-sm" onClick={() => setShowAdd(false)}>Cancel</button>
              <button type="submit" className="btn btn-primary btn-sm fw-semibold" disabled={saving}>
                {saving ? 'Creating...' : 'Create Account'}
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="dashboard-card">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="text-uppercase text-muted" style={{ fontSize: '0.72rem', letterSpacing: '1px' }}>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Permissions</th>
                <th>Joined</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-4 text-muted">Loading users...</td>
                </tr>
              ) : users.length > 0 ? (
                users.map(u => {
                  const meta = ROLE_OPTIONS.find(r => r.value === u.role);
                  return (
                    <tr key={u.id}>
                      <td className="fw-bold" style={{ color: 'var(--primary)' }}>#{u.id}</td>
                      <td className="fw-semibold">
                        <i className="fas fa-user-circle me-2 text-muted"></i>
                        {u.first_name} {u.last_name}
                      </td>
                      <td style={{ fontSize: '0.85rem' }}>{u.email}</td>
                      <td style={{ fontSize: '0.85rem' }}>{u.phone || 'N/A'}</td>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <span className={`badge rounded-pill px-2 py-1 ${roleColor(u.role)}`} style={{ fontSize: '0.68rem' }}>
                            {u.role.replace('_', ' ').toUpperCase()}
                          </span>
                          <select
                            className="form-select form-select-sm py-0"
                            style={{ width: '130px', fontSize: '0.74rem' }}
                            value={u.role}
                            onChange={e => handleRoleChange(u, e.target.value)}
                          >
                            {ROLE_OPTIONS.map(r => (
                              <option key={r.value} value={r.value}>{r.label}</option>
                            ))}
                          </select>
                        </div>
                      </td>
                      <td className="small text-muted">{meta?.perms || 'Customer Storefront'}</td>
                      <td style={{ fontSize: '0.85rem', color: 'var(--text3)' }}>
                        {new Date(u.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </td>
                      <td className="text-end">
                        <button type="button" className="btn btn-outline-danger btn-sm py-0 px-2" onClick={() => handleDelete(u)} title="Delete account">
                          <i className="fas fa-trash-alt"></i>
                        </button>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={8} className="text-center py-4 text-muted">No users found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
