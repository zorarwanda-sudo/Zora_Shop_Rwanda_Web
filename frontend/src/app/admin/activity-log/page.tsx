'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import type { ActivityLog, Order } from '@/types';
import { AdminPagination, usePagination } from '@/components/admin/AdminPagination';

const PHP_ACTION_TYPES: Array<{ key: string; label: string; icon: string; cls: string; aliases?: string[] }> = [
  { key: 'order_placed', label: 'Order Placed', icon: 'fa-shopping-bag', cls: 'act-ev-blue' },
  { key: 'order_cancelled', label: 'Order Cancelled', icon: 'fa-times-circle', cls: 'act-ev-red', aliases: ['cancel_order'] },
  { key: 'order_auto_cancelled', label: 'Auto-Cancelled', icon: 'fa-hourglass-end', cls: 'act-ev-red' },
  { key: 'order_status_updated', label: 'Order Updated', icon: 'fa-sync-alt', cls: 'act-ev-blue' },
  { key: 'order_location_updated', label: 'Location Updated', icon: 'fa-map-marker-alt', cls: 'act-ev-blue' },
  { key: 'rider_assigned', label: 'Rider Assigned', icon: 'fa-motorcycle', cls: 'act-ev-blue' },
  { key: 'rider_delivery_requested', label: 'Delivery Requested', icon: 'fa-check-double', cls: 'act-ev-green' },
  { key: 'rider_shipped', label: 'Out for Delivery', icon: 'fa-shipping-fast', cls: 'act-ev-blue' },
  { key: 'rider_delivery_failed', label: 'Delivery Issue', icon: 'fa-exclamation-triangle', cls: 'act-ev-amber' },
  { key: 'order_trashed', label: 'Order Trashed', icon: 'fa-trash-alt', cls: 'act-ev-amber' },
  { key: 'order_restored', label: 'Order Restored', icon: 'fa-undo', cls: 'act-ev-green' },
  { key: 'product_added', label: 'Product Added', icon: 'fa-plus-circle', cls: 'act-ev-green', aliases: ['add_product'] },
  { key: 'product_updated', label: 'Product Updated', icon: 'fa-edit', cls: 'act-ev-blue', aliases: ['update_product'] },
  { key: 'product_deleted', label: 'Product Deleted', icon: 'fa-trash', cls: 'act-ev-red', aliases: ['delete_product'] },
  { key: 'product_out_of_stock', label: 'Out of Stock', icon: 'fa-ban', cls: 'act-ev-amber', aliases: ['out_of_stock'] },
  { key: 'coupon_created', label: 'Coupon Created', icon: 'fa-ticket-alt', cls: 'act-ev-green' },
  { key: 'coupon_updated', label: 'Coupon Updated', icon: 'fa-ticket-alt', cls: 'act-ev-blue' },
  { key: 'coupon_toggled', label: 'Coupon Toggled', icon: 'fa-power-off', cls: 'act-ev-amber' },
  { key: 'coupon_deleted', label: 'Coupon Deleted', icon: 'fa-trash', cls: 'act-ev-red' },
  { key: 'user_registered', label: 'New Registration', icon: 'fa-user-plus', cls: 'act-ev-green' },
  { key: 'user_login', label: 'User Sign In', icon: 'fa-sign-in-alt', cls: 'act-ev-neutral' },
  { key: 'user_logout', label: 'User Sign Out', icon: 'fa-sign-out-alt', cls: 'act-ev-neutral' },
  { key: 'review_submitted', label: 'Review Posted', icon: 'fa-star', cls: 'act-ev-amber' },
  { key: 'staff_added', label: 'Staff Added', icon: 'fa-user-shield', cls: 'act-ev-blue', aliases: ['add_staff'] },
  { key: 'staff_revoked', label: 'Staff Revoked', icon: 'fa-user-slash', cls: 'act-ev-red', aliases: ['delete_user'] },
  { key: 'settings_updated', label: 'Settings Updated', icon: 'fa-cog', cls: 'act-ev-neutral', aliases: ['update_settings'] },
  { key: 'order_settings_updated', label: 'Order Rules Updated', icon: 'fa-sliders-h', cls: 'act-ev-neutral' },
];

