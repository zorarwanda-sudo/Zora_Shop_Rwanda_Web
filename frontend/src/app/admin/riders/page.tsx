'use client';

import React, { useState, useEffect, useMemo } from 'react';
import type { Rider } from '@/types';
import Swal from 'sweetalert2';
import ActionMenu from '@/components/admin/ActionMenu';
import { AdminPagination, usePagination } from '@/components/admin/AdminPagination';

function cleanWhatsappPhone(phone?: string) {
  let digits = (phone || '').replace(/[^0-9]/g, '');
  if (digits.startsWith('0')) digits = '250' + digits.slice(1);
  return digits;
}

export default function AdminRidersPage() {
  const [riders, setRiders] = useState<Rider[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [deletingBulk, setDeletingBulk] = useState(false);
  const [metrics, setMetrics] = useState({ total_assigned: 0, total_delivered: 0, in_transit: 0 });

  // Add modal
  const [showAdd, setShowAdd] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [password, setPassword] = useState('');
  const [saving, setSaving] = useState(false);

  // Edit modal
  const [editRider, setEditRider] = useState<Rider | null>(null);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [savingEdit, setSavingEdit] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [rRes, oRes] = await Promise.all([fetch('/api/riders'), fetch('/api/orders')]);
      const rData = await rRes.json();
      if (rData.riders) setRiders(rData.riders);
      try {
        const oData = await oRes.json();
        const orders: any[] = Array.isArray(oData.orders) ? oData.orders : [];
        const assigned = orders.filter((o) => o.rider_id);
        const delivered = assigned.filter((o) => o.status === 'Delivered');
        const transit = assigned.filter((o) => ['Shipped', 'Processing', 'Delivery Requested'].includes(o.status));
        setMetrics({
          total_assigned: assigned.length,
          total_delivered: delivered.length,
          in_transit: transit.length,
        });
      } catch {
        // ignore order metric errors
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const filteredRiders = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return riders;
    return riders.filter((r) =>
      `${r.first_name} ${r.last_name} ${r.email} ${r.phone || ''}`.toLowerCase().includes(q)
    );
  }, [riders, search]);

  const ridersPager = usePagination(filteredRiders, 12);
  const visibleRiderIds = ridersPager.paginatedItems.map(r => r.id);
  const allVisibleRidersSelected = visibleRiderIds.length > 0 && visibleRiderIds.every(id => selectedIds.includes(id));

  const toggleAllVisibleRiders = (checked: boolean) => {
    setSelectedIds(prev => checked
      ? Array.from(new Set([...prev, ...visibleRiderIds]))
      : prev.filter(id => !visibleRiderIds.includes(id))
    );
  };

  const toggleOneRider = (id: number) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const handleBulkDeleteRiders = async () => {
    if (!selectedIds.length) return;
    const confirm = await Swal.fire({
      title: `Remove ${selectedIds.length} selected rider${selectedIds.length === 1 ? '' : 's'}?`,
      text: 'The selected riders will be moved to Trash.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Delete Selected',
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;

    setDeletingBulk(true);
    try {
      const results = await Promise.all(
        selectedIds.map(id => fetch(`/api/riders?id=${id}`, { method: 'DELETE' }).then(r => r.json()).catch(() => null))
      );
      const okCount = results.filter(r => r?.status === 'success').length;
      setSelectedIds([]);
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: `Removed ${okCount} rider(s)`,
        timer: 1600,
        showConfirmButton: false,
      });
      await loadData();
    } catch {
      Swal.fire('Error', 'Unable to delete selected riders.', 'error');
    } finally {
      setDeletingBulk(false);
    }
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !email.trim() || !password) return;
    setSaving(true);
    try {
      const res = await fetch('/api/riders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ first_name: firstName, last_name: lastName, email, phone, password }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === 'success') {
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Rider added successfully', timer: 1600, showConfirmButton: false });
        setShowAdd(false);
        setFirstName('');
        setLastName('');
        setEmail('');
        setPhone('');
        setPassword('');
        loadData();
      } else {
        Swal.fire('Error', data.message || 'Failed to save rider', 'error');
      }
    } catch {
      Swal.fire('Error', 'An error occurred', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openEdit = (r: Rider) => {
    setEditRider(r);
    setEditFirstName(r.first_name);
    setEditLastName(r.last_name);
    setEditEmail(r.email);
    setEditPhone(r.phone || '');
    setEditPassword('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editRider) return;
    setSavingEdit(true);
    try {
      const res = await fetch('/api/riders', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editRider.id,
          first_name: editFirstName,
          last_name: editLastName,
          email: editEmail,
          phone: editPhone,
          password: editPassword || undefined,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (res.ok && data.status === 'success') {
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Rider updated', timer: 1400, showConfirmButton: false });
        setEditRider(null);
        loadData();
      } else {
        Swal.fire('Error', data.message || 'Failed to update rider', 'error');
      }
    } catch {
      Swal.fire('Error', 'Failed to update rider', 'error');
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDelete = async (rider: Rider) => {
    const res = await Swal.fire({
      title: 'Are you sure you want to remove this rider?',
      text: `${rider.first_name} ${rider.last_name} will be moved to Trash.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Yes, Remove',
    });
    if (!res.isConfirmed) return;
    try {
      const delRes = await fetch(`/api/riders?id=${rider.id}`, { method: 'DELETE' });
      const d = await delRes.json();
      if (d.status === 'success') {
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Rider moved to Trash', timer: 1300, showConfirmButton: false });
        loadData();
      }
    } catch {
      Swal.fire('Error', 'Failed to remove rider', 'error');
    }
  };

  return (
    <div>
      {/* Header Actions */}
      <div className="d-flex flex-wrap justify-content-end align-items-center gap-2 mb-3">
        <button className="btn btn-sm btn-primary fw-bold shadow-sm rounded-3" onClick={() => setShowAdd(true)}>
          <i className="fas fa-user-plus me-1"></i> Add New Rider
        </button>
      </div>

      {/* KPI Overview Cards */}
      <div className="row g-3 mb-3">
        <div className="col-6 col-lg-3">
          <div className="admin-card p-3 h-100 d-flex align-items-center gap-3 mb-0">
            <div className="admin-kpi-icon-sm bg-primary bg-opacity-10 text-primary">
              <i className="fas fa-users-cog"></i>
            </div>
            <div>
              <small className="text-muted text-uppercase fw-bold" style={{ fontSize: '0.66rem', letterSpacing: '0.5px' }}>Active Fleet</small>
              <div className="fw-bold mb-0" style={{ fontSize: '1.15rem', color: 'var(--text)' }}>
                {riders.length} <span className="fw-normal text-muted" style={{ fontSize: '0.76rem' }}>Riders</span>
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="admin-card p-3 h-100 d-flex align-items-center gap-3 mb-0">
            <div className="admin-kpi-icon-sm bg-info bg-opacity-10 text-info">
              <i className="fas fa-boxes"></i>
            </div>
            <div>
              <small className="text-muted text-uppercase fw-bold" style={{ fontSize: '0.66rem', letterSpacing: '0.5px' }}>Total Assigned</small>
              <div className="fw-bold mb-0" style={{ fontSize: '1.15rem', color: 'var(--text)' }}>
                {metrics.total_assigned} <span className="fw-normal text-muted" style={{ fontSize: '0.76rem' }}>Orders</span>
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="admin-card p-3 h-100 d-flex align-items-center gap-3 mb-0">
            <div className="admin-kpi-icon-sm bg-success bg-opacity-10 text-success">
              <i className="fas fa-check-double"></i>
            </div>
            <div>
              <small className="text-muted text-uppercase fw-bold" style={{ fontSize: '0.66rem', letterSpacing: '0.5px' }}>Delivered</small>
              <div className="fw-bold mb-0" style={{ fontSize: '1.15rem', color: 'var(--text)' }}>
                {metrics.total_delivered} <span className="fw-normal text-muted" style={{ fontSize: '0.76rem' }}>Orders</span>
              </div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="admin-card p-3 h-100 d-flex align-items-center gap-3 mb-0">
            <div className="admin-kpi-icon-sm bg-warning bg-opacity-10 text-warning">
              <i className="fas fa-shipping-fast"></i>
            </div>
            <div>
              <small className="text-muted text-uppercase fw-bold" style={{ fontSize: '0.66rem', letterSpacing: '0.5px' }}>In Transit</small>
              <div className="fw-bold mb-0" style={{ fontSize: '1.15rem', color: 'var(--text)' }}>
                {metrics.in_transit} <span className="fw-normal text-muted" style={{ fontSize: '0.76rem' }}>Active</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Riders Table Container */}
      {selectedIds.length > 0 && (
        <div className="bulk-action-bar d-flex align-items-center justify-content-between p-2 px-3 mb-3 rounded-3 shadow-sm">
          <div className="d-flex align-items-center gap-2">
            <i className="fas fa-check-square text-primary"></i>
            <span className="fw-bold small">{selectedIds.length} rider(s) selected</span>
          </div>
          <div className="d-flex align-items-center gap-2">
            <button type="button" className="btn btn-sm btn-outline-secondary rounded-pill px-3" onClick={() => setSelectedIds([])}>
              Clear
            </button>
            <button
              type="button"
              className="btn btn-sm btn-danger rounded-pill px-3"
              disabled={deletingBulk}
              onClick={() => void handleBulkDeleteRiders()}
            >
              <i className="fas fa-trash-alt me-1"></i> {deletingBulk ? 'Deleting...' : 'Delete Selected'}
            </button>
          </div>
        </div>
      )}

      <div className="admin-card admin-table-card overflow-hidden mb-3">
        <div className="p-3 border-bottom d-flex flex-wrap justify-content-between align-items-center gap-3" style={{ borderColor: 'var(--border)' }}>
          <div className="d-flex align-items-center gap-2">
            <span className="fw-bold" style={{ fontSize: '1rem', color: 'var(--text)' }}>All Registered Riders</span>
            <span className="badge bg-light text-muted border rounded-pill">{riders.length} Total</span>
          </div>
          <div style={{ minWidth: '260px' }}>
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-transparent border-end-0 text-muted"><i className="fas fa-search"></i></span>
              <input
                type="text"
                className="form-control border-start-0"
                placeholder="Search rider by name, phone, or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>

        <div className="table-responsive">
          <table className="table admin-table align-middle mb-0">
            <thead>
              <tr>
                <th style={{ width: '40px' }}>
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={allVisibleRidersSelected}
                    onChange={(e) => toggleAllVisibleRiders(e.target.checked)}
                    title="Select All"
                    aria-label="Select all riders"
                  />
                </th>
                <th style={{ width: '50px' }}>No</th>
                <th>Rider Info</th>
                <th>Contact &amp; Actions</th>
                <th>Assigned Deliveries</th>
                <th>Fulfillment Rate</th>
                <th>Status</th>
                <th>Joined</th>
                <th style={{ width: '90px' }} className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="text-center py-4 text-muted">
                    <div className="spinner-border spinner-border-sm text-primary me-2"></div> Loading riders...
                  </td>
                </tr>
              ) : filteredRiders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-5">
                    <div className="text-muted">
                      <i className="fas fa-motorcycle fa-3x mb-3 text-secondary opacity-50"></i>
                      <h5 className="fw-bold" style={{ color: 'var(--text)' }}>No delivery riders yet</h5>
                      <p className="small text-muted mb-3">Add delivery riders to assign customer orders for fast dispatch.</p>
                      <button className="btn btn-primary btn-sm rounded-pill px-4 fw-bold" onClick={() => setShowAdd(true)}>
                        <i className="fas fa-plus me-1"></i> Add First Rider
                      </button>
                    </div>
                  </td>
                </tr>
              ) : (
                ridersPager.paginatedItems.map((row, idx) => {
                  const rowNum = ridersPager.startIndex + idx + 1;
                  const total = Number(row.active_deliveries ?? 0);
                  const waPhone = cleanWhatsappPhone(row.phone);
                  const initials = `${row.first_name?.[0] || ''}${row.last_name?.[0] || ''}`.toUpperCase() || 'RD';
                  return (
                    <tr key={row.id}>
                      <td>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={selectedIds.includes(row.id)}
                          onChange={() => toggleOneRider(row.id)}
                          aria-label={`Select ${row.first_name} ${row.last_name}`}
                        />
                      </td>
                      <td className="text-muted fw-bold">{rowNum}</td>
                      <td>
                        <div className="d-flex align-items-center gap-3">
                          <div
                            className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold"
                            style={{ width: '40px', height: '40px', background: 'linear-gradient(135deg, #0b3d6e 0%, #175a9e 100%)', flexShrink: 0, fontSize: '0.82rem' }}
                          >
                            {initials}
                          </div>
                          <div>
                            <div className="fw-bold" style={{ color: 'var(--text)' }}>{row.first_name} {row.last_name}</div>
                            <div className="d-flex align-items-center gap-2 flex-wrap">
                              <span className="badge bg-light text-muted border px-2 py-0" style={{ fontSize: '0.7rem' }}>
                                ID #RD-{String(row.id).padStart(4, '0')}
                              </span>
                              <span className="text-muted small">{row.email}</span>
                            </div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <div className="d-flex align-items-center gap-1">
                          {row.phone ? (
                            <>
                              <a href={`tel:${row.phone}`} className="btn btn-sm btn-light border rounded-pill px-2 py-1 text-primary fw-semibold" title="Call Rider">
                                <i className="fas fa-phone-alt me-1 text-success"></i> {row.phone}
                              </a>
                              <a
                                href={`https://wa.me/${waPhone}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="btn btn-sm btn-success rounded-circle"
                                style={{ width: '28px', height: '28px', padding: 0, display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                                title="Chat on WhatsApp"
                              >
                                <i className="fab fa-whatsapp"></i>
                              </a>
                            </>
                          ) : (
                            <span className="text-muted small fst-italic">No phone added</span>
                          )}
                        </div>
                      </td>
                      <td>
                        <span className="badge bg-light text-dark border px-3 py-1 rounded-pill fw-bold">
                          <i className="fas fa-box me-1 text-primary"></i> {total} total
                        </span>
                      </td>
                      <td>
                        <div style={{ minWidth: '100px' }}>
                          <div className="d-flex justify-content-between align-items-center mb-1">
                            <span className="small fw-bold" style={{ color: 'var(--text)' }}>{total}</span>
                            <span className="small fw-bold text-success">100%</span>
                          </div>
                          <div className="progress" style={{ height: '6px' }}>
                            <div className="progress-bar bg-success" style={{ width: '100%' }}></div>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className="badge bg-success bg-opacity-10 text-success border border-success border-opacity-25 px-3 py-1 rounded-pill fw-semibold">
                          <i className="fas fa-check-circle me-1"></i> Active
                        </span>
                      </td>
                      <td className="text-muted small">
                        {new Date(row.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}
                      </td>
                      <td className="text-end">
                        <ActionMenu
                          items={[
                            {
                              label: 'Edit Rider',
                              icon: 'fas fa-edit',
                              iconClass: 'text-primary',
                              onClick: () => openEdit(row),
                            },
                            {
                              label: 'View Deliveries',
                              icon: 'fas fa-truck',
                              iconClass: 'text-warning',
                              href: `/admin/orders?search=${encodeURIComponent(row.first_name)}`,
                            },
                            ...(row.phone
                              ? [
                                  { label: 'Call Rider', icon: 'fas fa-phone-alt', iconClass: 'text-success', href: `tel:${row.phone}`, external: true },
                                  { label: 'WhatsApp', icon: 'fab fa-whatsapp', iconClass: 'text-success', href: `https://wa.me/${waPhone}`, external: true },
                                ]
                              : []),
                            {
                              label: 'Email Rider',
                              icon: 'fas fa-envelope',
                              iconClass: 'text-info',
                              href: `mailto:${row.email}`,
                              external: true,
                            },
                            {
                              label: 'Remove Rider',
                              icon: 'fas fa-trash',
                              iconClass: 'text-danger',
                              className: 'text-danger',
                              dividerBefore: true,
                              onClick: () => handleDelete(row),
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
          page={ridersPager.page}
          pageSize={ridersPager.pageSize}
          totalItems={ridersPager.totalItems}
          onPageChange={ridersPager.setPage}
          onPageSizeChange={ridersPager.setPageSize}
        />
      </div>

      {/* Add Rider Modal */}
      {showAdd && (
        <div className="modal d-block" style={{ background: 'rgba(15,23,42,0.55)', zIndex: 1055 }} onClick={() => setShowAdd(false)}>
          <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <form className="modal-content border-0 shadow-lg rounded-4 overflow-hidden" onSubmit={handleCreate} style={{ background: 'var(--card)', color: 'var(--text)' }}>
              <div className="modal-header bg-primary text-white p-3 px-4">
                <h5 className="modal-title fw-bold"><i className="fas fa-user-plus me-2"></i> Add Delivery Rider</h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setShowAdd(false)}></button>
              </div>
              <div className="modal-body p-4">
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">First Name <span className="text-danger">*</span></label>
                    <input type="text" className="form-control" placeholder="e.g. John" value={firstName} onChange={(e) => setFirstName(e.target.value)} required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Last Name <span className="text-danger">*</span></label>
                    <input type="text" className="form-control" placeholder="e.g. Mugisha" value={lastName} onChange={(e) => setLastName(e.target.value)} required />
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-semibold">Email Address (Login ID) <span className="text-danger">*</span></label>
                    <input type="email" className="form-control" placeholder="rider@zorarwanda.com" value={email} onChange={(e) => setEmail(e.target.value)} required />
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-semibold">Phone Number <span className="text-danger">*</span></label>
                    <input type="text" className="form-control" placeholder="078... or +250..." value={phone} onChange={(e) => setPhone(e.target.value)} required />
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-semibold">Password <span className="text-danger">*</span></label>
                    <input type="password" className="form-control" placeholder="Temporary login password" value={password} onChange={(e) => setPassword(e.target.value)} required />
                    <small className="text-muted">A welcome email with these credentials will be automatically sent to the rider.</small>
                  </div>
                </div>
              </div>
              <div className="modal-footer p-3 border-top" style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}>
                <button type="button" className="btn btn-light rounded-pill px-4" onClick={() => setShowAdd(false)}>Cancel</button>
                <button type="submit" disabled={saving} className="btn btn-primary rounded-pill px-4 fw-bold shadow-sm">
                  <i className="fas fa-check-circle me-1"></i> {saving ? 'Registering...' : 'Register Rider'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Rider Modal */}
      {editRider && (
        <div className="modal d-block" style={{ background: 'rgba(15,23,42,0.55)', zIndex: 1055 }} onClick={() => setEditRider(null)}>
          <div className="modal-dialog modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <form className="modal-content border-0 shadow-lg rounded-4 overflow-hidden" onSubmit={handleSaveEdit} style={{ background: 'var(--card)', color: 'var(--text)' }}>
              <div className="modal-header bg-dark text-white p-3 px-4">
                <h5 className="modal-title fw-bold"><i className="fas fa-user-edit me-2 text-primary"></i> Edit Rider Details</h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setEditRider(null)}></button>
              </div>
              <div className="modal-body p-4">
                <div className="row g-3">
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">First Name</label>
                    <input type="text" className="form-control" value={editFirstName} onChange={(e) => setEditFirstName(e.target.value)} required />
                  </div>
                  <div className="col-md-6">
                    <label className="form-label fw-semibold">Last Name</label>
                    <input type="text" className="form-control" value={editLastName} onChange={(e) => setEditLastName(e.target.value)} required />
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-semibold">Email Address</label>
                    <input type="email" className="form-control" value={editEmail} onChange={(e) => setEditEmail(e.target.value)} required />
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-semibold">Phone Number</label>
                    <input type="text" className="form-control" value={editPhone} onChange={(e) => setEditPhone(e.target.value)} />
                  </div>
                  <div className="col-12">
                    <label className="form-label fw-semibold">
                      Reset Password <span className="fw-normal text-muted">(Leave blank to keep existing)</span>
                    </label>
                    <input type="password" className="form-control" placeholder="Enter new password" value={editPassword} onChange={(e) => setEditPassword(e.target.value)} />
                  </div>
                </div>
              </div>
              <div className="modal-footer p-3 border-top" style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}>
                <button type="button" className="btn btn-light rounded-pill px-4" onClick={() => setEditRider(null)}>Cancel</button>
                <button type="submit" disabled={savingEdit} className="btn btn-primary rounded-pill px-4 fw-bold shadow-sm">
                  {savingEdit ? 'Saving...' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
