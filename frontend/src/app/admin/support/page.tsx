'use client';

import React, { useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import { ActionMenu } from '@/components/admin/ActionMenu';
import { AdminPagination, usePagination } from '@/components/admin/AdminPagination';

interface Ticket {
  id: number;
  customer_name: string;
  customer_email: string;
  subject: string;
  message: string;
  status: string;
  created_at: string;
}

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [activeTicket, setActiveTicket] = useState<Ticket | null>(null);
  const [ticketStatus, setTicketStatus] = useState('open');
  const [saving, setSaving] = useState(false);

  const loadTickets = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/admin/support');
      const data = await res.json();
      setTickets(Array.isArray(data.tickets) ? data.tickets : []);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const openTicket = (t: Ticket) => {
    setActiveTicket(t);
    setTicketStatus((t.status || 'open').toLowerCase().replace(/\s+/g, '_'));
  };

  const handleSaveStatus = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeTicket) return;
    setSaving(true);
    try {
      const res = await fetch(`/api/admin/support/${activeTicket.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: ticketStatus }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Update failed.');
      setActiveTicket(null);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Status saved', timer: 1400, showConfirmButton: false });
      loadTickets();
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to save status.', 'error');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (t: Ticket) => {
    const confirm = await Swal.fire({
      title: 'Confirm Deletion',
      text: 'Delete this ticket?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Yes, Delete',
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch(`/api/admin/support/${t.id}`, { method: 'DELETE' });
    if (res.ok) {
      setSelectedIds(prev => prev.filter(id => id !== t.id));
      loadTickets();
    }
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    const confirm = await Swal.fire({
      title: 'Confirm Deletion',
      text: `Delete ${selectedIds.length} selected support tickets?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#64748b',
      confirmButtonText: 'Delete Selected',
      reverseButtons: true,
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch('/api/admin/support/bulk-delete', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: selectedIds }),
    });
    if (res.ok) {
      setSelectedIds([]);
      loadTickets();
    }
  };

  const statusBadge = (s: string) => {
    const v = (s || '').toLowerCase();
    if (v === 'open') return 'bg-danger';
    if (v.includes('progress')) return 'bg-warning text-dark';
    return 'bg-success';
  };

  const supportPager = usePagination(tickets, 12);
  const toggleAll = (checked: boolean) => setSelectedIds(checked ? tickets.map(t => t.id) : []);
  const toggleOne = (id: number) => setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

  return (
    <div>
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
                    checked={tickets.length > 0 && selectedIds.length === tickets.length}
                    onChange={e => toggleAll(e.target.checked)}
                    title="Select All"
                  />
                </th>
                <th style={{ width: '50px' }}>No</th>
                <th>Ticket ID</th>
                <th>Customer</th>
                <th>Subject</th>
                <th>Status</th>
                <th>Date</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={8} className="text-center text-muted py-4">Loading tickets...</td></tr>
              ) : tickets.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center text-muted py-5">
                    <i className="fas fa-check-circle fa-3x text-success opacity-50 mb-3 d-block"></i>
                    No active support tickets! You&apos;re all caught up.
                  </td>
                </tr>
              ) : (
                supportPager.paginatedItems.map((row, idx) => (
                  <tr key={row.id}>
                    <td>
                      <input type="checkbox" className="form-check-input" checked={selectedIds.includes(row.id)} onChange={() => toggleOne(row.id)} />
                    </td>
                    <td className="text-muted fw-bold">{supportPager.startIndex + idx + 1}</td>
                    <td className="text-muted fw-bold">#TK-{String(row.id).padStart(4, '0')}</td>
                    <td>
                      <div className="fw-bold" style={{ color: 'var(--text)' }}>{row.customer_name}</div>
                      <small className="text-muted">{row.customer_email}</small>
                    </td>
                    <td className="fw-bold" style={{ color: 'var(--text)' }}>{row.subject}</td>
                    <td>
                      <span className={`badge ${statusBadge(row.status)} text-uppercase`}>
                        {(row.status || 'open').replace(/_/g, ' ')}
                      </span>
                    </td>
                    <td className="text-muted text-nowrap">
                      {new Date(row.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td>
                      <ActionMenu
                        items={[
                          { label: 'View / Reply', icon: 'fas fa-reply', iconClass: 'text-primary', onClick: () => openTicket(row) },
                          { label: 'Direct Email', icon: 'fas fa-envelope', iconClass: 'text-info', href: `mailto:${row.customer_email}?subject=Re:%20${encodeURIComponent(row.subject)}` },
                          { divider: true },
                          { label: 'Delete Ticket', icon: 'fas fa-trash', iconClass: 'text-danger', danger: true, onClick: () => void handleDelete(row) },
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
          page={supportPager.page}
          pageSize={supportPager.pageSize}
          totalItems={supportPager.totalItems}
          onPageChange={supportPager.setPage}
          onPageSizeChange={supportPager.setPageSize}
        />
      </div>

      {activeTicket && (
        <div className="modal d-block" style={{ background: 'rgba(15,23,42,0.55)', zIndex: 1055 }} onClick={() => setActiveTicket(null)}>
          <div className="modal-dialog modal-dialog-centered" onClick={e => e.stopPropagation()}>
            <div className="modal-content" style={{ background: 'var(--card)', color: 'var(--text)', border: '1px solid var(--border)' }}>
              <form onSubmit={handleSaveStatus}>
                <div className="modal-header border-0">
                  <h5 className="modal-title fw-bold">{activeTicket.subject}</h5>
                  <button type="button" className="btn-close" onClick={() => setActiveTicket(null)} />
                </div>
                <div className="modal-body">
                  <div className="mb-4 p-3 rounded" style={{ background: 'var(--bg3)' }}>
                    <div className="fw-bold text-primary mb-2">{activeTicket.customer_name} ({activeTicket.customer_email})</div>
                    <div className="text-muted" style={{ whiteSpace: 'pre-wrap' }}>{activeTicket.message}</div>
                  </div>
                  <div className="mb-3">
                    <label className="form-label">Update Status</label>
                    <select className="form-select" value={ticketStatus} onChange={e => setTicketStatus(e.target.value)}>
                      <option value="open">Open</option>
                      <option value="in_progress">In Progress</option>
                      <option value="closed">Closed</option>
                    </select>
                  </div>
                </div>
                <div className="modal-footer border-0">
                  <button type="button" className="btn btn-secondary" onClick={() => setActiveTicket(null)}>Close</button>
                  <button type="submit" className="btn btn-primary" disabled={saving}>{saving ? 'Saving...' : 'Save Status'}</button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