const ACTION_META: Record<string, { label: string; icon: string; cls: string }> = {
  ...Object.fromEntries(PHP_ACTION_TYPES.map(t => [t.key, { label: t.label, icon: t.icon, cls: t.cls }])),
  cancel_order: { label: 'Order Cancelled', icon: 'fa-times-circle', cls: 'act-ev-red' },
  add_product: { label: 'Product Added', icon: 'fa-plus-circle', cls: 'act-ev-green' },
  update_product: { label: 'Product Updated', icon: 'fa-edit', cls: 'act-ev-blue' },
  delete_product: { label: 'Product Deleted', icon: 'fa-trash', cls: 'act-ev-red' },
  out_of_stock: { label: 'Out of Stock', icon: 'fa-ban', cls: 'act-ev-amber' },
  add_staff: { label: 'Staff Added', icon: 'fa-user-shield', cls: 'act-ev-blue' },
  update_staff: { label: 'Staff Updated', icon: 'fa-user-edit', cls: 'act-ev-blue' },
  delete_user: { label: 'Staff Revoked', icon: 'fa-user-slash', cls: 'act-ev-red' },
  delete_payment: { label: 'Payment Deleted', icon: 'fa-trash', cls: 'act-ev-red' },
  update_settings: { label: 'Settings Updated', icon: 'fa-cog', cls: 'act-ev-neutral' },
  password_reset_requested: { label: 'Reset Requested', icon: 'fa-key', cls: 'act-ev-amber' },
  password_reset_completed: { label: 'Password Reset', icon: 'fa-lock', cls: 'act-ev-green' },
};

