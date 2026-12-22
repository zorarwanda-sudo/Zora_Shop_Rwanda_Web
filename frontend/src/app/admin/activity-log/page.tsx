'use client';

import React, { useCallback, useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import type { ActivityLog } from '@/types';

export default function AdminActivityLogPage() {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [entityType, setEntityType] = useState('all');
  const [actorRole, setActorRole] = useState('all');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const loadLogs = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (search.trim()) params.set('search', search.trim());
      if (entityType !== 'all') params.set('entity_type', entityType);
      if (actorRole !== 'all') params.set('actor_role', actorRole);
      params.set('limit', '150');
      const res = await fetch(`/api/admin/activity-logs?${params.toString()}`);
      const data = await res.json();
      if (data.status === 'success') {
        setLogs(Array.isArray(data.logs) ? data.logs : []);
        setTotal(Number(data.total || 0));
      }
    } catch (err) {
      console.error('Failed to load activity logs:', err);
    } finally {
      setLoading(false);
    }
  }, [search, entityType, actorRole]);

  useEffect(() => {
    const t = setTimeout(loadLogs, 200);
    return () => clearTimeout(t);
  }, [loadLogs]);

  const toggleAll = (checked: boolean) => {
    setSelectedIds(checked ? logs.map(l => l.id) : []);
  };

  const toggleOne = (id: number) => {
    setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    const confirm = await Swal.fire({
      title: `Delete ${selectedIds.length} log entries?`,
      text: 'This action cannot be undone.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Delete Selected',
    });
    if (!confirm.isConfirmed) return;

    const res = await fetch('/api/admin/activity-logs', {
      method: 'DELETE',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: selectedIds }),
    });
    const data = await res.json();
    if (data.status === 'success') {
      setSelectedIds([]);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Deleted ${data.deleted} entries`, timer: 1600, showConfirmButton: false });
      loadLogs();
    } else {
      Swal.fire('Error', data.message || 'Unable to delete logs.', 'error');
    }
  };

  const roleBadge = (role: string) => {
    switch (role) {
      case 'admin': return 'bg-danger';
      case 'store_manager': return 'bg-primary';
      case 'data_entry': return 'bg-info text-dark';
      case 'rider': return 'bg-warning text-dark';
      case 'user': return 'bg-success';
      default: return 'bg-secondary';
    }
  };

  return (
    <div className="admin-page-container">
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
        <div>
          <h2 className="admin-page-title m-0 fw-bold" style={{ color: 'var(--primary)', fontFamily: "'Playfair Display', serif" }}>
            <i className="fas fa-history me-2 text-primary"></i>Activity Log
          </h2>
          <small className="text-muted">Audit trail of staff, admin, rider, and customer actions ({total} total)</small>
        </div>
        <div className="d-flex gap-2">
          {selectedIds.length > 0 && (
            <button type="button" className="btn btn-danger btn-sm fw-semibold" onClick={handleBulkDelete}>
              <i className="fas fa-trash me-1"></i> Delete Selected ({selectedIds.length})
            </button>
          )}
          <button type="button" className="btn btn-outline-primary btn-sm" onClick={loadLogs}>
            <i className="fas fa-sync-alt me-1"></i> Refresh
          </button>
        </div>
      </div>

      <div className="dashboard-card p-3 mb-3">
        <div className="row g-2 align-items-center">
          <div className="col-md-5">
            <input
              type="text"
              className="form-control form-control-sm"
              placeholder="Search actor, action, reference, description..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="col-6 col-md-3">
            <select className="form-select form-select-sm" value={entityType} onChange={e => setEntityType(e.target.value)}>
              <option value="all">All Entities</option>
              <option value="order">Orders</option>
              <option value="product">Products</option>
              <option value="user">Users &amp; Staff</option>
              <option value="payment">Payments</option>
              <option value="settings">Settings</option>
            </select>
          </div>
          <div className="col-6 col-md-3">
            <select className="form-select form-select-sm" value={actorRole} onChange={e => setActorRole(e.target.value)}>
              <option value="all">All Roles</option>
              <option value="admin">Admin</option>
              <option value="store_manager">Store Manager</option>
              <option value="data_entry">Data Entry</option>
              <option value="rider">Rider</option>
              <option value="user">Customer</option>
            </select>
          </div>
        </div>
      </div>

      <div className="dashboard-card">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="text-uppercase text-muted" style={{ fontSize: '0.72rem', letterSpacing: '0.8px' }}>
              <tr>
                <th style={{ width: '40px' }}>
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={logs.length > 0 && selectedIds.length === logs.length}
                    onChange={e => toggleAll(e.target.checked)}
                  />
                </th>
                <th>Time</th>
                <th>Actor</th>
                <th>Action</th>
                <th>Description</th>
                <th>Entity</th>
                <th>IP</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-5 text-muted">Loading activity logs...</td>
                </tr>
              ) : logs.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-5 text-muted">No matching activity records found.</td>
                </tr>
              ) : (
                logs.map(log => (
                  <tr key={log.id}>
                    <td>
                      <input
                        type="checkbox"
                        className="form-check-input"
                        checked={selectedIds.includes(log.id)}
                        onChange={() => toggleOne(log.id)}
                      />
                    </td>
                    <td className="small text-muted text-nowrap">
                      {new Date(log.created_at).toLocaleString()}
                    </td>
                    <td>
                      <div className="fw-semibold small">{log.actor_name || 'System'}</div>
                      <span className={`badge ${roleBadge(log.actor_role)}`} style={{ fontSize: '0.65rem' }}>
                        {log.actor_role}
                      </span>
                    </td>
                    <td>
                      <code className="small">{log.action_type}</code>
                    </td>
                    <td className="small" style={{ maxWidth: '340px' }}>{log.description}</td>
                    <td className="small text-muted">
                      {log.entity_type || '—'}
                      {log.entity_ref ? <div className="text-dark fw-semibold">{log.entity_ref}</div> : null}
                    </td>
                    <td className="small text-muted">{log.ip_address || '—'}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
