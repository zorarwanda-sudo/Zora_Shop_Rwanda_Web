'use client';

import React, { useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import { DeliveryMethod } from '@/types';
import { ActionMenu } from '@/components/admin/ActionMenu';

export default function AdminDeliveryMethodsPage() {
  const [methods, setMethods] = useState<DeliveryMethod[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState(0);
  const [name, setName] = useState('');
  const [price, setPrice] = useState('0');
  const [isActive, setIsActive] = useState(true);
  const [saving, setSaving] = useState(false);

  const loadMethods = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/delivery-methods');
      const data = await res.json();
      setMethods(Array.isArray(data.methods) ? data.methods : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadMethods();
  }, []);

  const openModal = (m?: DeliveryMethod) => {
    setEditingId(m?.id || 0);
    setName(m?.name || '');
    setPrice(String(m?.price ?? 0));
    setIsActive(m ? !!m.is_active : true);
    setShowModal(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    try {
      const res = await fetch('/api/delivery-methods', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          id: editingId || undefined,
          name: name.trim(),
          price: Number(price || 0),
          is_active: isActive,
        }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to save.');
      setShowModal(false);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Saved successfully', timer: 1400, showConfirmButton: false });
      loadMethods();
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to save.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleActive = async (m: DeliveryMethod) => {
    const res = await fetch('/api/delivery-methods', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: m.id, name: m.name, price: m.price, is_active: !m.is_active }),
    });
    if (res.ok) loadMethods();
  };

  const handleDelete = async (m: DeliveryMethod) => {
    const confirm = await Swal.fire({
      title: 'Confirm Deletion',
      text: 'Delete this delivery method?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, Delete',
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch(`/api/delivery-methods?id=${m.id}`, { method: 'DELETE' });
    if (res.ok) {
      setSelectedIds(prev => prev.filter(id => id !== m.id));
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Delivery method deleted', timer: 1400, showConfirmButton: false });
      loadMethods();
    }
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    const confirm = await Swal.fire({
      title: 'Confirm Deletion',
      text: `Delete ${selectedIds.length} selected delivery methods?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Delete Selected',
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;
    for (const id of selectedIds) {
      await fetch(`/api/delivery-methods?id=${id}`, { method: 'DELETE' });
    }
    setSelectedIds([]);
    loadMethods();
  };

  const toggleAll = (checked: boolean) => setSelectedIds(checked ? methods.map(m => m.id) : []);
  const toggleOne = (id: number) => setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

  return (
    <div>
      <div className="d-flex justify-content-end align-items-center mb-2">
        <button type="button" className="btn btn-sm btn-primary" onClick={() => openModal()}>
          <i className="fas fa-plus me-1"></i> Add Method
        </button>
      </div>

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
                    checked={methods.length > 0 && selectedIds.length === methods.length}
                    onChange={e => toggleAll(e.target.checked)}
                    title="Select All"
                  />
                </th>
                <th style={{ width: '50px' }}>No</th>
                <th>ID</th>
                <th>Name</th>
                <th>Price (RFW)</th>
                <th>Status</th>
                <th>Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="text-center py-4 text-muted">Loading...</td></tr>
              ) : methods.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-4 text-muted">No delivery methods found.</td></tr>
              ) : (
                methods.map((m, idx) => (
                  <tr key={m.id}>
                    <td>
                      <input type="checkbox" className="form-check-input" checked={selectedIds.includes(m.id)} onChange={() => toggleOne(m.id)} />
                    </td>
                    <td className="text-muted fw-bold">{idx + 1}</td>
                    <td className="text-muted fw-bold">#{m.id}</td>
                    <td className="fw-bold" style={{ color: 'var(--text)' }}>{m.name}</td>
                    <td className="text-success fw-bold tabular-nums">{Number(m.price || 0).toLocaleString()}</td>
                    <td>
                      {m.is_active ? <span className="badge bg-success">Active</span> : <span className="badge bg-secondary">Inactive</span>}
                    </td>
                    <td>
                      <ActionMenu
                        items={[
                          { label: 'Edit Method', icon: 'fas fa-edit', iconClass: 'text-primary', onClick: () => openModal(m) },
                          {
                            label: m.is_active ? 'Deactivate' : 'Activate',
                            icon: m.is_active ? 'fas fa-toggle-off' : 'fas fa-toggle-on',
                            iconClass: m.is_active ? 'text-warning' : 'text-success',
                            onClick: () => void handleToggleActive(m),
                          },
                          { divider: true },
                          { label: 'Delete Method', icon: 'fas fa-trash', iconClass: 'text-danger', danger: true, onClick: () => void handleDelete(m) },
                        ]}
                      />
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {showModal && (
        <div className="modal d-block" style={{ background: 'rgba(15,23,42,0.55)', zIndex: 1055 }} onClick={() => setShowModal(false)}>
          <div className="modal-dialog modal-dialog-centered" onClick={e => e.stopPropagation()}>
            <div className="modal-content" style={{ background: 'var(--card)', color: 'var(--text)', border: '1px solid var(--border)' }}>
              <div className="modal-header border-0">
                <h5 className="modal-title fw-bold">{editingId > 0 ? 'Edit Delivery Method' : 'Add Delivery Method'}</h5>
                <button type="button" className="btn-close" onClick={() => setShowModal(false)} />
              </div>
              <form onSubmit={handleSave}>
                <div className="modal-body">
                  <div className="mb-3">
                    <label className="form-label">Method Name</label>
                    <input type="text" className="form-control" value={name} onChange={e => setName(e.target.value)} required />
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Price (RFW)</label>
                    <input type="number" className="form-control" step="0.01" value={price} onChange={e => setPrice(e.target.value)} required />
                  </div>
                  <div className="mb-3 form-check">
                    <input id="methodActiveChk" type="checkbox" className="form-check-input" checked={isActive} onChange={e => setIsActive(e.target.checked)} />
                    <label htmlFor="methodActiveChk" className="form-check-label">Active</label>
                  </div>
                </div>
                <div className="modal-footer border-0">
                  <button type="button" className="btn btn-secondary" onClick={() => setShowModal(false)}>Cancel</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