const ACTION_ALIAS_MAP: Record<string, string[]> = Object.fromEntries(
  PHP_ACTION_TYPES.map(t => [t.key, [t.key, ...(t.aliases || [])]])
);

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function toYmd(d: Date) {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export default function AdminActivityLogPage() {
  const defaultEnd = useMemo(() => toYmd(new Date()), []);
  const defaultStart = useMemo(() => {
    const d = new Date();
    d.setDate(d.getDate() - 30);
    return toYmd(d);
  }, []);

  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [startDate, setStartDate] = useState(defaultStart);
  const [endDate, setEndDate] = useState(defaultEnd);
  const [actorRole, setActorRole] = useState('all');
  const [actionFilter, setActionFilter] = useState('all');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);

  const loadData = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [logsRes, ordersRes] = await Promise.all([
        fetch('/api/admin/activity-logs?limit=250', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/orders', { credentials: 'include', cache: 'no-store' }),
      ]);
      const logsData = await logsRes.json().catch(() => null);
      const ordersData = await ordersRes.json().catch(() => null);
      if (!logsRes.ok || !logsData || logsData.status !== 'success') {
        throw new Error(logsData?.message || 'Unable to load activity logs.');
      }
      setLogs(Array.isArray(logsData.logs) ? logsData.logs : []);
      if (ordersData && Array.isArray(ordersData.orders)) {
        setOrders(ordersData.orders);
      }
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Unable to load activity logs.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  // All 27 PHP action types in exact order, plus any extra action types logged in DB
  const availableActions = useMemo(() => {
    const knownKeys = new Set<string>();
    PHP_ACTION_TYPES.forEach(t => {
      knownKeys.add(t.key);
      (t.aliases || []).forEach(a => knownKeys.add(a));
    });
    const extras: Array<{ key: string; label: string }> = [];
    const seenExtras = new Set<string>();
    logs.forEach(l => {
      if (l.action_type && !knownKeys.has(l.action_type) && !seenExtras.has(l.action_type)) {
        seenExtras.add(l.action_type);
        extras.push({
          key: l.action_type,
          label: ACTION_META[l.action_type]?.label || l.action_type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
        });
      }
    });
    return [...PHP_ACTION_TYPES.map(t => ({ key: t.key, label: t.label })), ...extras];
  }, [logs]);

  const inRange = (iso?: string | null) => {
    if (!iso) return true;
    const d = iso.slice(0, 10);
    if (startDate && d < startDate) return false;
    if (endDate && d > endDate) return false;
    return true;
  };

  const filteredLogs = useMemo(() => {
    const q = search.trim().toLowerCase();
    const allowedActions = actionFilter !== 'all' ? (ACTION_ALIAS_MAP[actionFilter] || [actionFilter]) : null;
    return logs.filter(l => {
      if (!inRange(l.created_at)) return false;
      if (actorRole !== 'all' && l.actor_role !== actorRole) return false;
      if (allowedActions) {
        const matchesType = allowedActions.includes(l.action_type);
        const matchesOutOfStock = actionFilter === 'product_out_of_stock' && (l.description || '').toLowerCase().includes('out of stock');
        if (!matchesType && !matchesOutOfStock) return false;
      }
      if (q) {
        const hay = `${l.actor_name || ''} ${l.actor_role || ''} ${l.action_type || ''} ${l.description || ''} ${l.entity_ref || ''} ${l.entity_type || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [logs, startDate, endDate, actorRole, actionFilter, search]);

  const rangeOrders = useMemo(() => orders.filter(o => inRange(o.created_at)), [orders, startDate, endDate]);

  // Site Evaluation KPIs matching screenshot
  const kpis = useMemo(() => {
    const ordTotal = rangeOrders.length;
    const delivered = rangeOrders.filter(o => (o.status || '').toLowerCase() === 'delivered').length;
    const cancelled = rangeOrders.filter(o => (o.status || '').toLowerCase().includes('cancel')).length;
    const cancelByUser = rangeOrders.filter(o => (o.status || '').toLowerCase().includes('cancel') && o.cancelled_by_role === 'user').length;
    const cancelByStaff = rangeOrders.filter(o => (o.status || '').toLowerCase().includes('cancel') && o.cancelled_by_role && o.cancelled_by_role !== 'user' && o.cancelled_by_role !== 'system').length;
    const cancelAuto = Math.max(0, cancelled - cancelByUser - cancelByStaff);
    const fulfillmentRate = ordTotal > 0 ? (delivered / ordTotal) * 100 : 0;
    const cancelRate = ordTotal > 0 ? (cancelled / ordTotal) * 100 : 0;

    const catalogUpdates = filteredLogs.filter(l => l.entity_type === 'product' || l.action_type.includes('product')).length;
    const authEvents = filteredLogs.filter(l => l.action_type.includes('login') || l.action_type.includes('register') || l.action_type.includes('password')).length;
    const contributors = new Set(filteredLogs.map(l => l.actor_id || l.actor_name || 'system')).size;

    return {
      ordTotal,
      delivered,
      cancelled,
      cancelByUser,
      cancelByStaff,
      cancelAuto,
      fulfillmentRate,
      cancelRate,
      catalogUpdates,
      authEvents,
      contributors,
    };
  }, [rangeOrders, filteredLogs]);

  const logPager = usePagination(filteredLogs, 12);
  const totalPages = Math.max(1, Math.ceil(filteredLogs.length / logPager.pageSize));

  const toggleAll = (checked: boolean) => setSelectedIds(checked ? filteredLogs.map(l => l.id) : []);
  const toggleOne = (id: number) => setSelectedIds(prev => (prev.includes(id) ? prev.filter(x => x !== id) : [...prev, id]));

  const deleteOne = async (id: number) => {
    const confirm = await Swal.fire({
      title: 'Delete this log entry?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Delete',
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch('/api/admin/activity-logs', {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: [id] }),
    });
    if (res.ok) {
      setSelectedIds(prev => prev.filter(x => x !== id));
      void loadData();
    }
  };

  const handleBulkDelete = async () => {
    if (!selectedIds.length) return;
    const confirm = await Swal.fire({
      title: `Delete ${selectedIds.length} log entries?`,
      text: 'This action cannot be undone.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Delete Selected',
    });
    if (!confirm.isConfirmed) return;
    const res = await fetch('/api/admin/activity-logs', {
      method: 'DELETE',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ids: selectedIds }),
    });
    const data = await res.json();
    if (data.status === 'success') {
      setSelectedIds([]);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Deleted ${data.deleted} entries`, timer: 1400, showConfirmButton: false });
      void loadData();
    }
  };

  const resetFilters = () => {
    setStartDate(defaultStart);
    setEndDate(defaultEnd);
    setActorRole('all');
    setActionFilter('all');
    setSearch('');
  };

  const getActionMeta = (log: ActivityLog) => {
    if (log.description?.toLowerCase().includes('out of stock')) {
      return { label: 'Out of Stock', icon: 'fa-ban', cls: 'act-ev-amber' };
    }
    return ACTION_META[log.action_type] || {
      label: log.action_type.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
      icon: 'fa-info-circle',
      cls: 'act-ev-neutral',
    };
  };

  return (
    <div>
      {loadError && (
        <div className="alert alert-danger border-0 shadow-sm rounded-3 mb-3 d-flex justify-content-between align-items-center">
          <span><i className="fas fa-exclamation-circle me-2"></i>{loadError}</span>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => void loadData()}>Retry</button>
        </div>
      )}

      {/* 4 Evaluation KPI Cards (1:1 from screenshot) */}
      <div className="row g-3 mb-3">
        <div className="col-6 col-lg-3">
          <div className="act-kpi-card">
            <div>
              <div className="act-kpi-label">Fulfillment Rate</div>
              <div className="act-kpi-value text-success">{kpis.fulfillmentRate.toFixed(1)}%</div>
              <div className="act-kpi-sub">{kpis.delivered} delivered of {kpis.ordTotal} orders</div>
            </div>
            <div className="inv-kpi-icon bg-success bg-opacity-10 text-success">
              <i className="fas fa-check-circle"></i>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="act-kpi-card">
            <div>
              <div className="act-kpi-label">Cancellation Rate</div>
              <div className="act-kpi-value text-danger">{kpis.cancelRate.toFixed(1)}%</div>
              <div className="act-kpi-sub">
                {kpis.cancelled} cancelled ({kpis.cancelByUser} user · {kpis.cancelByStaff} staff · {kpis.cancelAuto} auto)
              </div>
            </div>
            <div className="inv-kpi-icon bg-danger bg-opacity-10 text-danger">
              <i className="fas fa-ban"></i>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="act-kpi-card">
            <div>
              <div className="act-kpi-label">Logged Events</div>
              <div className="act-kpi-value">{filteredLogs.length}</div>
              <div className="act-kpi-sub">{kpis.catalogUpdates} catalog updates · {kpis.authEvents} auth events</div>
            </div>
            <div className="inv-kpi-icon bg-primary bg-opacity-10 text-primary">
              <i className="fas fa-bars"></i>
            </div>
          </div>
        </div>
        <div className="col-6 col-lg-3">
          <div className="act-kpi-card">
            <div>
              <div className="act-kpi-label">Active Contributors</div>
              <div className="act-kpi-value">{kpis.contributors}</div>
              <div className="act-kpi-sub">{kpis.ordTotal} orders logged in selected range</div>
            </div>
            <div className="inv-kpi-icon bg-info bg-opacity-10 text-info">
              <i className="fas fa-users"></i>
            </div>
          </div>
        </div>
      </div>

      {/* Horizontal Filter Bar (1:1 from screenshot) */}
      <div className="admin-card p-3 mb-3">
        <div className="row g-2 align-items-end">
          <div className="col-6 col-md-2">
            <label className="form-label fw-bold mb-1" style={{ fontSize: '0.73rem' }}>Start Date</label>
            <input type="date" className="form-control" value={startDate} onChange={e => setStartDate(e.target.value)} />
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label fw-bold mb-1" style={{ fontSize: '0.73rem' }}>End Date</label>
            <input type="date" className="form-control" value={endDate} onChange={e => setEndDate(e.target.value)} />
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label fw-bold mb-1" style={{ fontSize: '0.73rem' }}>Actor Role</label>
            <select className="form-select" value={actorRole} onChange={e => setActorRole(e.target.value)}>
              <option value="all">All Roles</option>
              <option value="admin">Admin</option>
              <option value="store_manager">Store Manager</option>
              <option value="data_entry">Data Entry</option>
              <option value="rider">Rider</option>
              <option value="user">Customer</option>
              <option value="guest">Guest</option>
              <option value="system">System</option>
            </select>
          </div>
          <div className="col-6 col-md-2">
            <label className="form-label fw-bold mb-1" style={{ fontSize: '0.73rem' }}>Action Type</label>
            <select className="form-select" value={actionFilter} onChange={e => setActionFilter(e.target.value)}>
              <option value="all">All Actions</option>
              {availableActions.map(act => (
                <option key={act.key} value={act.key}>
                  {act.label}
                </option>
              ))}
            </select>
          </div>
          <div className="col-8 col-md-2">
            <label className="form-label fw-bold mb-1" style={{ fontSize: '0.73rem' }}>Search</label>
            <input
              type="search"
              className="form-control"
              placeholder="User, order #, reason..."
              value={search}
              onChange={e => setSearch(e.target.value)}
            />
          </div>
          <div className="col-4 col-md-2 d-flex gap-1">
            <button type="button" className="btn btn-sm btn-primary fw-bold flex-grow-1" style={{ height: '34px' }} onClick={() => void loadData()}>
              <i className="fas fa-filter me-1"></i> Filter
            </button>
            <button
              type="button"
              className="btn btn-sm btn-outline-secondary"
              style={{ width: '34px', height: '34px' }}
              title="Reset filters"
              onClick={resetFilters}
            >
              <i className="fas fa-redo"></i>
            </button>
          </div>
        </div>
      </div>

      {/* Event Stream Card (1:1 from screenshot) */}
      <div className="admin-card admin-table-card overflow-hidden">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 p-3 px-4 border-bottom" style={{ borderColor: 'var(--border)' }}>
          <div className="d-flex align-items-center gap-2">
            <span className="fw-bold" style={{ fontSize: '0.92rem', color: 'var(--text)' }}>Event Stream</span>
            <span className="badge rounded-pill" style={{ background: 'var(--bg3)', color: 'var(--text2)', border: '1px solid var(--border)', fontSize: '0.66rem' }}>
              {filteredLogs.length} events
            </span>
          </div>
          <div className="text-muted small fw-semibold" style={{ fontSize: '0.72rem' }}>
            Page {logPager.page} of {totalPages}
          </div>
          <button
            type="button"
            disabled={selectedIds.length === 0}
            onClick={() => void handleBulkDelete()}
            className="btn btn-sm btn-outline-danger fw-semibold px-3"
            style={{ borderRadius: '8px' }}
          >
            <i className="fas fa-trash-alt me-1"></i> Delete selected
          </button>
        </div>

        <div className="table-responsive">
          <table className="table admin-table align-middle mb-0">
            <thead>
              <tr>
                <th style={{ width: '38px' }}>
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={filteredLogs.length > 0 && selectedIds.length === filteredLogs.length}
                    onChange={e => toggleAll(e.target.checked)}
                  />
                </th>
                <th>Timestamp</th>
                <th>Performed By</th>
                <th>Action</th>
                <th>Details</th>
                <th>Order Reason</th>
                <th className="text-end" style={{ width: '64px' }}>Delete</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="text-center py-5 text-muted">Loading activity logs...</td></tr>
              ) : filteredLogs.length === 0 ? (
                <tr><td colSpan={7} className="text-center py-5 text-muted">No matching activity records found.</td></tr>
              ) : (
                logPager.paginatedItems.map(log => {
                  const meta = getActionMeta(log);
                  const dt = new Date(log.created_at);
                  const actorName = log.actor_name || 'System';
                  const initial = actorName.trim().charAt(0).toUpperCase() || 'S';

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
                      <td className="text-nowrap">
                        <div className="fw-bold" style={{ color: 'var(--text)' }}>
                          {dt.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}
                        </div>
                        <div className="text-muted">
                          <i className="far fa-clock me-1"></i>
                          {pad2(dt.getHours())}:{pad2(dt.getMinutes())}:{pad2(dt.getSeconds())}
                        </div>
                      </td>
                      <td>
                        <div className="d-flex align-items-center gap-2">
                          <div className="pay-avatar">{initial}</div>
                          <div>
                            <div className="fw-bold" style={{ color: 'var(--text)' }}>{actorName}</div>
                            <span className="act-role-pill">{(log.actor_role || 'system').toUpperCase()}</span>
                          </div>
                        </div>
                      </td>
                      <td>
                        <span className={`act-ev-pill ${meta.cls}`}>
                          <i className={`fas ${meta.icon}`}></i> {meta.label}
                        </span>
                      </td>
                      <td style={{ maxWidth: '340px' }}>
                        <div style={{ color: 'var(--text)' }}>{log.description}</div>
                        {log.entity_ref && (
                          <span className="act-entity-chip mt-1">
                            {log.entity_type ? `${log.entity_type.charAt(0).toUpperCase() + log.entity_type.slice(1)} ` : ''}
                            #{log.entity_ref.replace(/^#/, '')}
                          </span>
                        )}
                      </td>
                      <td className="text-muted">—</td>
                      <td className="text-end">
                        <button
                          type="button"
                          className="color-variant-trash-btn"
                          style={{ width: '30px', height: '30px' }}
                          title="Delete event"
                          onClick={() => void deleteOne(log.id)}
                        >
                          <i className="fas fa-trash-alt" style={{ fontSize: '0.72rem' }}></i>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <AdminPagination
          page={logPager.page}
          pageSize={logPager.pageSize}
          totalItems={logPager.totalItems}
          onPageChange={logPager.setPage}
          onPageSizeChange={logPager.setPageSize}
        />
      </div>
    </div>
  );
}
