'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import type { ActivityLog } from '@/types';

const ACTION_META: Record<string, { label: string; icon: string; cls: string }> = {
  order_placed: { label: 'Order Placed', icon: 'fa-shopping-bag', cls: 'act-pill-primary' },
  order_cancelled: { label: 'Order Cancelled', icon: 'fa-times-circle', cls: 'act-pill-danger' },
  cancel_order: { label: 'Order Cancelled', icon: 'fa-times-circle', cls: 'act-pill-danger' },
  order_auto_cancelled: { label: 'Auto-Cancelled', icon: 'fa-hourglass-end', cls: 'act-pill-danger' },
  order_status_updated: { label: 'Order Updated', icon: 'fa-sync-alt', cls: 'act-pill-info' },
  product_added: { label: 'Product Added', icon: 'fa-plus-circle', cls: 'act-pill-success' },
  add_product: { label: 'Product Added', icon: 'fa-plus-circle', cls: 'act-pill-success' },
  product_updated: { label: 'Product Updated', icon: 'fa-edit', cls: 'act-pill-info' },
  product_deleted: { label: 'Product Deleted', icon: 'fa-trash', cls: 'act-pill-danger' },
  delete_product: { label: 'Product Deleted', icon: 'fa-trash', cls: 'act-pill-danger' },
  user_login: { label: 'User Sign In', icon: 'fa-sign-in-alt', cls: 'act-pill-neutral' },
  user_registered: { label: 'New Registration', icon: 'fa-user-plus', cls: 'act-pill-success' },
  add_staff: { label: 'Staff Added', icon: 'fa-user-shield', cls: 'act-pill-primary' },
  update_staff: { label: 'Staff Updated', icon: 'fa-user-edit', cls: 'act-pill-info' },
  delete_user: { label: 'User Deleted', icon: 'fa-user-times', cls: 'act-pill-danger' },
  delete_payment: { label: 'Payment Deleted', icon: 'fa-trash', cls: 'act-pill-danger' },
  update_settings: { label: 'Settings Updated', icon: 'fa-cog', cls: 'act-pill-warning' },
  password_reset_requested: { label: 'Reset Requested', icon: 'fa-key', cls: 'act-pill-warning' },
  password_reset_completed: { label: 'Password Reset', icon: 'fa-lock', cls: 'act-pill-success' },
};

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

  const metrics = useMemo(() => {
    const uniqueActors = new Set(logs.map(l => l.actor_id || l.actor_name || 'system')).size;
    const cancels = logs.filter(l => l.action_type.includes('cancel')).length;
    const catalog = logs.filter(l => l.entity_type === 'product' || l.action_type.includes('product')).length;
    const logins = logs.filter(l => l.action_type === 'user_login' || l.action_type === 'user_registered').length;
    return { uniqueActors, cancels, catalog, logins };
  }, [logs]);

  const toggleAll = (checked: boolean) => setSelectedIds(checked ? logs.map(l => l.id) : []);
  const toggleOne = (id: number) => setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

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
      {/* Evaluation KPI Row matching legacy-php-new/admin/activity_log.php */}
      <div className="row g-3 mb-3">
        <div className="col-6 col-lg-3">
          <div className="admin-card p-3 h-100 d-flex align-items-center gap-3 payment-kpi-card">
            <div className="admin-kpi-icon-sm bg-primary bg-opacity-10 text-primary">
              <i className="fas fa-stream"></i>
            </div>
            <div>
              <span className="text-muted fw-semibold text-uppercase d-block" style={{ fontSize: '0.66rem', letterSpacing: '0.5px' }}>Total Events</span>
              <div className="fw-bold tabular-nums" style={{ fontSize: '1.2rem', color: 'var(--text)' }}>{total.toLocaleString()}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="admin-card p-3 h-100 d-flex align-items-center gap-3 payment-kpi-card">
            <div className="admin-kpi-icon-sm bg-info bg-opacity-10 text-info">
              <i className="fas fa-users"></i>
            </div>
            <div>
              <span className="text-muted fw-semibold text-uppercase d-block" style={{ fontSize: '0.66rem', letterSpacing: '0.5px' }}>Active Actors</span>
              <div className="fw-bold tabular-nums" style={{ fontSize: '1.2rem', color: 'var(--text)' }}>{metrics.uniqueActors}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="admin-card p-3 h-100 d-flex align-items-center gap-3 payment-kpi-card">
            <div className="admin-kpi-icon-sm bg-success bg-opacity-10 text-success">
              <i className="fas fa-box-open"></i>
            </div>
            <div>
              <span className="text-muted fw-semibold text-uppercase d-block" style={{ fontSize: '0.66rem', letterSpacing: '0.5px' }}>Catalog Changes</span>
              <div className="fw-bold tabular-nums" style={{ fontSize: '1.2rem', color: 'var(--text)' }}>{metrics.catalog}</div>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="admin-card p-3 h-100 d-flex align-items-center gap-3 payment-kpi-card">
            <div className="admin-kpi-icon-sm bg-danger bg-opacity-10 text-danger">
              <i className="fas fa-times-circle"></i>
            </div>
            <div>
              <span className="text-muted fw-semibold text-uppercase d-block" style={{ fontSize: '0.66rem', letterSpacing: '0.5px' }}>Cancellations</span>
              <div className="fw-bold tabular-nums text-danger" style={{ fontSize: '1.2rem' }}>{metrics.cancels}</div>
            </div>
          </div>
        </div>
      </div>

      <div className="admin-card overflow-hidden">
        <div className="payments-toolbar d-flex flex-wrap justify-content-between align-items-center gap-2 p-3 px-4">
          <div className="d-flex flex-wrap gap-2 flex-grow-1">
            <input
              type="text"
              className="form-control form-control-sm"
              style={{ maxWidth: '280px' }}
              placeholder="Search actor, action, ref, description..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
            <select className="form-select form-select-sm" style={{ maxWidth: '150px' }} value={entityType} onChange={e => setEntityType(e.target.value)}>
              <option value="all">All Entities</option>
              <option value="order">Orders</option>
              <option value="product">Products</option>
              <option value="user">Users &amp; Staff</option>
              <option value="payment">Payments</option>
              <option value="settings">Settings</option>
            </select>
            <select className="form-select form-select-sm" style={{ maxWidth: '150px' }} value={actorRole} onChange={e => setActorRole(e.target.value)}>
              <option value="all">All Roles</option>
              <option value="admin">Admin</option>
              <option value="store_manager">Store Manager</option>
              <option value="data_entry">Data Entry</option>
              <option value="rider">Rider</option>
              <option value="user">Customer</option>
            </select>
          </div>
          <div className="d-flex gap-2">
            {selectedIds.length > 0 && (
              <button type="button" className="btn btn-danger btn-sm fw-semibold" onClick={handleBulkDelete}>
                <i className="fas fa-trash me-1"></i> Delete ({selectedIds.length})
              </button>
            )}
            <button type="button" className="btn btn-outline-primary btn-sm" onClick={loadLogs}>
              <i className="fas fa-sync-alt me-1"></i> Refresh
            </button>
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
                logs.map(log => {
                  const meta = ACTION_META[log.action_type] || {
                    label: log.action_type.replace(/_/g, ' '),
                    icon: 'fa-info-circle',
                    cls: 'act-pill-neutral',
                  };
                  return (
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
                        <span className={`badge ${roleBadge(log.actor_role)}`} style={{ fontSize: '0.62rem' }}>
                          {log.actor_role}
                        </span>
                      </td>
                      <td>
                        <span className={`act-pill ${meta.cls}`}>
                          <i className={`fas ${meta.icon}`}></i> {meta.label}
                        </span>
                      </td>
                      <td className="small" style={{ maxWidth: '340px' }}>{log.description}</td>
                      <td className="small text-muted">
                        {log.entity_type || '—'}
                        {log.entity_ref ? <div className="text-primary fw-semibold">{log.entity_ref}</div> : null}
                      </td>
                      <td className="small text-muted font-monospace">{log.ip_address || '—'}</td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
