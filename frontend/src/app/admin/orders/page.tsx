'use client';

import React, { useState, useEffect, Suspense } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Order, OrderStatus, Rider } from '@/types';
import Swal from 'sweetalert2';
import ActionMenu from '@/components/admin/ActionMenu';
import { AdminPagination, usePagination } from '@/components/admin/AdminPagination';

function AdminOrdersContent() {
  const searchParams = useSearchParams();
  const statusParam = searchParams.get('status');
  const idParam = searchParams.get('id');

  const [orders, setOrders] = useState<Order[]>([]);
  const [riders, setRiders] = useState<Rider[]>([]);
  const [trashOrderCount, setTrashOrderCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>(statusParam ? statusParam.toLowerCase() : 'all');
  const [search, setSearch] = useState('');
  const [selectedIds, setSelectedIds] = useState<number[]>([]);
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);
  const [orderSettings, setOrderSettings] = useState({
    store_order_status: 'enable',
    store_order_delay_hours: '12',
    store_order_message: 'Ordering is temporarily disabled.',
    store_order_problem_faced: '',
    global_delivery_days: '0',
    auto_cancel_unit: 'days',
  });
  const [savingOrderSettings, setSavingOrderSettings] = useState(false);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ordersRes, ridersRes, settingsRes, trashRes] = await Promise.all([
        fetch('/api/orders', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/riders', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/admin/settings', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/admin/trash', { credentials: 'include', cache: 'no-store' }),
      ]);
      const oData = await ordersRes.json().catch(() => null);
      const rData = await ridersRes.json().catch(() => null);
      const sData = await settingsRes.json().catch(() => null);
      const tData = await trashRes.json().catch(() => null);

      if (oData?.orders) {
        setOrders(oData.orders);
        if (idParam) {
          const target = oData.orders.find((o: Order) => o.id === Number(idParam));
          if (target) setSelectedOrder(target);
        }
      }
      if (ridersRes.ok && Array.isArray(rData?.riders)) {
        setRiders(rData.riders);
      } else {
        // Retry once cleanly in case of a brief serverless pooler hiccup
        const retryRes = await fetch('/api/riders', { credentials: 'include', cache: 'no-store' }).catch(() => null);
        const retryData = retryRes ? await retryRes.json().catch(() => null) : null;
        if (retryRes?.ok && Array.isArray(retryData?.riders)) {
          setRiders(retryData.riders);
        }
      }
      if (tData && Array.isArray(tData.items)) setTrashOrderCount(tData.items.length);
      if (sData?.status === 'success' && sData.settings) {
        setOrderSettings(prev => ({
          store_order_status: sData.settings.store_order_status || prev.store_order_status,
          store_order_delay_hours: String(sData.settings.store_order_delay_hours ?? prev.store_order_delay_hours),
          store_order_message: sData.settings.store_order_message || prev.store_order_message,
          store_order_problem_faced: sData.settings.store_order_problem_faced || '',
          global_delivery_days: String(sData.settings.global_delivery_days ?? prev.global_delivery_days),
          auto_cancel_unit: sData.settings.auto_cancel_unit || prev.auto_cancel_unit,
        }));
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadData();
  }, []);

  useEffect(() => {
    if (statusParam) setActiveTab(statusParam.toLowerCase());
  }, [statusParam]);

  useEffect(() => {
    if (idParam && orders.length > 0) {
      const target = orders.find(o => o.id === Number(idParam));
      if (target) setSelectedOrder(target);
    }
  }, [idParam, orders]);

  const handleSaveOrderSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingOrderSettings(true);
    try {
      const res = await fetch('/api/admin/settings', {
        method: 'PUT',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderSettings),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') throw new Error(data.message || 'Failed to save order settings');
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Global order settings saved', timer: 1600, showConfirmButton: false });
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to save settings.', 'error');
    } finally {
      setSavingOrderSettings(false);
    }
  };

  const handleStatusChange = async (orderId: number, newStatus: OrderStatus) => {
    let reason: string | undefined;
    if (newStatus === 'Cancelled' || newStatus === 'Failed' || newStatus === 'Declined') {
      const placeholder =
        newStatus === 'Cancelled'
          ? 'e.g. Customer requested cancellation or item out of stock...'
          : newStatus === 'Failed'
            ? 'e.g. Customer unreachable, wrong address, delivery issue...'
            : 'e.g. Payment rejected, suspicious order, unable to fulfill...';
      const promptRes = await Swal.fire({
        title: `Mark Order as ${newStatus}?`,
        text: `Please enter the reason why this order is being marked as ${newStatus}.`,
        input: 'textarea',
        inputPlaceholder: placeholder,
        inputAttributes: {
          'aria-label': `Reason for ${newStatus}`,
          maxlength: '500',
          rows: '3',
        },
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#dc2626',
        confirmButtonText: `Confirm ${newStatus}`,
        cancelButtonText: 'Keep Current Status',
        reverseButtons: true,
        inputValidator: (value) => {
          if (!value || !value.trim()) {
            return `Please enter a reason for setting status to ${newStatus}.`;
          }
          return null;
        },
      });
      if (!promptRes.isConfirmed) return;
      reason = String(promptRes.value || '').trim();
    }

    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(reason ? { status: newStatus, reason } : { status: newStatus }),
      });
      const data = await res.json();
      if (res.ok && data.status === 'success') {
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Status changed to ${newStatus}`, timer: 1600, showConfirmButton: false });
        void loadData();
      } else {
        Swal.fire('Error', data?.message || 'Failed to update order status', 'error');
      }
    } catch {
      Swal.fire('Error', 'Failed to update order status', 'error');
    }
  };

  const handleAssignRider = async (orderId: number, riderId: number) => {
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rider_id: riderId || null }),
      });
      const data = await res.json().catch(() => null);
      if (res.ok && data?.status === 'success') {
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: riderId ? 'Courier dispatched!' : 'Rider unassigned', timer: 1600, showConfirmButton: false });
        void loadData();
      } else {
        Swal.fire('Error', data?.message || 'Failed to assign rider.', 'error');
      }
    } catch {
      Swal.fire('Error', 'Failed to assign rider', 'error');
    }
  };

  const handleDelete = async (order: Order) => {
    const res = await Swal.fire({
      title: 'Move Order to Trash?',
      text: `Send order ${order.order_number} to trash?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Yes, trash order',
    });
    if (!res.isConfirmed) return;
    try {
      const delRes = await fetch(`/api/orders/${order.id}`, { method: 'DELETE', credentials: 'include' });
      const d = await delRes.json();
      if (d.status === 'success') {
        Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Moved to Trash', timer: 1300, showConfirmButton: false });
        void loadData();
      }
    } catch {
      Swal.fire('Error', 'Could not delete order', 'error');
    }
  };

  const handleBulkTrash = async () => {
    if (!selectedIds.length) return;
    const res = await Swal.fire({
      title: `Move ${selectedIds.length} order(s) to Trash?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Move to Trash',
    });
    if (!res.isConfirmed) return;
    await Promise.all(selectedIds.map(id => fetch(`/api/orders/${id}`, { method: 'DELETE', credentials: 'include' })));
    setSelectedIds([]);
    Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Orders moved to Trash', timer: 1400, showConfirmButton: false });
    void loadData();
  };

  const filteredOrders = orders.filter((o) => {
    const matchesTab = activeTab === 'all' || o.status.toLowerCase() === activeTab.toLowerCase();
    const q = search.trim().toLowerCase();
    const matchesSearch =
      !q ||
      o.order_number.toLowerCase().includes(q) ||
      (o.customer_name || '').toLowerCase().includes(q) ||
      (o.customer_phone || '').toLowerCase().includes(q);
    return matchesTab && matchesSearch;
  });

  const ordersPager = usePagination(filteredOrders, 12);

  const totalRevenue = orders
    .filter((o) => (o.status || '').toLowerCase() !== 'cancelled')
    .reduce((sum, o) => sum + Number(o.total_amount || 0), 0);

  // Month-over-month revenue comparison badge (matches screenshot)
  const monthDelta = (() => {
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();
    const prevDate = new Date(curYear, curMonth - 1, 1);
    const prevMonth = prevDate.getMonth();
    const prevYear = prevDate.getFullYear();
    let curSum = 0;
    let prevSum = 0;
    orders.forEach(o => {
      if ((o.status || '').toLowerCase() === 'cancelled') return;
      const d = new Date(o.created_at);
      if (d.getFullYear() === curYear && d.getMonth() === curMonth) curSum += Number(o.total_amount || 0);
      else if (d.getFullYear() === prevYear && d.getMonth() === prevMonth) prevSum += Number(o.total_amount || 0);
    });
    if (prevSum <= 0) return null;
    return ((curSum - prevSum) / prevSum) * 100;
  })();

  const statusCounts = orders.reduce<Record<string, number>>((acc, o) => {
    const key = (o.status || '').toLowerCase();
    acc[key] = (acc[key] || 0) + 1;
    return acc;
  }, {});

  const statusPillClass = (status: string) => {
    switch ((status || '').toLowerCase()) {
      case 'pending': return 'ord-pill is-pending';
      case 'processing': return 'ord-pill is-processing';
      case 'shipped': return 'ord-pill is-shipped';
      case 'delivery requested': return 'ord-pill is-delivery';
      case 'delivered': return 'ord-pill is-delivered';
      case 'cancelled':
      case 'declined':
      case 'failed': return 'ord-pill is-cancelled';
      default: return 'ord-pill is-default';
    }
  };

  const allChecked = filteredOrders.length > 0 && selectedIds.length === filteredOrders.length;

  return (
    <div>
      {/* Top Action Row (1:1 from screenshot) */}
      <div className="d-flex flex-wrap justify-content-end align-items-center gap-2 mb-3">
        <Link href="/admin/orders" className="btn btn-sm btn-primary d-inline-flex align-items-center gap-2 fw-semibold px-3" style={{ borderRadius: '8px' }}>
          <i className="fas fa-shopping-cart"></i>
          <span>Active Orders</span>
          <span className="badge bg-white text-primary rounded-pill" style={{ fontSize: '0.68rem' }}>{orders.length}</span>
        </Link>
        <Link href="/admin/trash" className="btn btn-sm btn-outline-secondary d-inline-flex align-items-center gap-2 fw-semibold px-3" style={{ borderRadius: '8px', background: 'var(--card)' }}>
          <i className="fas fa-trash-alt"></i>
          <span>Trash (Deleted)</span>
          <span className="badge rounded-pill" style={{ background: '#475569', color: '#fff', fontSize: '0.68rem' }}>{trashOrderCount}</span>
        </Link>
      </div>

      {/* 2 Executive KPI Cards (1:1 from screenshot) */}
      <div className="row g-3 mb-3">
        <div className="col-md-6">
          <div className="ord-kpi-card">
            <div className="inv-kpi-icon bg-primary bg-opacity-10 text-primary">
              <i className="fas fa-shopping-bag"></i>
            </div>
            <div>
              <div className="ord-kpi-label">Total Orders Placed</div>
              <div className="ord-kpi-value">{orders.length.toLocaleString()}</div>
            </div>
          </div>
        </div>
        <div className="col-md-6">
          <div className="ord-kpi-card">
            <div className="inv-kpi-icon bg-success bg-opacity-10 text-success">
              <i className="fas fa-chart-line"></i>
            </div>
            <div>
              <div className="ord-kpi-label">Total Revenue</div>
              <div className="d-flex align-items-baseline flex-wrap gap-2">
                <span className="ord-kpi-value">{totalRevenue.toLocaleString()} RFW</span>
                {monthDelta !== null && (
                  <span className={`small fw-bold ${monthDelta >= 0 ? 'text-success' : 'text-danger'}`} style={{ fontSize: '0.73rem' }}>
                    <i className={`fas ${monthDelta >= 0 ? 'fa-arrow-up' : 'fa-arrow-down'} me-1`}></i>
                    {Math.abs(monthDelta).toFixed(1)}% <span className="text-muted fw-normal">vs last month</span>
                  </span>
                )}
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Global Order Control (1:1 from screenshot) */}
      <div className="admin-card p-3 px-4 mb-3" style={{ borderLeft: '4px solid #2563eb', borderRadius: '12px' }}>
        <div className="fw-bold mb-3 d-flex align-items-center gap-2" style={{ color: '#2563eb', fontSize: '0.88rem' }}>
          <i className="fas fa-cogs"></i>
          <span>Global Order Control</span>
        </div>
        <form onSubmit={handleSaveOrderSettings} className="row g-3 align-items-start">
          <div className="col-12 col-md-4 col-lg-3">
            <label className="form-label fw-bold mb-1 d-block" style={{ fontSize: '0.76rem', lineHeight: '1.3' }}>Store Order Status</label>
            <select
              className="form-select"
              style={{ height: '38px' }}
              value={orderSettings.store_order_status}
              onChange={(e) => setOrderSettings(prev => ({ ...prev, store_order_status: e.target.value }))}
            >
              <option value="enable">Enable (Normal)</option>
              <option value="disable">Disable Ordering</option>
              <option value="schedule">Auto Follow Schedule</option>
            </select>
          </div>

          {orderSettings.store_order_status === 'schedule' && (
            <div className="col-12 col-md-3 col-lg-2">
              <label className="form-label fw-bold mb-1 d-block" style={{ fontSize: '0.76rem', lineHeight: '1.3' }}>Wait Period (Hours)</label>
              <input
                type="number"
                min="1"
                className="form-control"
                style={{ height: '38px' }}
                value={orderSettings.store_order_delay_hours}
                onChange={(e) => setOrderSettings(prev => ({ ...prev, store_order_delay_hours: e.target.value }))}
                required
              />
            </div>
          )}

          {orderSettings.store_order_status !== 'enable' && (
            <>
              <div className="col-12 col-md-4 col-lg-3">
                <label className="form-label fw-bold mb-1 d-block" style={{ fontSize: '0.76rem', lineHeight: '1.3' }}>Message to User</label>
                <input
                  type="text"
                  className="form-control"
                  style={{ height: '38px' }}
                  value={orderSettings.store_order_message}
                  onChange={(e) => setOrderSettings(prev => ({ ...prev, store_order_message: e.target.value }))}
                  required
                />
              </div>
              <div className="col-12 col-md-4 col-lg-2">
                <label className="form-label fw-bold mb-1 d-block" style={{ fontSize: '0.76rem', lineHeight: '1.3' }}>Admin Note</label>
                <input
                  type="text"
                  className="form-control"
                  style={{ height: '38px' }}
                  value={orderSettings.store_order_problem_faced}
                  onChange={(e) => setOrderSettings(prev => ({ ...prev, store_order_problem_faced: e.target.value }))}
                />
              </div>
            </>
          )}

          <div className="col-12 col-md-5 col-lg-3">
            <label className="form-label fw-bold mb-1 d-block" style={{ fontSize: '0.76rem', lineHeight: '1.3' }}>Auto Cancel Order Time</label>
            <div className="d-flex">
              <input
                type="number"
                min="0"
                className="form-control"
                style={{ borderTopRightRadius: 0, borderBottomRightRadius: 0, maxWidth: '120px', height: '38px' }}
                value={orderSettings.global_delivery_days}
                onChange={(e) => setOrderSettings(prev => ({ ...prev, global_delivery_days: e.target.value }))}
                placeholder="0"
              />
              <select
                className="form-select"
                style={{ borderTopLeftRadius: 0, borderBottomLeftRadius: 0, borderLeft: 0, maxWidth: '105px', height: '38px' }}
                value={orderSettings.auto_cancel_unit}
                onChange={(e) => setOrderSettings(prev => ({ ...prev, auto_cancel_unit: e.target.value }))}
              >
                <option value="minutes">Mins</option>
                <option value="hours">Hours</option>
                <option value="days">Days</option>
              </select>
            </div>
            <small className="text-muted d-block mt-1" style={{ fontSize: '0.68rem' }}>
              Pending orders cancel after this time
            </small>
          </div>

          <div className="col-12 col-md-3 col-lg-auto ms-lg-auto">
            <label className="form-label fw-bold mb-1 d-none d-md-block invisible" aria-hidden="true" style={{ fontSize: '0.76rem', lineHeight: '1.3' }}>&nbsp;</label>
            <button
              type="submit"
              disabled={savingOrderSettings}
              className="btn btn-sm btn-primary fw-bold px-4 d-inline-flex align-items-center justify-content-center"
              style={{ borderRadius: '8px', height: '38px' }}
            >
              <i className="fas fa-save me-1"></i> {savingOrderSettings ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </div>

      {/* Compact Status Dropdown + Search Toolbar (1:1 from screenshot) */}
      <div className="ord-filter-bar mb-3">
        <div style={{ minWidth: '210px' }}>
          <div className="text-muted text-uppercase fw-bold mb-1" style={{ fontSize: '0.63rem', letterSpacing: '0.05em' }}>
            Order Status
          </div>
          <select
            className="form-select"
            value={activeTab}
            onChange={(e) => setActiveTab(e.target.value)}
            aria-label="Filter orders by status"
          >
            <option value="all">All Orders ({orders.length})</option>
            <option value="pending">Pending ({statusCounts['pending'] || 0})</option>
            <option value="processing">Processing ({statusCounts['processing'] || 0})</option>
            <option value="shipped">Shipped ({statusCounts['shipped'] || 0})</option>
            <option value="delivery requested">Delivery Req. ({statusCounts['delivery requested'] || 0})</option>
            <option value="delivered">Delivered ({statusCounts['delivered'] || 0})</option>
            <option value="cancelled">Cancelled ({(statusCounts['cancelled'] || 0) + (statusCounts['auto-cancelled'] || 0)})</option>
            <option value="declined">Declined ({statusCounts['declined'] || 0})</option>
            <option value="failed">Failed ({statusCounts['failed'] || 0})</option>
          </select>
        </div>

        <div className="inv-search-wrap" style={{ maxWidth: '260px' }}>
          <i className="fas fa-search inv-search-icon" aria-hidden="true"></i>
          <input
            type="search"
            className="inv-search-input"
            placeholder="Search orders in list..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {selectedIds.length > 0 && (
        <div className="bulk-action-bar d-flex align-items-center justify-content-between p-2 px-3 mb-3 rounded-3 shadow-sm">
          <span className="fw-bold small">{selectedIds.length} order(s) selected</span>
          <button type="button" className="btn btn-sm btn-danger rounded-pill px-3" onClick={() => void handleBulkTrash()}>
            <i className="fas fa-trash-alt me-1"></i> Move Selected to Trash
          </button>
        </div>
      )}

      {/* ORDERS TABLE (1:1 from screenshot) */}
      <div className="admin-card admin-table-card p-0 overflow-hidden">
        <div className="table-responsive">
          <table className="table admin-table align-middle mb-0">
            <thead>
              <tr>
                <th style={{ width: '38px' }}>
                  <input
                    type="checkbox"
                    className="form-check-input"
                    checked={allChecked}
                    onChange={(e) => setSelectedIds(e.target.checked ? filteredOrders.map(o => o.id) : [])}
                    aria-label="Select all orders"
                  />
                </th>
                <th style={{ width: '48px' }}>No</th>
                <th>Order ID</th>
                <th>Customer</th>
                <th>Total</th>
                <th>Status</th>
                <th>Rider</th>
                <th>Date</th>
                <th style={{ width: '175px' }}>Action</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={9} className="text-center py-5 text-muted">
                    <div className="spinner-border spinner-border-sm text-primary me-2" role="status"></div>
                    Loading orders...
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={9} className="text-center py-5 text-muted">
                    <i className="fas fa-inbox fa-2x mb-2 d-block opacity-50"></i>
                    <p className="mb-0">No matching orders found.</p>
                  </td>
                </tr>
              ) : (
                ordersPager.paginatedItems.map((order, idx) => {
                  const rowNum = ordersPager.startIndex + idx + 1;
                  return (
                    <tr key={order.id}>
                      <td>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={selectedIds.includes(order.id)}
                          onChange={() =>
                            setSelectedIds(prev => (prev.includes(order.id) ? prev.filter(x => x !== order.id) : [...prev, order.id]))
                          }
                        />
                      </td>
                      <td className="text-muted">{rowNum}</td>
                      <td>
                        <button
                          type="button"
                          className="ord-id-pill"
                          onClick={() => setSelectedOrder(order)}
                          title="Inspect order details"
                        >
                          <span>{order.order_number}</span>
                          <i className="fas fa-search"></i>
                        </button>
                      </td>
                      <td>
                        <div className="fw-bold" style={{ color: 'var(--text)' }}>{order.customer_name}</div>
                      </td>
                      <td className="fw-bold text-primary text-nowrap">
                        {Number(order.total_amount || 0).toLocaleString()} RFW
                      </td>
                      <td>
                        <span className={statusPillClass(order.status)}>{order.status}</span>
                      </td>
                      <td>
                        <select
                          className="form-select"
                          style={{ minWidth: '122px', height: '31px', minHeight: '31px', fontSize: '0.73rem' }}
                          value={order.rider_id || ''}
                          onChange={(e) => void handleAssignRider(order.id, Number(e.target.value))}
                        >
                          <option value="">Unassigned</option>
                          {riders.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.first_name} {r.last_name}
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="text-nowrap" style={{ color: 'var(--text2)' }}>
                        {new Date(order.created_at).toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })}
                      </td>
                      <td>
                        <div className="d-flex align-items-center gap-1">
                          <select
                            className="form-select"
                            style={{ minWidth: '108px', height: '31px', minHeight: '31px', fontSize: '0.73rem' }}
                            value={order.status}
                            onChange={(e) => void handleStatusChange(order.id, e.target.value as OrderStatus)}
                          >
                            <option value="Pending">Pending</option>
                            <option value="Processing">Processing</option>
                            <option value="Shipped">Shipped</option>
                            <option value="Delivery Requested">Delivery Req.</option>
                            <option value="Delivered">Delivered</option>
                            <option value="Cancelled">Cancelled</option>
                            <option value="Declined">Declined</option>
                            <option value="Failed">Failed</option>
                          </select>
                          <ActionMenu
                            items={[
                              {
                                label: 'View Details',
                                icon: 'fas fa-eye',
                                iconClass: 'text-primary',
                                onClick: () => setSelectedOrder(order),
                              },
                              {
                                label: 'Print Invoice',
                                icon: 'fas fa-print',
                                iconClass: 'text-info',
                                href: `/print-order/${encodeURIComponent(order.order_number)}`,
                                external: true,
                              },
                              {
                                label: 'Move to Trash',
                                icon: 'fas fa-trash-alt',
                                iconClass: 'text-danger',
                                className: 'text-danger',
                                dividerBefore: true,
                                onClick: () => void handleDelete(order),
                              },
                            ]}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
        <AdminPagination
          page={ordersPager.page}
          pageSize={ordersPager.pageSize}
          totalItems={ordersPager.totalItems}
          onPageChange={ordersPager.setPage}
          onPageSizeChange={ordersPager.setPageSize}
        />
      </div>

      {/* INSPECT ORDER MODAL */}
      {selectedOrder && (
        <div className="modal d-block" style={{ background: 'rgba(15,23,42,0.52)', zIndex: 1055 }} onClick={() => setSelectedOrder(null)}>
          <div className="modal-dialog modal-lg modal-dialog-centered" onClick={(e) => e.stopPropagation()}>
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '14px', background: 'var(--card)', color: 'var(--text)' }}>
              <div className="modal-header border-bottom p-3">
                <h5 className="modal-title fw-bold" style={{ color: 'var(--primary)' }}>
                  Order Details: #{selectedOrder.order_number}
                </h5>
                <button type="button" className="btn-close" onClick={() => setSelectedOrder(null)}></button>
              </div>
              <div className="modal-body p-4">
                <div className="row g-3 mb-4">
                  <div className="col-md-6">
                    <div className="p-3 rounded border" style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}>
                      <h6 className="fw-bold mb-2 text-primary">Customer &amp; Delivery</h6>
                      <div className="small mb-1"><strong>Name:</strong> {selectedOrder.customer_name}</div>
                      <div className="small mb-1"><strong>Phone:</strong> {selectedOrder.customer_phone}</div>
                      {selectedOrder.customer_email && (
                        <div className="small mb-1"><strong>Email:</strong> {selectedOrder.customer_email}</div>
                      )}
                      <div className="small mb-1"><strong>Province:</strong> {selectedOrder.shipping_province || '—'}</div>
                      <div className="small mb-1"><strong>District:</strong> {selectedOrder.shipping_district || '—'}</div>
                      <div className="small mb-1"><strong>Sector:</strong> {selectedOrder.shipping_sector || '—'}</div>
                      {selectedOrder.shipping_cell && (
                        <div className="small mb-1"><strong>Cell:</strong> {selectedOrder.shipping_cell}</div>
                      )}
                      {selectedOrder.shipping_village && (
                        <div className="small mb-1"><strong>Village:</strong> {selectedOrder.shipping_village}</div>
                      )}
                      {selectedOrder.shipping_gate && (
                        <div className="small"><strong>Gate/Landmark:</strong> {selectedOrder.shipping_gate}</div>
                      )}
                    </div>
                  </div>
                  <div className="col-md-6">
                    {(() => {
                      const itemsSubtotal = (selectedOrder.items || []).reduce(
                        (sum, it) => sum + Number(it.price || 0) * Math.max(0, Number(it.quantity || 0)),
                        0
                      );
                      const totalAmount = Number(selectedOrder.total_amount ?? 0);
                      const storedFee = selectedOrder.delivery_fee ?? selectedOrder.shipping_fee;
                      const deliveryFee = storedFee !== undefined && storedFee !== null && Number.isFinite(Number(storedFee))
                        ? Math.max(0, Number(storedFee))
                        : totalAmount > itemsSubtotal
                          ? totalAmount - itemsSubtotal
                          : 0;
                      const storedDiscount = selectedOrder.discount_amount;
                      const discountAmount = storedDiscount !== undefined && storedDiscount !== null && Number.isFinite(Number(storedDiscount))
                        ? Math.max(0, Number(storedDiscount))
                        : Math.max(0, Math.round(itemsSubtotal + deliveryFee - totalAmount));
                      const displaySubtotal = Number(selectedOrder.subtotal || 0) > 0
                        ? Number(selectedOrder.subtotal)
                        : itemsSubtotal;
                      const finalTotal = Math.max(0, displaySubtotal - discountAmount) + deliveryFee;

                      return (
                        <div className="p-3 rounded border" style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}>
                          <h6 className="fw-bold mb-2 text-primary">Payment &amp; Summary</h6>
                          <div className="small mb-1"><strong>Payment:</strong> {selectedOrder.payment_method?.toUpperCase()}</div>
                          <div className="small mb-1"><strong>Subtotal:</strong> {displaySubtotal.toLocaleString()} RWF</div>
                          {discountAmount > 0 && (
                            <div className="small mb-1 text-success">
                              <strong>Discount{selectedOrder.coupon_code ? ` (${selectedOrder.coupon_code})` : ''}:</strong> -{discountAmount.toLocaleString()} RWF
                            </div>
                          )}
                          <div className="small mb-1"><strong>Delivery Fee:</strong> {deliveryFee.toLocaleString()} RWF</div>
                          <div className="small fw-bold text-primary h6 mb-0 mt-2">
                            Total: {(totalAmount > 0 ? totalAmount : finalTotal).toLocaleString()} RWF
                          </div>
                        </div>
                      );
                    })()}
                  </div>
                </div>

                {['Cancelled', 'Declined', 'Failed'].includes(selectedOrder.status) && selectedOrder.cancel_reason && (
                  <div className="alert alert-danger border-0 py-2 px-3 mb-4 small" style={{ borderRadius: '10px' }}>
                    <div className="fw-bold mb-1">
                      <i className="fas fa-exclamation-circle me-1"></i>
                      {selectedOrder.status} Reason
                      {selectedOrder.cancelled_by_name && (
                        <span className="fw-normal text-muted ms-2">
                          by {selectedOrder.cancelled_by_name}
                          {selectedOrder.cancelled_by_role ? ` (${selectedOrder.cancelled_by_role})` : ''}
                        </span>
                      )}
                      {selectedOrder.cancelled_at && (
                        <span className="fw-normal text-muted ms-2">
                          • {new Date(selectedOrder.cancelled_at).toLocaleString()}
                        </span>
                      )}
                    </div>
                    <div>{selectedOrder.cancel_reason}</div>
                  </div>
                )}

                <h6 className="fw-bold mb-2 text-primary">Purchased Items</h6>
                <div className="table-responsive border rounded" style={{ borderColor: 'var(--border)' }}>
                  <table className="table align-middle mb-0 small">
                    <thead>
                      <tr>
                        <th style={{ width: '40px' }}>#</th>
                        <th>Item</th>
                        <th>Price</th>
                        <th>Qty</th>
                        <th className="text-end">Subtotal</th>
                      </tr>
                    </thead>
                    <tbody>
                      {selectedOrder.items && selectedOrder.items.length > 0 ? (
                        selectedOrder.items.map((item, idx) => {
                          const imgSrc = item.image
                            ? item.image.startsWith('http') || item.image.startsWith('/uploads')
                              ? item.image
                              : `/uploads/${item.image}`
                            : '/uploads/default_product.jpg';
                          return (
                            <tr key={idx}>
                              <td className="text-muted fw-bold">({idx + 1})</td>
                              <td>
                                <div className="d-flex align-items-center gap-2">
                                  <img
                                    src={imgSrc}
                                    alt={item.product_name || item.name || 'Product'}
                                    className="rounded"
                                    style={{ width: '36px', height: '36px', objectFit: 'cover' }}
                                    onError={(e: any) => { e.currentTarget.src = '/uploads/default_product.jpg'; }}
                                  />
                                  <div>
                                    <div className="fw-semibold">{item.product_name || item.name || 'Product Item'}</div>
                                    {(item.color || item.size) && (
                                      <div className="text-muted" style={{ fontSize: '0.7rem' }}>
                                        {item.color && <span>Color: <strong>{item.color}</strong></span>}
                                        {item.color && item.size && ' • '}
                                        {item.size && <span>Size: <strong>{item.size}</strong></span>}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td>{Number(item.price).toLocaleString()} RWF</td>
                              <td><span className="badge bg-light text-dark border">x{item.quantity}</span></td>
                              <td className="text-end fw-bold text-primary">{(Number(item.price) * Number(item.quantity)).toLocaleString()} RWF</td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr><td colSpan={5} className="text-center text-muted py-3">No individual items found for this order.</td></tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="modal-footer p-3 border-top d-flex justify-content-between">
                <Link
                  href={`/print-order/${encodeURIComponent(selectedOrder.order_number)}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-sm btn-outline-primary"
                >
                  <i className="fas fa-print me-1"></i> Print Invoice
                </Link>
                <button type="button" className="btn btn-sm btn-secondary px-4" onClick={() => setSelectedOrder(null)}>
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

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<div className="p-4 text-center"><div className="spinner-border text-primary" role="status"></div></div>}>
      <AdminOrdersContent />
    </Suspense>
  );
}
