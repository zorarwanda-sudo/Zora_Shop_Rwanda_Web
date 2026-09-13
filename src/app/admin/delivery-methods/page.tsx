'use client';

import React, { useState, useEffect } from 'react';
import Swal from 'sweetalert2';

interface DeliveryMethod {
  id: number;
  name: string;
  price: number;
  is_active: boolean;
}

export default function AdminDeliveryMethodsPage() {
  const [methods, setMethods] = useState<DeliveryMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editId, setEditId] = useState<number | null>(null);
  const [name, setName] = useState('');
  const [price, setPrice] = useState(0);
  const [isActive, setIsActive] = useState(true);

  const loadMethods = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/delivery-methods');
      const data = await res.json();
      if (data.methods) setMethods(data.methods);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMethods();
  }, []);

  const openAddModal = () => {
    setEditId(null);
    setName('');
    setPrice(0);
    setIsActive(true);
    setModalOpen(true);
  };

  const openEditModal = (m: DeliveryMethod) => {
    setEditId(m.id);
    setName(m.name);
    setPrice(m.price);
    setIsActive(m.is_active);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const res = await fetch('/api/delivery-methods', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editId || undefined,
          name,
          price: Number(price),
          is_active: isActive
        })
      });
      const data = await res.json();
      if (data.status === 'success') {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: editId ? 'Method updated!' : 'Method created!',
          timer: 2000,
          showConfirmButton: false
        });
        setModalOpen(false);
        loadMethods();
      } else {
        Swal.fire('Error', data.message || 'Failed to save method', 'error');
      }
    } catch (err: any) {
      Swal.fire('Error', err.message, 'error');
    }
  };

  const handleDelete = async (id: number) => {
    const confirm = await Swal.fire({
      title: 'Delete Delivery Method?',
      text: 'Are you sure you want to remove this delivery option?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Yes, delete'
    });

    if (confirm.isConfirmed) {
      try {
        const res = await fetch(`/api/delivery-methods?id=${id}`, { method: 'DELETE' });
        const data = await res.json();
        if (data.status === 'success') {
          Swal.fire({
            toast: true,
            position: 'top-end',
            icon: 'success',
            title: 'Method removed!',
            timer: 2000,
            showConfirmButton: false
          });
          loadMethods();
        }
      } catch (err: any) {
        Swal.fire('Error', err.message, 'error');
      }
    }
  };

  return (
    <div className="admin-page-container">
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <div>
          <h2 className="admin-page-title m-0" style={{ fontFamily: "'Playfair Display', serif", color: 'var(--primary)', fontWeight: 700 }}>
            <i className="fas fa-truck me-2 text-accent"></i> Delivery Methods
          </h2>
          <small className="text-muted">Configure shipping carriers, dispatch rates, and delivery speeds.</small>
        </div>
        <button className="btn btn-primary" onClick={openAddModal} style={{ background: 'var(--primary)', borderColor: 'var(--primary)' }}>
          <i className="fas fa-plus me-2"></i> Add Method
        </button>
      </div>

      <div className="dashboard-card">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="text-uppercase text-muted" style={{ fontSize: '0.72rem', letterSpacing: '1px' }}>
              <tr>
                <th>#</th>
                <th>ID</th>
                <th>Method Name</th>
                <th>Price (RFW)</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-4 text-muted">
                    Loading methods...
                  </td>
                </tr>
              ) : methods.length > 0 ? (
                methods.map((m, idx) => (
                  <tr key={m.id}>
                    <td>{idx + 1}</td>
                    <td className="fw-bold" style={{ color: 'var(--primary)' }}>#{m.id}</td>
                    <td className="fw-semibold">{m.name}</td>
                    <td className="fw-bold" style={{ color: 'var(--accent)' }}>{Number(m.price).toLocaleString()} RFW</td>
                    <td>
                      <span className={`badge rounded-pill ${m.is_active ? 'bg-success' : 'bg-secondary'}`} style={{ fontSize: '0.72rem' }}>
                        {m.is_active ? 'Active' : 'Disabled'}
                      </span>
                    </td>
                    <td>
                      <div className="d-flex gap-2">
                        <button className="btn btn-sm btn-outline-primary" onClick={() => openEditModal(m)} title="Edit">
                          <i className="fas fa-edit"></i>
                        </button>
                        <button className="btn btn-sm btn-outline-danger" onClick={() => handleDelete(m.id)} title="Delete">
                          <i className="fas fa-trash"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={6} className="text-center py-4 text-muted">
                    No delivery methods found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Modal */}
      {modalOpen && (
        <div className="modal show d-block" tabIndex={-1} style={{ background: 'rgba(0,0,0,0.5)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content" style={{ background: 'var(--card)', color: 'var(--text)', borderRadius: '12px' }}>
              <form onSubmit={handleSave}>
                <div className="modal-header border-bottom" style={{ borderColor: 'var(--border)' }}>
                  <h5 className="modal-title fw-bold" style={{ color: 'var(--primary)' }}>
                    {editId ? 'Edit Delivery Method' : 'Add Delivery Method'}
                  </h5>
                  <button type="button" className="btn-close" onClick={() => setModalOpen(false)}></button>
                </div>
                <div className="modal-body p-4">
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Method Name</label>
                    <input
                      type="text"
                      className="form-control"
                      placeholder="e.g. Express Courier, Standard Delivery"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      required
                    />
                  </div>
                  <div className="mb-3">
                    <label className="form-label fw-semibold">Price (RFW)</label>
                    <input
                      type="number"
                      className="form-control"
                      value={price}
                      onChange={(e) => setPrice(Number(e.target.value))}
                      required
                      min={0}
                    />
                  </div>
                  <div className="form-check form-switch mb-2">
                    <input
                      className="form-check-input"
                      type="checkbox"
                      id="isActiveSwitch"
                      checked={isActive}
                      onChange={(e) => setIsActive(e.target.checked)}
                    />
                    <label className="form-check-label" htmlFor="isActiveSwitch">
                      Active for Checkout
                    </label>
                  </div>
                </div>
                <div className="modal-footer border-top" style={{ borderColor: 'var(--border)' }}>
                  <button type="button" className="btn btn-secondary" onClick={() => setModalOpen(false)}>
                    Cancel
                  </button>
                  <button type="submit" className="btn btn-primary" style={{ background: 'var(--primary)', borderColor: 'var(--primary)' }}>
                    Save Method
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
