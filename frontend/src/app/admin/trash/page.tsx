'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Swal from 'sweetalert2';
import { Order } from '@/types';

interface ArchivedItem {
  id: number;
  item_type: string;
  item_id: number;
  item_identifier?: string | null;
  item_title?: string | null;
  item_summary?: string | null;
  deleted_at: string;
}

export default function AdminTrashPage() {
  const [items, setItems] = useState<Order[]>([]);
  const [archivedItems, setArchivedItems] = useState<ArchivedItem[]>([]);
  const [stats, setStats] = useState({
    total_trashed: 0,
    total_trashed_amount: 0,
    trashed_this_month: 0,
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [dateFilter, setDateFilter] = useState('');

  // Bulk selection
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [selectedArchivedIds, setSelectedArchivedIds] = useState<number[]>([]);

  // Inspect Modal
  const [viewOrder, setViewOrder] = useState<Order | null>(null);

  const loadTrash = async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (statusFilter) params.append('status', statusFilter);
      const res = await fetch(`/api/admin/trash?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || data.status !== 'success') {
        throw new Error(data.message || 'Unable to load deleted records.');
      }
      setItems(data.items || []);
      setArchivedItems(data.trashItems || []);
      if (data.stats) setStats(data.stats);
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load deleted records.');
    } finally {
      setLoading(false);
    }
  };

  const restoreArchivedItem = async (item: ArchivedItem) => {
    try {
      const response = await fetch('/api/admin/trash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore_trash_item', id: item.id }),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success' || !data.restored) {
        throw new Error(data.message || 'This item could not be restored.');
      }
      await loadTrash();
      await Swal.fire({ icon: 'success', title: 'Item restored', text: item.item_title || item.item_identifier || item.item_type, timer: 1500, showConfirmButton: false });
    } catch (restoreError) {
      setError(restoreError instanceof Error ? restoreError.message : 'Unable to restore this item.');
    }
  };

  const permanentlyDeleteArchivedItem = async (item: ArchivedItem) => {
    const confirmation = await Swal.fire({
      title: 'Delete this item permanently?',
      text: 'This action cannot be undone.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Delete Permanently',
      confirmButtonColor: '#dc3545',
    });
    if (!confirmation.isConfirmed) return;
    try {
      const response = await fetch('/api/admin/trash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'permanent_delete_trash_item', id: item.id }),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success' || !data.deleted) {
        throw new Error(data.message || 'This item could not be deleted.');
      }
      setSelectedArchivedIds(current => current.filter(id => id !== item.id));
      await loadTrash();
      await Swal.fire({ icon: 'success', title: 'Item deleted permanently', timer: 1300, showConfirmButton: false });
    } catch (deleteError) {
      setError(deleteError instanceof Error ? deleteError.message : 'Unable to delete this item.');
    }
  };

  const handleArchivedBulkAction = async (action: 'bulk_restore_trash_items' | 'bulk_permanent_delete_trash_items') => {
    if (!selectedArchivedIds.length) return;
    if (action === 'bulk_permanent_delete_trash_items') {
      const confirmation = await Swal.fire({
        title: 'Delete selected items permanently?',
        text: 'This action cannot be undone.',
        icon: 'warning',
        showCancelButton: true,
        confirmButtonText: 'Delete Permanently',
        confirmButtonColor: '#dc3545',
      });
      if (!confirmation.isConfirmed) return;
    }
    try {
      const response = await fetch('/api/admin/trash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action, ids: selectedArchivedIds }),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') {
        throw new Error(data.message || 'The selected items could not be processed.');
      }
      setSelectedArchivedIds([]);
      await loadTrash();
      await Swal.fire({
        icon: 'success',
        title: action === 'bulk_restore_trash_items' ? 'Items restored' : 'Items deleted permanently',
        text: data.message || `${data.count || 0} item(s) processed.`,
        timer: 1600,
        showConfirmButton: false,
      });
    } catch (actionError) {
      setError(actionError instanceof Error ? actionError.message : 'Unable to process selected items.');
    }
  };

  useEffect(() => {
    loadTrash();
  }, [statusFilter]);

  // Client-side filtering for search & date filter
  const filteredItems = useMemo(() => {
    return items.filter((order) => {
      // Search filter
      const q = searchTerm.trim().toLowerCase();
      if (q) {
        const orderNum = (order.order_number || '').toLowerCase();
        const custName = (order.customer_name || '').toLowerCase();
        const custEmail = (order.customer_email || '').toLowerCase();
        const custPhone = (order.customer_phone || '').toLowerCase();
        const match =
          orderNum.includes(q) ||
          custName.includes(q) ||
          custEmail.includes(q) ||
          custPhone.includes(q) ||
          String(order.id).includes(q);
        if (!match) return false;
      }

      // Status filter
      if (statusFilter && statusFilter !== 'All') {
        if (order.status?.toLowerCase() !== statusFilter.toLowerCase()) return false;
      }

      // Date filter
      if (dateFilter && order.deleted_at) {
        const delDate = new Date(order.deleted_at);
        const now = new Date();
        if (dateFilter === 'today') {
          if (
            delDate.getFullYear() !== now.getFullYear() ||
            delDate.getMonth() !== now.getMonth() ||
            delDate.getDate() !== now.getDate()
          ) {
            return false;
          }
        } else if (dateFilter === 'week') {
          const sevenDaysAgo = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
          if (delDate < sevenDaysAgo) return false;
        } else if (dateFilter === 'month') {
          const thirtyDaysAgo = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
          if (delDate < thirtyDaysAgo) return false;
        }
      }

      return true;
    });
  }, [items, searchTerm, statusFilter, dateFilter]);

  // Bulk checkboxes
  const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.checked) {
      setSelectedIds(filteredItems.map((o) => o.id));
    } else {
      setSelectedIds([]);
    }
  };

  const handleToggleRow = (id: number) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id]
    );
  };

  const clearSelection = () => {
    setSelectedIds([]);
  };

  // Restore single
  const handleRestore = async (id: number, orderNum: string) => {
    try {
      const res = await fetch('/api/admin/trash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'restore', id }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success' || !data.restored) {
        throw new Error(data.message || 'This order could not be restored.');
      }
      Swal.fire({
        toast: true,
        position: 'top-end',
        icon: 'success',
        title: `Restored order #${orderNum}`,
        timer: 1500,
        showConfirmButton: false,
      });
      if (viewOrder?.id === id) setViewOrder(null);
      setSelectedIds((prev) => prev.filter((x) => x !== id));
      loadTrash();
    } catch (restoreError) {
      Swal.fire('Error', restoreError instanceof Error ? restoreError.message : 'Failed to restore order.', 'error');
    }
  };

  // Restore All
  const handleRestoreAll = async () => {
    const result = await Swal.fire({
      title: 'Restore All Orders?',
      text: `Restore all ${stats.total_trashed} deleted orders back to active status?`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonColor: '#28a745',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Yes, Restore All',
    });

    if (result.isConfirmed) {
      try {
        const res = await fetch('/api/admin/trash', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'restore_all' }),
        });
        const data = await res.json();
        if (data.status === 'success') {
          Swal.fire('Restored!', data.message || 'All orders restored', 'success');
          setSelectedIds([]);
          loadTrash();
        }
      } catch {
        Swal.fire('Error', 'Failed to restore all orders', 'error');
      }
    }
  };

  // Bulk Restore Selected
  const handleBulkRestore = async () => {
    if (selectedIds.length === 0) return;
    try {
      const res = await fetch('/api/admin/trash', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ action: 'bulk_restore', ids: selectedIds }),
      });
      const data = await res.json();
      if (data.status === 'success') {
        Swal.fire('Restored!', data.message || 'Selected orders restored', 'success');
        setSelectedIds([]);
        loadTrash();
      }
    } catch {
      Swal.fire('Error', 'Failed to bulk restore orders', 'error');
    }
  };

  // Bulk Delete Permanently
  const handleBulkPermanentDelete = async () => {
    if (selectedIds.length === 0) return;
    const result = await Swal.fire({
      title: 'PERMANENTLY Delete Selected?',
      text: `Delete ${selectedIds.length} orders forever? This CANNOT be undone!`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Yes, Delete Permanently',
    });

    if (result.isConfirmed) {
      try {
        const res = await fetch('/api/admin/trash', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'bulk_permanent_delete', ids: selectedIds }),
        });
        const data = await res.json();
        if (data.status === 'success') {
          Swal.fire('Purged!', data.message || 'Orders permanently deleted', 'success');
          setSelectedIds([]);
          loadTrash();
        }
      } catch {
        Swal.fire('Error', 'Failed to delete orders permanently', 'error');
      }
    }
  };

  // Permanent Delete Single
  const handlePermanentDelete = async (id: number, orderNum: string) => {
    const result = await Swal.fire({
      title: 'Delete Order Permanently?',
      text: `Order #${orderNum} will be erased forever. This CANNOT be undone.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Yes, Delete Permanently',
    });

    if (result.isConfirmed) {
      try {
        const res = await fetch('/api/admin/trash', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ action: 'permanent_delete', id }),
        });
        const data = await res.json();
        if (!res.ok || data.status !== 'success' || !data.deleted) {
          throw new Error(data.message || 'This order could not be deleted.');
        }
        Swal.fire({
          icon: 'success',
          title: 'Deleted Forever',
          timer: 1200,
          showConfirmButton: false,
        });
        if (viewOrder?.id === id) setViewOrder(null);
        setSelectedIds((prev) => prev.filter((x) => x !== id));
        loadTrash();
      } catch (deleteError) {
        Swal.fire('Error', deleteError instanceof Error ? deleteError.message : 'Failed to delete order permanently.', 'error');
      }
    }
  };

  // Empty Trash
  const handleEmptyTrash = async () => {
    const result = await Swal.fire({
      title: 'Permanently empty all Trash?',
      text: `Permanently delete ${allTrashCount} trashed record(s), including orders and other content? This cannot be undone.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      cancelButtonColor: '#6c757d',
      confirmButtonText: 'Empty All Trash',
    });

    if (result.isConfirmed) {
      try {
        const res = await fetch('/api/admin/trash', { method: 'DELETE' });
        const data = await res.json();
        if (!res.ok || data.status !== 'success') {
          throw new Error(data.message || 'Trash could not be emptied.');
        }
        Swal.fire('Emptied!', data.message, 'success');
        setSelectedIds([]);
        setSelectedArchivedIds([]);
        loadTrash();
      } catch (emptyError) {
        Swal.fire('Error', emptyError instanceof Error ? emptyError.message : 'Failed to empty trash.', 'error');
      }
    }
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status?.toLowerCase()) {
      case 'delivered':
        return 'bg-success text-white';
      case 'pending':
        return 'bg-warning text-dark';
      case 'processing':
        return 'bg-info text-dark';
      case 'shipped':
        return 'bg-primary text-white';
      case 'cancelled':
      case 'declined':
        return 'bg-danger text-white';
      default:
        return 'bg-secondary text-white';
    }
  };

  const allTrashCount = stats.total_trashed + archivedItems.length;

  return (
    <div>
      {/* HEADER */}
      <div className="d-flex flex-wrap justify-content-end align-items-center mb-3 gap-2">
        <Link href="/admin/orders" className="btn btn-outline-primary btn-sm rounded-3 px-3 fw-semibold">
          <i className="fas fa-shopping-cart me-1"></i> Active Orders
        </Link>
        {stats.total_trashed > 0 && (
          <button
            type="button"
            onClick={handleRestoreAll}
            className="btn btn-success btn-sm rounded-3 px-3 fw-semibold"
          >
            <i className="fas fa-undo-alt me-1"></i> Restore All Orders
          </button>
        )}
        {allTrashCount > 0 && (
          <button
            type="button"
            onClick={handleEmptyTrash}
            className="btn btn-danger btn-sm rounded-3 px-3 fw-semibold"
          >
            <i className="fas fa-dumpster me-1"></i> Empty All Trash
          </button>
        )}
      </div>
      {error && <div className="alert alert-danger py-2" role="alert">{error}</div>}

      {/* STATS CARDS */}
      <div className="row g-3 mb-3">
        <div className="col-12 col-md-4">
          <div className="admin-card p-3 h-100 d-flex align-items-center gap-3 mb-0">
            <div className="admin-kpi-icon-sm bg-primary bg-opacity-10 text-primary">
              <i className="fas fa-trash-alt"></i>
            </div>
            <div>
              <div className="fw-bold" style={{ fontSize: '1.15rem', color: 'var(--text)' }}>
                {stats.total_trashed.toLocaleString()}
              </div>
              <div className="text-muted text-uppercase fw-bold" style={{ fontSize: '0.64rem', letterSpacing: '0.5px' }}>
                Orders in Trash
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-md-4">
          <div className="admin-card p-3 h-100 d-flex align-items-center gap-3 mb-0">
            <div className="admin-kpi-icon-sm bg-success bg-opacity-10 text-success">
              <i className="fas fa-money-bill-wave"></i>
            </div>
            <div>
              <div className="fw-bold" style={{ fontSize: '1.15rem', color: 'var(--text)' }}>
                {stats.total_trashed_amount.toLocaleString()} RWF
              </div>
              <div className="text-muted text-uppercase fw-bold" style={{ fontSize: '0.64rem', letterSpacing: '0.5px' }}>
                Total Trashed Value
              </div>
            </div>
          </div>
        </div>

        <div className="col-12 col-md-4">
          <div className="admin-card p-3 h-100 d-flex align-items-center gap-3 mb-0">
            <div className="admin-kpi-icon-sm bg-info bg-opacity-10 text-info">
              <i className="fas fa-calendar-alt"></i>
            </div>
            <div>
              <div className="fw-bold" style={{ fontSize: '1.15rem', color: 'var(--text)' }}>
                {stats.trashed_this_month.toLocaleString()}
              </div>
              <div className="text-muted text-uppercase fw-bold" style={{ fontSize: '0.64rem', letterSpacing: '0.5px' }}>
                Deleted This Month
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* SEARCH AND FILTER BAR */}
      <div className="admin-card p-3 mb-3">
        <div className="row g-3 align-items-end">
          <div className="col-12 col-md-5">
            <label className="form-label fw-bold small text-uppercase text-primary mb-1" style={{ fontSize: '0.75rem' }}>
              <i className="fas fa-search me-1"></i> Search Deleted Orders
            </label>
            <div className="position-relative">
              <input
                type="text"
                className="form-control"
                style={{ fontSize: '0.85rem', paddingRight: '35px' }}
                placeholder="Search Order #, Customer, Phone, Email..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                autoComplete="off"
              />
              <i
                className="fas fa-search position-absolute text-muted"
                style={{ right: '12px', top: '50%', transform: 'translateY(-50%)', pointerEvents: 'none' }}
              ></i>
            </div>
          </div>

          <div className="col-12 col-md-3">
            <label className="form-label fw-bold small text-uppercase text-primary mb-1" style={{ fontSize: '0.75rem' }}>
              <i className="fas fa-tag me-1"></i> Status
            </label>
            <select
              className="form-select"
              style={{ fontSize: '0.85rem' }}
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
            >
              <option value="">All Statuses</option>
              <option value="Pending">Pending</option>
              <option value="Processing">Processing</option>
              <option value="Shipped">Shipped</option>
              <option value="Delivered">Delivered</option>
              <option value="Cancelled">Cancelled</option>
              <option value="Declined">Declined</option>
            </select>
          </div>

          <div className="col-12 col-md-2">
            <label className="form-label fw-bold small text-uppercase text-primary mb-1" style={{ fontSize: '0.75rem' }}>
              <i className="fas fa-clock me-1"></i> Deleted Time
            </label>
            <select
              className="form-select"
              style={{ fontSize: '0.85rem' }}
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
            >
              <option value="">All Time</option>
              <option value="today">Today</option>
              <option value="week">Past 7 Days</option>
              <option value="month">Past 30 Days</option>
            </select>
          </div>

          <div className="col-12 col-md-2 d-flex gap-2">
            <button
              type="button"
              onClick={loadTrash}
              className="btn btn-primary w-100"
              style={{ fontSize: '0.85rem' }}
            >
              <i className="fas fa-filter me-1"></i> Filter
            </button>
            {(searchTerm || statusFilter || dateFilter) && (
              <button
                type="button"
                onClick={() => {
                  setSearchTerm('');
                  setStatusFilter('');
                  setDateFilter('');
                }}
                className="btn btn-outline-secondary"
                style={{ fontSize: '0.85rem' }}
                title="Reset Filters"
              >
                <i className="fas fa-undo"></i>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* BULK ACTIONS TOOLBAR */}
      {selectedIds.length > 0 && (
        <div
          className="dashboard-card p-3 mb-3 d-flex align-items-center justify-content-between flex-wrap gap-2"
          style={{
            background: 'rgba(1, 42, 94, 0.08)',
            border: '1px solid var(--primary)',
          }}
        >
          <div className="d-flex align-items-center gap-2">
            <i className="fas fa-check-circle text-primary fs-5"></i>
            <span className="fw-bold">
              <span>{selectedIds.length}</span> order(s) selected in trash
            </span>
          </div>
          <div className="d-flex align-items-center gap-2">
            <button
              type="button"
              onClick={handleBulkRestore}
              className="btn btn-sm btn-success shadow-sm px-3"
            >
              <i className="fas fa-undo-alt me-1"></i> Restore Selected
            </button>
            <button
              type="button"
              onClick={handleBulkPermanentDelete}
              className="btn btn-sm btn-danger shadow-sm px-3"
            >
              <i className="fas fa-trash-alt me-1"></i> Delete Permanently
            </button>
            <button
              type="button"
              onClick={clearSelection}
              className="btn btn-sm btn-outline-secondary"
            >
              Deselect All
            </button>
          </div>
        </div>
      )}

      {/* TRASH TABLE */}
      <div className="admin-card admin-table-card p-0 overflow-hidden">
        <div className="table-responsive">
          <table className="table admin-table align-middle mb-0">
            <thead style={{ background: 'var(--bg2)' }}>
              <tr>
                <th style={{ width: '40px' }}>
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={
                      filteredItems.length > 0 && selectedIds.length === filteredItems.length
                    }
                    onChange={handleSelectAll}
                    title="Select All Trash Orders"
                  />
                </th>
                <th style={{ width: '50px' }}>#</th>
                <th>Order #</th>
                <th>Customer</th>
                <th>Total Amount</th>
                <th>Original Status</th>
                <th>Date Deleted</th>
                <th className="text-end" style={{ width: '220px' }}>
                  Actions
                </th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-5">
                    <div className="spinner-border text-primary" role="status"></div>
                    <div className="text-muted small mt-2">Loading trashed orders...</div>
                  </td>
                </tr>
              ) : filteredItems.length === 0 ? (
                <tr>
                  <td colSpan={8} className="text-center py-5 text-muted">
                    <i className="fas fa-trash-alt fa-3x mb-3 text-muted" style={{ opacity: 0.3 }}></i>
                    <h5 className="fw-bold">No Deleted Orders in Trash</h5>
                    <p className="small mb-0">
                      When orders are deleted from the Active Orders page, they will appear here so you can
                      search, view, and restore them anytime.
                    </p>
                  </td>
                </tr>
              ) : (
                filteredItems.map((o, index) => {
                  const isChecked = selectedIds.includes(o.id);
                  const formattedDate = o.deleted_at
                    ? new Date(o.deleted_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: '2-digit',
                        year: 'numeric',
                      })
                    : 'Recently';
                  const formattedTime = o.deleted_at
                    ? new Date(o.deleted_at).toLocaleTimeString('en-US', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true,
                      })
                    : '';

                  return (
                    <tr key={o.id} className={isChecked ? 'table-active' : ''}>
                      <td>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={isChecked}
                          onChange={() => handleToggleRow(o.id)}
                        />
                      </td>
                      <td className="text-muted fw-bold">{index + 1}</td>
                      <td>
                        <button
                          type="button"
                          className="btn btn-link p-0 text-decoration-none fw-bold"
                          onClick={() => setViewOrder(o)}
                        >
                          <span
                            className="badge bg-secondary px-2 py-1 font-monospace"
                            style={{ fontSize: '0.82rem' }}
                          >
                            {o.order_number || `#${o.id}`}
                          </span>
                        </button>
                      </td>
                      <td>
                        <div className="fw-bold">{o.customer_name || 'Guest'}</div>
                        <div className="text-muted small">{o.customer_email || o.customer_phone || 'N/A'}</div>
                      </td>
                      <td className="fw-bold" style={{ color: 'var(--primary)' }}>
                        {o.total_amount?.toLocaleString()} RWF
                      </td>
                      <td>
                        <span className={`badge ${getStatusBadgeClass(o.status)} px-2 py-1`}>
                          {o.status}
                        </span>
                      </td>
                      <td>
                        <div className="small fw-semibold">{formattedDate}</div>
                        <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                          {formattedTime}
                        </div>
                      </td>
                      <td className="text-end">
                        <div className="d-flex align-items-center justify-content-end gap-1">
                          {/* View Button */}
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-primary"
                            title="View Order Items"
                            onClick={() => setViewOrder(o)}
                          >
                            <i className="fas fa-eye"></i>
                          </button>

                          {/* Restore Button */}
                          <button
                            type="button"
                            className="btn btn-sm btn-success text-nowrap shadow-sm"
                            title="Restore back to Active Orders"
                            onClick={() => handleRestore(o.id, o.order_number)}
                          >
                            <i className="fas fa-undo-alt me-1"></i> Restore
                          </button>

                          {/* Permanent Delete Button */}
                          <button
                            type="button"
                            className="btn btn-sm btn-outline-danger shadow-sm"
                            title="Delete Permanently"
                            onClick={() => handlePermanentDelete(o.id, o.order_number)}
                          >
                            <i className="fas fa-trash-alt"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      <div className="dashboard-card p-0 overflow-hidden mt-4">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 p-3 border-bottom" style={{ borderColor: 'var(--border)' }}>
          <div>
            <h5 className="fw-bold mb-0">Other Deleted Records <span className="badge bg-light text-dark border rounded-pill">{archivedItems.length}</span></h5>
            <small className="text-muted">Products, categories, coupons, customers, pages, and support tickets.</small>
          </div>
          {selectedArchivedIds.length > 0 && (
            <div className="d-flex gap-2 flex-wrap">
              <button type="button" className="btn btn-sm btn-success" onClick={() => handleArchivedBulkAction('bulk_restore_trash_items')}>
                <i className="fas fa-undo-alt me-1" /> Restore Selected
              </button>
              <button type="button" className="btn btn-sm btn-danger" onClick={() => handleArchivedBulkAction('bulk_permanent_delete_trash_items')}>
                <i className="fas fa-trash-alt me-1" /> Delete Permanently
              </button>
            </div>
          )}
        </div>
        <div className="table-responsive">
          <table className="table admin-table align-middle mb-0">
            <thead>
              <tr>
                <th style={{ width: 40 }}>
                  <input
                    className="form-check-input"
                    type="checkbox"
                    aria-label="Select all other deleted records"
                    checked={archivedItems.length > 0 && selectedArchivedIds.length === archivedItems.length}
                    onChange={event => setSelectedArchivedIds(event.target.checked ? archivedItems.map(item => item.id) : [])}
                  />
                </th>
                <th>Type</th>
                <th>Identifier</th>
                <th>Title</th>
                <th>Summary</th>
                <th>Date Deleted</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr><td colSpan={7} className="text-center py-4"><span className="spinner-border spinner-border-sm text-primary" role="status" /></td></tr>
              ) : archivedItems.length === 0 ? (
                <tr><td colSpan={7} className="text-center text-muted py-4">No other deleted records in Trash.</td></tr>
              ) : archivedItems.map(item => (
                <tr key={`${item.item_type}-${item.id}`} className={selectedArchivedIds.includes(item.id) ? 'table-active' : ''}>
                  <td>
                    <input
                      className="form-check-input"
                      type="checkbox"
                      aria-label={`Select ${item.item_title || item.item_type}`}
                      checked={selectedArchivedIds.includes(item.id)}
                      onChange={() => setSelectedArchivedIds(current => current.includes(item.id)
                        ? current.filter(id => id !== item.id)
                        : [...current, item.id])}
                    />
                  </td>
                  <td><span className="badge bg-secondary text-uppercase">{item.item_type.replace(/_/g, ' ')}</span></td>
                  <td className="text-muted font-monospace">{item.item_identifier || `#${item.item_id}`}</td>
                  <td className="fw-semibold">{item.item_title || '—'}</td>
                  <td className="small text-muted">{item.item_summary || '—'}</td>
                  <td className="small text-muted">{new Date(item.deleted_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}</td>
                  <td className="text-end">
                    <div className="d-flex justify-content-end gap-1">
                      <button type="button" className="btn btn-sm btn-outline-success" title="Restore item" onClick={() => restoreArchivedItem(item)}>
                        <i className="fas fa-undo-alt" />
                      </button>
                      <button type="button" className="btn btn-sm btn-outline-danger" title="Delete permanently" onClick={() => permanentlyDeleteArchivedItem(item)}>
                        <i className="fas fa-trash-alt" />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* VIEW ORDER MODAL */}
      {viewOrder && (
        <div
          className="modal d-block"
          style={{ background: 'rgba(0,0,0,0.5)', zIndex: 1060 }}
          onClick={() => setViewOrder(null)}
        >
          <div
            className="modal-dialog modal-lg modal-dialog-centered"
            onClick={(e) => e.stopPropagation()}
          >
            <div
              className="modal-content border-0 shadow-lg"
              style={{
                background: 'var(--card)',
                color: 'var(--text)',
                borderRadius: '14px',
              }}
            >
              <div className="modal-header border-0 pb-0 p-4">
                <h5 className="modal-title fw-bold fs-4">
                  <i className="fas fa-file-invoice me-2 text-primary"></i>
                  Order Details:{' '}
                  <span className="text-primary font-monospace">
                    {viewOrder.order_number || `#${viewOrder.id}`}
                  </span>
                </h5>
                <button
                  type="button"
                  className="btn-close"
                  onClick={() => setViewOrder(null)}
                ></button>
              </div>

              <div className="modal-body p-4">
                {/* SUMMARY ROW */}
                <div
                  className="row mb-4 rounded p-3 mx-0"
                  style={{
                    background: 'var(--bg2)',
                    border: '1px solid var(--border)',
                  }}
                >
                  <div className="col-12 col-md-6 mb-3 mb-md-0">
                    <h6
                      className="text-uppercase text-muted fw-bold mb-2"
                      style={{ fontSize: '0.75rem', letterSpacing: '1px' }}
                    >
                      Customer Information
                    </h6>
                    <div className="d-flex align-items-center mb-1">
                      <i className="fas fa-user text-primary me-2" style={{ width: '16px' }}></i>
                      <strong>{viewOrder.customer_name || 'Guest'}</strong>
                    </div>
                    <div className="d-flex align-items-center mb-1 text-muted">
                      <i className="fas fa-envelope me-2" style={{ width: '16px' }}></i>
                      <span>{viewOrder.customer_email || 'N/A'}</span>
                    </div>
                    <div className="d-flex align-items-center text-muted">
                      <i className="fas fa-phone me-2" style={{ width: '16px' }}></i>
                      <span>{viewOrder.customer_phone || 'N/A'}</span>
                    </div>
                  </div>

                  <div className="col-12 col-md-6 text-md-end">
                    <h6
                      className="text-uppercase text-muted fw-bold mb-2"
                      style={{ fontSize: '0.75rem', letterSpacing: '1px' }}
                    >
                      Order Summary
                    </h6>
                    <div className="fs-4 fw-bold text-primary mb-1">
                      {viewOrder.total_amount?.toLocaleString()} RWF
                    </div>
                    <div className="mb-1">
                      <span className={`badge ${getStatusBadgeClass(viewOrder.status)} px-3 py-1`}>
                        {viewOrder.status}
                      </span>
                    </div>
                    <div className="text-muted small">
                      <i className="far fa-calendar-alt me-1"></i> Placed:{' '}
                      {viewOrder.created_at ? new Date(viewOrder.created_at).toLocaleString() : 'N/A'}
                    </div>
                    <div className="text-danger small mt-1">
                      <i className="fas fa-trash-alt me-1"></i> Deleted:{' '}
                      {viewOrder.deleted_at ? new Date(viewOrder.deleted_at).toLocaleString() : 'Recently'}
                    </div>
                  </div>
                </div>

                {/* DESTINATION */}
                <div
                  className="card border-0 mb-4 shadow-sm"
                  style={{ background: 'var(--bg2)', border: '1px solid var(--border)' }}
                >
                  <div className="card-body p-3">
                    <h6
                      className="card-title text-uppercase text-primary fw-bold mb-2"
                      style={{ fontSize: '0.8rem', letterSpacing: '1px' }}
                    >
                      <i className="fas fa-shipping-fast me-2"></i>
                      Delivery Destination
                    </h6>
                    <div style={{ fontSize: '0.92rem', lineHeight: 1.6 }}>
                      <div className="mb-1">
                        <strong>{viewOrder.customer_name}</strong>
                      </div>
                      <div>
                        {viewOrder.shipping_address && <span>{viewOrder.shipping_address}<br /></span>}
                        {viewOrder.shipping_gate && (
                          <span>
                            <b>Street / Gate:</b> {viewOrder.shipping_gate}<br />
                          </span>
                        )}
                        <span>
                          {[
                            viewOrder.shipping_village,
                            viewOrder.shipping_cell,
                            viewOrder.shipping_sector,
                            viewOrder.shipping_district,
                            viewOrder.shipping_province,
                          ]
                            .filter(Boolean)
                            .join(', ') || 'Rwanda'}
                        </span>
                      </div>
                      <div className="mt-2 text-muted">
                        <i className="fas fa-truck me-1"></i> Method:{' '}
                        <strong>{viewOrder.shipping_method || 'Standard Delivery'}</strong>
                        {' &bull; '}
                        Payment: <strong>{viewOrder.payment_method || 'Cash on Delivery'}</strong>
                      </div>
                    </div>
                  </div>
                </div>

                {/* ITEMS */}
                <h6
                  className="text-uppercase text-primary fw-bold mb-3"
                  style={{ fontSize: '0.8rem', letterSpacing: '1px' }}
                >
                  <i className="fas fa-box-open me-2"></i>Ordered Items
                </h6>
                <div className="table-responsive border rounded">
                  <table className="table align-middle mb-0">
                    <thead style={{ background: 'var(--bg2)' }}>
                      <tr>
                        <th>#</th>
                        <th>Product</th>
                        <th>Price</th>
                        <th>Qty</th>
                        <th className="text-end">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {viewOrder.items && viewOrder.items.length > 0 ? (
                        viewOrder.items.map((item, idx) => {
                          const sub = Number(item.price) * Number(item.quantity);
                          const img = item.image
                            ? item.image.startsWith('http') || item.image.startsWith('/uploads')
                              ? item.image
                              : `/uploads/${item.image}`
                            : '/uploads/default_product.jpg';

                          return (
                            <tr key={idx}>
                              <td className="text-muted fw-bold">({idx + 1})</td>
                              <td>
                                <div className="d-flex align-items-center">
                                  <img
                                    src={img}
                                    alt={item.product_name || item.name || 'Product'}
                                    className="rounded me-3 shadow-sm"
                                    style={{ width: '45px', height: '45px', objectFit: 'cover' }}
                                    onError={(e: any) => {
                                      e.target.src = '/uploads/Logo.png';
                                    }}
                                  />
                                  <div>
                                    <div className="fw-bold">
                                      {item.product_name || item.name || 'Product Item'}
                                    </div>
                                    {(item.color || item.size) && (
                                      <small className="text-muted">
                                        {item.color && <span>Color: <strong>{item.color}</strong></span>}
                                        {item.color && item.size && ' • '}
                                        {item.size && <span>Size: <strong>{item.size}</strong></span>}
                                      </small>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td className="text-muted">{Number(item.price).toLocaleString()} RWF</td>
                              <td>
                                <span className="badge bg-light text-dark border px-2 py-1">
                                  {item.quantity}
                                </span>
                              </td>
                              <td className="text-end fw-bold" style={{ color: 'var(--primary)' }}>
                                {sub.toLocaleString()} RWF
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={5} className="text-center text-muted py-3">
                            No individual items recorded for this order.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>

              <div className="modal-footer border-0 p-4 pt-0">
                <button
                  type="button"
                  onClick={() => handleRestore(viewOrder.id, viewOrder.order_number)}
                  className="btn btn-success px-4 me-auto shadow-sm"
                >
                  <i className="fas fa-undo-alt me-1"></i> Restore This Order
                </button>
                <button
                  type="button"
                  className="btn btn-secondary rounded-pill px-4"
                  onClick={() => setViewOrder(null)}
                >
                  Close
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
