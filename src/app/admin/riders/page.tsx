'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Rider } from '@/types';
import Swal from 'sweetalert2';

export default function AdminRidersPage() {
  const [riders, setRiders] = useState<Rider[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);

  // Add rider form state
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('+250 788 ');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [saving, setSaving] = useState(false);

  // Edit rider form state
  const [editRider, setEditRider] = useState<Rider | null>(null);
  const [editFirstName, setEditFirstName] = useState('');
  const [editLastName, setEditLastName] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editPhone, setEditPhone] = useState('');
  const [editPassword, setEditPassword] = useState('');
  const [showEditPassword, setShowEditPassword] = useState(false);
  const [savingEdit, setSavingEdit] = useState(false);

  const loadRiders = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/riders');
      const data = await res.json();
      if (data.riders) setRiders(data.riders);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadRiders();
  }, []);

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!firstName.trim() || !email.trim()) return;

    setSaving(true);
    try {
      const res = await fetch('/api/riders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          first_name: firstName,
          last_name: lastName,
          email,
          phone,
          password: password || 'rider123',
        }),
      });
      const data = await res.json();
      if (data.status === 'success') {
        Swal.fire({
          icon: 'success',
          title: 'Courier Added',
          text: `${firstName} ${lastName} has been enrolled in the delivery fleet.`,
          timer: 1600,
          showConfirmButton: false,
        });
        setShowModal(false);
        setFirstName('');
        setLastName('');
        setEmail('');
        setPhone('+250 788 ');
        setPassword('');
        loadRiders();
      } else {
        Swal.fire('Error', data.message || 'Failed to save', 'error');
      }
    } catch {
      Swal.fire('Error', 'An error occurred', 'error');
    } finally {
      setSaving(false);
    }
  };

  const openEditModal = (r: Rider) => {
    setEditRider(r);
    setEditFirstName(r.first_name);
    setEditLastName(r.last_name);
    setEditEmail(r.email);
    setEditPhone(r.phone || '');
    setEditPassword('');
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editRider || !editFirstName.trim() || !editEmail.trim()) return;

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
      const data = await res.json();
      if (data.status === 'success') {
        Swal.fire({
          icon: 'success',
          title: 'Rider Updated',
          timer: 1400,
          showConfirmButton: false,
        });
        setEditRider(null);
        loadRiders();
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
      title: `Remove ${rider.first_name}?`,
      text: 'Remove this courier from active dispatch fleet?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Yes, Remove',
    });

    if (res.isConfirmed) {
      try {
        const delRes = await fetch(`/api/riders?id=${rider.id}`, { method: 'DELETE' });
        const d = await delRes.json();
        if (d.status === 'success') {
          Swal.fire({ icon: 'success', title: 'Removed', timer: 1200, showConfirmButton: false });
          loadRiders();
        }
      } catch {
        Swal.fire('Error', 'Failed to remove rider', 'error');
      }
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h2
            className="admin-page-title mb-1 fw-bold"
            style={{ color: 'var(--primary)', fontFamily: 'Playfair Display, serif' }}
          >
            <i className="fas fa-motorcycle me-2" style={{ color: 'var(--accent)' }}></i>
            Delivery Riders &amp; Couriers
          </h2>
          <p className="text-muted small mb-0">
            Manage dispatch delivery personnel, monitor active assignments, and assign delivery orders
          </p>
        </div>
        <div className="d-flex gap-2">
          <Link
            href="/rider"
            target="_blank"
            className="btn btn-outline-primary d-flex align-items-center gap-2 px-3 py-2 fw-semibold shadow-sm"
            style={{ borderRadius: '8px' }}
          >
            <i className="fas fa-mobile-alt"></i>
            <span>Open Rider App View</span>
          </Link>
          <button
            onClick={() => setShowModal(true)}
            className="btn btn-primary d-flex align-items-center gap-2 px-3 py-2 fw-semibold shadow-sm"
            style={{ background: 'var(--accent)', borderColor: 'var(--accent)', borderRadius: '8px' }}
          >
            <i className="fas fa-plus"></i>
            <span>Add New Courier</span>
          </button>
        </div>
      </div>

      {/* RIDERS TABLE */}
      <div className="dashboard-card p-0 overflow-hidden">
        <div className="table-responsive">
          <table className="table table-hover align-middle table-custom mb-0">
            <thead style={{ background: 'var(--bg2)' }}>
              <tr>
                <th style={{ width: '40px' }}>#</th>
                <th>Rider ID</th>
                <th>Name</th>
                <th>Contact Info</th>
                <th>Assigned Orders</th>
                <th>Joined Date</th>
                <th className="text-end">Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-5">
                    <div className="spinner-border text-primary" role="status"></div>
                    <div className="text-muted small mt-2">Loading couriers...</div>
                  </td>
                </tr>
              ) : riders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-5 text-muted">
                    <i className="fas fa-motorcycle fa-3x mb-3 text-muted" style={{ opacity: 0.3 }}></i>
                    <p className="mb-0">No riders registered yet.</p>
                  </td>
                </tr>
              ) : (
                riders.map((r, index) => (
                  <tr key={r.id}>
                    <td className="text-muted fw-bold">{index + 1}</td>
                    <td className="text-muted fw-bold">#{String(r.id).padStart(5, '0')}</td>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <div
                          className="rounded-circle border d-flex align-items-center justify-content-center text-primary fw-bold shadow-sm"
                          style={{
                            width: '34px',
                            height: '34px',
                            fontSize: '0.85rem',
                            background: 'rgba(1, 42, 94, 0.08)',
                          }}
                        >
                          {r.first_name[0]?.toUpperCase() || 'R'}
                        </div>
                        <span className="fw-semibold text-dark">
                          {r.first_name} {r.last_name}
                        </span>
                      </div>
                    </td>
                    <td style={{ fontSize: '0.85rem' }}>
                      <div className="text-muted">
                        <i className="fas fa-envelope me-1"></i> {r.email}
                      </div>
                      {r.phone && (
                        <div className="text-muted mt-1">
                          <i className="fas fa-phone-alt me-1"></i> {r.phone}
                        </div>
                      )}
                    </td>
                    <td>
                      <span className="badge bg-light text-dark border rounded-pill px-3 py-1 shadow-sm">
                        <i className="fas fa-box me-1 text-primary"></i> {r.active_deliveries ?? 0}
                      </span>
                    </td>
                    <td className="text-muted" style={{ fontSize: '0.85rem' }}>
                      {new Date(r.created_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: '2-digit',
                        year: 'numeric',
                      })}
                    </td>
                    <td className="text-end">
                      <div className="btn-group btn-group-sm">
                        <button
                          onClick={() => openEditModal(r)}
                          className="btn btn-outline-primary rounded-pill px-3 shadow-sm"
                          title="Edit Rider"
                        >
                          <i className="fas fa-edit"></i>
                        </button>
                        <button
                          onClick={() => handleDelete(r)}
                          className="btn btn-outline-danger rounded-pill px-3 shadow-sm"
                          title="Remove Rider"
                        >
                          <i className="fas fa-trash"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* ADD RIDER MODAL */}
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
                  Add Delivery Rider
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setShowModal(false)}
                ></button>
              </div>
              <form onSubmit={handleCreate}>
                <div className="modal-body p-4">
                  <div className="row g-3">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">First Name *</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="e.g. Eric"
                        value={firstName}
                        onChange={(e) => setFirstName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Last Name *</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="e.g. Mugisha"
                        value={lastName}
                        onChange={(e) => setLastName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-semibold">Email (Login ID) *</label>
                      <input
                        type="email"
                        className="form-control"
                        placeholder="rider@zora.rw"
                        value={email}
                        onChange={(e) => setEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-semibold">Phone Number</label>
                      <input
                        type="text"
                        className="form-control"
                        placeholder="e.g. 078..."
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                      />
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-semibold">Password *</label>
                      <div className="input-group">
                        <input
                          type={showPassword ? 'text' : 'password'}
                          className="form-control"
                          placeholder="Temporary password"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          required
                        />
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() => setShowPassword(!showPassword)}
                        >
                          <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="modal-footer p-3 border-top">
                  <button
                    type="button"
                    className="btn btn-light rounded-pill px-4"
                    onClick={() => setShowModal(false)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary rounded-pill px-4 shadow-sm"
                    disabled={saving}
                    style={{ background: 'var(--accent)', borderColor: 'var(--accent)' }}
                  >
                    {saving ? 'Adding...' : 'Add Rider'}
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* EDIT RIDER MODAL */}
      {editRider && (
        <div
          className="modal d-block"
          style={{ background: 'rgba(0,0,0,0.5)', zIndex: 1050 }}
          onClick={() => setEditRider(null)}
        >
          <div
            className="modal-dialog modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header p-3 border-bottom">
                <h5 className="modal-title fw-bold" style={{ color: 'var(--primary)' }}>
                  Edit Delivery Rider
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setEditRider(null)}
                ></button>
              </div>
              <form onSubmit={handleSaveEdit}>
                <div className="modal-body p-4">
                  <div className="row g-3">
                    <div className="col-6">
                      <label className="form-label small fw-semibold">First Name *</label>
                      <input
                        type="text"
                        className="form-control"
                        value={editFirstName}
                        onChange={(e) => setEditFirstName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Last Name *</label>
                      <input
                        type="text"
                        className="form-control"
                        value={editLastName}
                        onChange={(e) => setEditLastName(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Email *</label>
                      <input
                        type="email"
                        className="form-control"
                        value={editEmail}
                        onChange={(e) => setEditEmail(e.target.value)}
                        required
                      />
                    </div>
                    <div className="col-6">
                      <label className="form-label small fw-semibold">Phone Number</label>
                      <input
                        type="text"
                        className="form-control"
                        value={editPhone}
                        onChange={(e) => setEditPhone(e.target.value)}
                      />
                    </div>
                    <div className="col-12">
                      <label className="form-label small fw-semibold">
                        New Password <span className="text-muted fw-normal">(Leave blank to keep)</span>
                      </label>
                      <div className="input-group">
                        <input
                          type={showEditPassword ? 'text' : 'password'}
                          className="form-control"
                          placeholder="Optional new password"
                          value={editPassword}
                          onChange={(e) => setEditPassword(e.target.value)}
                        />
                        <button
                          type="button"
                          className="btn btn-outline-secondary"
                          onClick={() => setShowEditPassword(!showEditPassword)}
                        >
                          <i className={`fas ${showEditPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
                <div className="modal-footer p-3 border-top">
                  <button
                    type="button"
                    className="btn btn-light"
                    onClick={() => setEditRider(null)}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="btn btn-primary px-4 fw-bold shadow-sm"
                    disabled={savingEdit}
                    style={{ background: 'var(--accent)', borderColor: 'var(--accent)' }}
                  >
                    {savingEdit ? 'Saving...' : 'Save Changes'}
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
