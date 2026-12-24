'use client';

import React, { useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import ActionMenu from '@/components/admin/ActionMenu';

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
  { value: 'admin', label: 'Administrator', perms: 'Full System Access', badge: 'bg-primary' },
  { value: 'store_manager', label: 'Store Manager', perms: 'Orders, Inventory, Reports', badge: 'bg-info text-dark' },
  { value: 'data_entry', label: 'Data Entry', perms: 'Add Products Only / Read-Only Categories', badge: 'bg-warning text-dark' },
  { value: 'rider', label: 'Rider', perms: 'Delivery Dispatch Portal', badge: 'bg-success' },
  { value: 'user', label: 'Customer', perms: 'Customer Storefront', badge: 'bg-secondary' },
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
    role: 'store_manager',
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
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Unable to add staff member.');
      Swal.fire({ icon: 'success', title: 'Staff Added', timer: 1400, showConfirmButton: false });
      setShowAdd(false);
      setForm({ first_name: '', last_name: '', email: '', phone: '', password: '', role: 'store_manager' });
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
      confirmButtonText: 'Remove',
    });
    if (!confirm.isConfirmed) return;
    try {
      const res = await fetch(`/api/admin/roles/${user.id}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Delete failed.');
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Account removed', timer: 1400, showConfirmButton: false });
      loadUsers();
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to delete account.', 'error');
    }
  };

  return (
    <div className="admin-page-container">
      <div className="d-flex justify-content-end align-items-center mb-3">
        <button type="button" className="btn btn-sm btn-primary fw-semibold" onClick={() => setShowAdd(true)}>
          <i className="fas fa-user-plus me-1"></i> Add Staff
        </button>
      </div>

      {/* Add Staff Modal matching legacy-php-new/admin/roles.php */}
      {showAdd && (
        <div
          className="modal d-block"
          style={{ background: 'rgba(15, 23, 42, 0.55)', zIndex: 1055 }}
          onClick={() => setShowAdd(false)}
        >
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
                    <label className="form-label small fw-semibold">First Name</label>
                    <input className="form-control" placeholder="e.g. Jean" value={form.first_name} onChange={e => setForm({ ...form, first_name: e.target.value })} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Last Name</label>
                    <input className="form-control" placeholder="e.g. Bosco" value={form.last_name} onChange={e => setForm({ ...form, last_name: e.target.value })} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Email</label>
                    <input type="email" className="form-control" placeholder="staff@zorarwanda.com" value={form.email} onChange={e => setForm({ ...form, email: e.target.value })} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Phone Number</label>
                    <input className="form-control" placeholder="078... or +250..." value={form.phone} onChange={e => setForm({ ...form, phone: e.target.value })} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Password</label>
                    <input type="password" minLength={6} className="form-control" placeholder="Temporary password" value={form.password} onChange={e => setForm({ ...form, password: e.target.value })} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-semibold">Role</label>
                    <select className="form-select" value={form.role} onChange={e => setForm({ ...form, role: e.target.value })}>
                      {ROLE_OPTIONS.filter(r => r.value !== 'user').map(r => (
                        <option key={r.value} value={r.value}>{r.label} ({r.perms})</option>
                      ))}
                    </select>
                  </div>
                  <button type="submit" className="btn btn-success w-100 fw-bold" disabled={saving}>
                    {saving ? 'Adding...' : 'Add Staff'}
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      <div className="admin-card admin-table-card p-3 p-md-4">
        <div className="table-responsive">
          <table className="table admin-table align-middle mb-0">
            <thead>
              <tr>
                <th style={{ width: '50px' }}>No</th>
                <th>Name</th>
                <th>Email</th>
                <th>Role</th>
                <th>Permissions</th>
                <th>Joined</th>
                <th className="text-end">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-4 text-muted">Loading users...</td>
                </tr>
              ) : users.length > 0 ? (
                users.map((u, idx) => {
                  const meta = ROLE_OPTIONS.find(r => r.value === u.role) || ROLE_OPTIONS[4];
                  return (
                    <tr key={u.id}>
                      <td className="text-muted fw-bold">{idx + 1}</td>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <div
                            className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold flex-shrink-0"
                            style={{ width: '35px', height: '35px', background: 'var(--accent)' }}
                          >
                            {(u.first_name?.[0] || 'U').toUpperCase()}
                          </div>
                          <div>
                            <div className="fw-bold">{u.first_name} {u.last_name}</div>
                            {u.phone && <div className="small text-muted">{u.phone}</div>}
                          </div>
                        </div>
                      </td>
                      <td className="text-muted">{u.email}</td>
                      <td>
                        <div className="d-flex align-items-center gap-2 flex-wrap">
                          <span className={`badge ${meta.badge}`}>{meta.label}</span>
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
                      <td className="small text-muted">{meta.perms}</td>
                      <td className="small text-muted text-nowrap">
                        {new Date(u.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                      </td>
                      <td className="text-end">
                        <ActionMenu
                          items={[
                            {
                              label: 'Remove Account',
                              icon: 'fas fa-trash-alt',
                              iconClass: 'text-danger',
                              className: 'text-danger',
                              onClick: () => handleDelete(u),
                            },
                          ]}
                        />
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={7} className="text-center py-4 text-muted">No users found.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
