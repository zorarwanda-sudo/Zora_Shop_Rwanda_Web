'use client';

import React, { useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import { ActionMenu } from '@/components/admin/ActionMenu';
import { AdminPagination, usePagination } from '@/components/admin/AdminPagination';

interface CustomerRow {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  phone?: string;
  created_at: string;
  order_count?: number;
}

export default function AdminCustomersPage() {
  const [customers, setCustomers] = useState<CustomerRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const [pwModal, setPwModal] = useState<CustomerRow | null>(null);
  const [newPassword, setNewPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [savingPw, setSavingPw] = useState(false);

  const loadCustomers = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/customers');
      const data = await res.json();
      setCustomers(Array.isArray(data.customers) ? data.customers : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadCustomers();
  }, []);

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    const confirm = await Swal.fire({
      title: 'Confirm Deletion',
      text: 'Move the selected customers to Trash?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Delete Selected',
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch('/api/admin/customers/bulk-delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: selectedIds }),
    });
    const data = await res.json();
    if (res.ok && data.status === 'success') {
      setSelectedIds([]);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Moved to Trash', timer: 1400, showConfirmButton: false });
      loadCustomers();
    } else {
      Swal.fire('Error', data.message || 'Unable to delete customers.', 'error');
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!pwModal) return;
    setSavingPw(true);
    try {
      const res = await fetch(`/api/admin/customers/${pwModal.id}/password`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ new_password: newPassword }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to update password.');
      setPwModal(null);
      setNewPassword('');
      Swal.fire({ icon: 'success', title: 'Password Updated', timer: 1400, showConfirmButton: false });
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to update password.', 'error');
    } finally {
      setSavingPw(false);
    }
  };

  const custPager = usePagination(customers, 12);
  const toggleAll = (checked: boolean) => setSelectedIds(checked ? customers.map(c => c.id) : []);
  const toggleOne = (id: number) => setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

  return (
    <div className="admin-card admin-table-card">
      {selectedIds.length > 0 && (
        <div
          className="bulk-action-bar d-flex align-items-center justify-content-between p-2 px-3 rounded-0"
          style={{ borderLeft: 0, borderRight: 0, borderTop: 0 }}
        >
          <span className="fw-semibold">{selectedIds.length} selected</span>
          <button type="button" className="btn btn-sm btn-danger" onClick={handleBulkDelete}>
            <i className="fas fa-trash-alt me-1"></i> Delete Selected
          </button>
        </div>
      )}

      <div className="table-responsive border-0">
        <table className="table admin-table align-middle mb-0">
          <thead>
            <tr>
              <th style={{ width: '40px' }}>
                <input
                  type="checkbox"
                  className="form-check-input"
                  checked={customers.length > 0 && selectedIds.length === customers.length}
                  onChange={e => toggleAll(e.target.checked)}
                  title="Select all visible customers"
                />
              </th>
              <th style={{ width: '50px' }}>No</th>
              <th>Customer ID</th>
              <th>Name</th>
              <th>Email</th>
              <th>Total Orders</th>
              <th>Joined Date</th>
              <th>Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr><td colSpan={8} className="text-center text-muted py-4">Loading customers...</td></tr>
            ) : customers.length === 0 ? (
              <tr><td colSpan={8} className="text-center text-muted py-4">No customers registered yet.</td></tr>
            ) : (
              custPager.paginatedItems.map((row, idx) => (
                <tr key={row.id}>
                  <td>
                    <input type="checkbox" className="form-check-input" checked={selectedIds.includes(row.id)} onChange={() => toggleOne(row.id)} />
                  </td>
                  <td className="text-muted fw-bold">{custPager.startIndex + idx + 1}</td>
                  <td className="text-muted fw-bold">#{String(row.id).padStart(5, '0')}</td>
                  <td>
                    <div className="d-flex align-items-center gap-2">
                      <div
                        className="rounded-circle bg-light border d-flex align-items-center justify-content-center text-primary fw-bold shadow-sm flex-shrink-0"
                        style={{ width: '32px', height: '32px', fontSize: '0.82rem' }}
                      >
                        {(row.first_name?.[0] || 'U').toUpperCase()}
                      </div>
                      <span className="fw-semibold" style={{ color: 'var(--text)' }}>
                        {row.first_name} {row.last_name}
                      </span>
                    </div>
                  </td>
                  <td className="text-muted" style={{ fontSize: '0.8rem' }}>{row.email}</td>
                  <td>
                    <span className="badge bg-light text-dark border rounded-pill px-3 py-1 shadow-sm">
                      <i className="fas fa-shopping-bag me-1 text-primary"></i> {row.order_count ?? 0}
                    </span>
                  </td>
                  <td className="text-muted text-nowrap" style={{ fontSize: '0.8rem' }}>
                    {new Date(row.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}
                  </td>
                  <td>
                    <ActionMenu
                      items={[
                        { label: 'View Orders', icon: 'fas fa-shopping-bag', iconClass: 'text-primary', href: `/admin/orders?search=${encodeURIComponent(row.email)}` },
                        { label: 'Send Email', icon: 'fas fa-envelope', iconClass: 'text-info', href: `mailto:${row.email}` },
                        { divider: true },
                        {
                          label: 'Change Password',
                          icon: 'fas fa-key',
                          iconClass: 'text-warning',
                          onClick: () => {
                            setPwModal(row);
                            setNewPassword('');
                            setShowPw(false);
                          },
                        },
                      ]}
                    />
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
        <AdminPagination
          page={custPager.page}
          pageSize={custPager.pageSize}
          totalItems={custPager.totalItems}
          onPageChange={custPager.setPage}
          onPageSizeChange={custPager.setPageSize}
        />
      </div>

      {/* Change Password Modal */}
      {pwModal && (
        <div className="modal d-block" style={{ background: 'rgba(15,23,42,0.55)', zIndex: 1055 }} onClick={() => setPwModal(null)}>
          <div className="modal-dialog modal-dialog-centered" onClick={e => e.stopPropagation()}>
            <div className="modal-content admin-card p-0 border-0 shadow">
              <div className="modal-header border-bottom p-3 px-4">
                <h5 className="modal-title fw-bold">
                  <i className="fas fa-key text-warning me-2"></i> Change Customer Password
                </h5>
                <button type="button" className="btn-close" onClick={() => setPwModal(null)} />
              </div>
              <form onSubmit={handleChangePassword}>
                <div className="modal-body p-4">
                  <p className="text-muted small mb-3">
                    Updating password for <strong style={{ color: 'var(--text)' }}>{pwModal.first_name} {pwModal.last_name}</strong> ({pwModal.email}).
                  </p>
                  <div className="mb-3">
                    <label className="form-label fw-bold">New Password</label>
                    <div className="input-group">
                      <input
                        type={showPw ? 'text' : 'password'}
                        className="form-control"
                        required
                        minLength={6}
                        placeholder="Enter new password"
                        value={newPassword}
                        onChange={e => setNewPassword(e.target.value)}
                      />
                      <button type="button" className="btn btn-outline-secondary" onClick={() => setShowPw(v => !v)}>
                        <i className={`fas ${showPw ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                      </button>
                    </div>
                    <small className="text-muted">Must be at least 6 characters.</small>
                  </div>
                </div>
                <div className="modal-footer border-top p-3 px-4">
                  <button type="button" className="btn btn-secondary rounded-pill px-4" onClick={() => setPwModal(null)}>Cancel</button>
                  <button type="submit" className="btn btn-primary rounded-pill px-4" disabled={savingPw}>
                    <i className="fas fa-check me-1"></i> {savingPw ? 'Updating...' : 'Update Password'}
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
