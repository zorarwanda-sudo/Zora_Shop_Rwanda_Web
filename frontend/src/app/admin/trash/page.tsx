'use client';

import React, { useState, useEffect, useMemo } from 'react';
import Link from 'next/link';
import Swal from 'sweetalert2';
import { Order } from '@/types';
import ActionMenu from '@/components/admin/ActionMenu';
import { AdminPagination, usePagination } from '@/components/admin/AdminPagination';

interface ArchivedItem {
  id: number;
  item_type: string;
  item_id: number;
  item_identifier?: string | null;
  item_title?: string | null;
  item_summary?: string | null;
  deleted_at: string;
}

const SECTION_META: Array<{ key: string; label: string; subtitle: string; icon: string; iconBg: string; iconColor: string; pillBg: string; pillColor: string }> = [
  { key: 'product', label: 'Products', subtitle: 'Deleted products', icon: 'fas fa-box', iconBg: 'rgba(37,99,235,0.1)', iconColor: '#2563eb', pillBg: '#dbeafe', pillColor: '#1d4ed8' },
  { key: 'category', label: 'Categories', subtitle: 'Deleted categories', icon: 'fas fa-tags', iconBg: 'rgba(13,148,136,0.1)', iconColor: '#0d9488', pillBg: '#ccfbf1', pillColor: '#0f766e' },
  { key: 'order', label: 'Orders', subtitle: 'Deleted orders', icon: 'fas fa-shopping-cart', iconBg: 'rgba(245,158,11,0.14)', iconColor: '#d97706', pillBg: '#fef3c7', pillColor: '#b45309' },
  { key: 'coupon', label: 'Discounts & Coupons', subtitle: 'Deleted coupons', icon: 'fas fa-ticket-alt', iconBg: 'rgba(124,58,237,0.1)', iconColor: '#7c3aed', pillBg: '#ede9fe', pillColor: '#6d28d9' },
  { key: 'support_ticket', label: 'Support Tickets', subtitle: 'Deleted support tickets', icon: 'fas fa-headset', iconBg: 'rgba(236,72,153,0.12)', iconColor: '#db2777', pillBg: '#fce7f3', pillColor: '#be185d' },
  { key: 'content_page', label: 'Content Pages', subtitle: 'Deleted content pages', icon: 'fas fa-file-alt', iconBg: 'rgba(99,102,241,0.1)', iconColor: '#4f46e5', pillBg: '#e0e7ff', pillColor: '#4338ca' },
  { key: 'rider', label: 'Riders', subtitle: 'Deleted riders', icon: 'fas fa-motorcycle', iconBg: 'rgba(16,185,129,0.12)', iconColor: '#059669', pillBg: '#d1fae5', pillColor: '#047857' },
  { key: 'staff', label: 'Staff Accounts', subtitle: 'Deleted staff accounts', icon: 'fas fa-user-shield', iconBg: 'rgba(71,85,105,0.12)', iconColor: '#334155', pillBg: '#e2e8f0', pillColor: '#334155' },
];

function pad2(n: number) {
  return String(n).padStart(2, '0');
}

function fmtShortDateTime(iso?: string | null) {
  if (!iso) return '—';
  const d = new Date(iso);
  return `${d.toLocaleDateString('en-US', { month: 'short', day: '2-digit', year: 'numeric' })} ${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
}

export default function AdminTrashPage() {
  const [items, setItems] = useState<Order[]>([]);
  const [archivedItems, setArchivedItems] = useState<ArchivedItem[]>([]);
  const [activeOrdersCount, setActiveOrdersCount] = useState<number>(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchTerm, setSearchTerm] = useState('');
  const [activeSection, setActiveSection] = useState<string>('all');
  const [selectedOrderIds, setSelectedOrderIds] = useState<number[]>([]);
  const [selectedArchivedIds, setSelectedArchivedIds] = useState<number[]>([]);
  const [viewOrder, setViewOrder] = useState<Order | null>(null);

  const loadTrash = async () => {
    setLoading(true);
    try {
      const [trashRes, statsRes] = await Promise.all([
        fetch('/api/admin/trash', { credentials: 'include', cache: 'no-store' }),
        fetch('/api/admin/stats', { credentials: 'include', cache: 'no-store' }),
      ]);
      const data = await trashRes.json().catch(() => null);
      const statsData = await statsRes.json().catch(() => null);
      if (!trashRes.ok || !data || data.status !== 'success') {
        throw new Error(data?.message || 'Unable to load deleted records.');
      }
      setItems(Array.isArray(data.items) ? data.items : []);
      setArchivedItems(Array.isArray(data.trashItems) ? data.trashItems : []);
      if (statsData?.stats?.totalOrders != null) {
        setActiveOrdersCount(Number(statsData.stats.totalOrders));
      }
      setError('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to load deleted records.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadTrash();
  }, []);

  const allTrashCount = items.length + archivedItems.length;

  const archivedCountsByType = useMemo(() => {
    const map: Record<string, number> = {};
    archivedItems.forEach(item => {
      map[item.item_type] = (map[item.item_type] || 0) + 1;
    });
    return map;
  }, [archivedItems]);

  const filteredOrders = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return items;
    return items.filter(o =>
      `${o.order_number || ''} ${o.customer_name || ''} ${o.customer_email || ''} ${o.customer_phone || ''} ${o.status || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [items, searchTerm]);

  const filteredArchived = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return archivedItems;
    return archivedItems.filter(i =>
      `${i.item_type} ${i.item_identifier || ''} ${i.item_title || ''} ${i.item_summary || ''}`
        .toLowerCase()
        .includes(q)
    );
  }, [archivedItems, searchTerm]);

  const orderPager = usePagination(filteredOrders, 12);
  const archivedPager = usePagination(
    useMemo(
      () =>
        activeSection === 'all' || activeSection === 'order'
          ? filteredArchived
          : filteredArchived.filter(i => i.item_type === activeSection),
      [filteredArchived, activeSection]
    ),
    12
  );

  // Actions
  const handleRestoreOrder = async (order: Order) => {
    const res = await fetch('/api/admin/trash', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'restore', id: order.id }),
    });
    const data = await res.json();
    if (res.ok && data.status === 'success') {
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: `Restored ${order.order_number}`, timer: 1400, showConfirmButton: false });
      setViewOrder(null);
      void loadTrash();
    } else {
      Swal.fire('Error', data.message || 'Could not restore order.', 'error');
    }
  };

  const handlePermanentDeleteOrder = async (order: Order) => {
    const c = await Swal.fire({
      title: 'Delete Order Permanently?',
      text: `${order.order_number} will be erased forever.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Delete Permanently',
    });
    if (!c.isConfirmed) return;
    const res = await fetch('/api/admin/trash', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'permanent_delete', id: order.id }),
    });
    if (res.ok) {
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Deleted forever', timer: 1300, showConfirmButton: false });
      setViewOrder(null);
      void loadTrash();
    }
  };

  const handleEmptyOrders = async () => {
    if (items.length === 0) return;
    const c = await Swal.fire({
      title: `Empty all ${items.length} deleted orders?`,
      text: 'This permanently deletes every trashed order.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Empty Orders',
    });
    if (!c.isConfirmed) return;
    const res = await fetch('/api/admin/trash', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'bulk_permanent_delete', ids: items.map(o => o.id) }),
    });
    if (res.ok) {
      setSelectedOrderIds([]);
      void loadTrash();
    }
  };

  const handleRestoreArchived = async (item: ArchivedItem) => {
    const res = await fetch('/api/admin/trash', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'restore_trash_item', id: item.id }),
    });
    const data = await res.json();
    if (res.ok && data.status === 'success') {
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Item restored', timer: 1400, showConfirmButton: false });
      void loadTrash();
    } else {
      Swal.fire('Error', data.message || 'Could not restore item.', 'error');
    }
  };

  const handleDeleteArchived = async (item: ArchivedItem) => {
    const c = await Swal.fire({
      title: 'Delete this item permanently?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Delete Permanently',
    });
    if (!c.isConfirmed) return;
    const res = await fetch('/api/admin/trash', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'permanent_delete_trash_item', id: item.id }),
    });
    if (res.ok) {
      void loadTrash();
    }
  };

  const handleEmptySection = async (sectionKey: string, label: string) => {
    const ids = archivedItems.filter(i => i.item_type === sectionKey).map(i => i.id);
    if (!ids.length) return;
    const c = await Swal.fire({
      title: `Empty all ${ids.length} ${label}?`,
      text: 'This cannot be undone.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: `Empty ${label}`,
    });
    if (!c.isConfirmed) return;
    const res = await fetch('/api/admin/trash', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'bulk_permanent_delete_trash_items', ids }),
    });
    if (res.ok) {
      setSelectedArchivedIds([]);
      void loadTrash();
    }
  };

  const handleEmptyAllTrash = async () => {
    if (allTrashCount === 0) return;
    const c = await Swal.fire({
      title: 'Permanently empty all Trash?',
      text: `Erase all ${allTrashCount} trashed records forever?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc2626',
      confirmButtonText: 'Empty All Trash',
    });
    if (!c.isConfirmed) return;
    const res = await fetch('/api/admin/trash', { method: 'DELETE', credentials: 'include' });
    if (res.ok) {
      setSelectedOrderIds([]);
      setSelectedArchivedIds([]);
      void loadTrash();
    }
  };

  // Extra archived types present in DB beyond our preset SECTION_META
  const allSectionEntries = useMemo(() => {
    const known = new Set(SECTION_META.map(s => s.key));
    const extras = Object.keys(archivedCountsByType)
      .filter(k => !known.has(k) && k !== 'order' && k !== 'delivery_method')
      .map(k => ({
        key: k,
        label: k.replace(/_/g, ' ').replace(/\b\w/g, ch => ch.toUpperCase()),
        subtitle: `Deleted ${k.replace(/_/g, ' ')}`,
        icon: 'fas fa-folder',
        iconBg: 'rgba(100,116,139,0.12)',
        iconColor: '#475569',
        pillBg: '#e2e8f0',
        pillColor: '#334155',
      }));
    return [...SECTION_META, ...extras];
  }, [archivedCountsByType]);

  const showOrdersCard =
    (activeSection === 'all' && filteredOrders.length > 0) || activeSection === 'order';

  const visibleArchivedSections = allSectionEntries.filter(sec => {
    if (sec.key === 'order') return false;
    const count = filteredArchived.filter(i => i.item_type === sec.key).length;
    if (activeSection === 'all') return count > 0;
    return activeSection === sec.key;
  });

  return (
    <div>
      {/* Top-Right Action Row (1:1 from screenshot) */}
      <div className="d-flex flex-wrap justify-content-end align-items-center gap-2 mb-3">
        <Link
          href="/admin/orders"
          className="btn btn-sm btn-outline-primary d-inline-flex align-items-center gap-2 fw-semibold px-3"
          style={{ borderRadius: '8px', background: 'var(--card)' }}
        >
          <i className="fas fa-shopping-cart"></i>
          <span>Active Orders</span>
          <span className="badge bg-primary text-white rounded-pill" style={{ fontSize: '0.68rem' }}>
            {activeOrdersCount}
          </span>
        </Link>
        <button
          type="button"
          disabled={allTrashCount === 0}
          onClick={() => void handleEmptyAllTrash()}
          className="btn btn-sm btn-danger d-inline-flex align-items-center gap-2 fw-bold px-3"
          style={{ borderRadius: '8px' }}
        >
          <i className="fas fa-broom"></i>
          <span>Empty All Trash ({allTrashCount})</span>
        </button>
      </div>

      {error && (
        <div className="alert alert-danger border-0 shadow-sm rounded-3 mb-3 py-2 px-3 small">
          <i className="fas fa-exclamation-circle me-2"></i>{error}
        </div>
      )}

      {/* Section Nav Pill Strip (1:1 from screenshot) */}
      <div className="trash-nav-card mb-3">
        <button
          type="button"
          onClick={() => setActiveSection('all')}
          className={`trash-nav-pill${activeSection === 'all' ? ' is-all-active' : ''}`}
        >
          <i className="fas fa-layer-group"></i>
          <span>All Sections</span>
          <span className="trash-nav-count">{allTrashCount}</span>
        </button>

        {allSectionEntries.map(sec => {
          const count = sec.key === 'order' ? items.length : (archivedCountsByType[sec.key] || 0);
          const isActive = activeSection === sec.key;
          return (
            <button
              key={sec.key}
              type="button"
              onClick={() => setActiveSection(sec.key)}
              className={`trash-nav-pill${isActive ? ' is-active' : ''}`}
            >
              <i className={sec.icon} style={{ color: isActive ? '#fff' : sec.iconColor }}></i>
              <span>{sec.label}</span>
              <span className="trash-nav-count">{count}</span>
            </button>
          );
        })}
      </div>

      {/* Search & Status Caption Row (1:1 from screenshot) */}
      <div className="d-flex flex-wrap justify-content-between align-items-center gap-2 mb-3">
        <div className="inv-search-wrap" style={{ maxWidth: '340px' }}>
          <i className="fas fa-search inv-search-icon" aria-hidden="true"></i>
          <input
            type="search"
            className="inv-search-input"
            placeholder="Search deleted products, categories, orders, coupons..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />
        </div>
        <div className="small fw-semibold text-muted" style={{ fontSize: '0.76rem' }}>
          {activeSection === 'all'
            ? 'Showing all non-empty sections'
            : `Showing ${allSectionEntries.find(s => s.key === activeSection)?.label || activeSection}`}
        </div>
      </div>

      {loading ? (
        <div className="admin-card p-5 text-center text-muted">
          <div className="spinner-border spinner-border-sm text-primary me-2"></div> Loading trash...
        </div>
      ) : (
        <div className="d-flex flex-column gap-3">
          {/* ORDERS SECTION CARD */}
          {showOrdersCard && (
            <div className="admin-card admin-table-card overflow-hidden">
              <div className="trash-section-header">
                <div className="d-flex align-items-center gap-3">
                  <div className="trash-section-icon" style={{ background: 'rgba(245,158,11,0.14)', color: '#d97706' }}>
                    <i className="fas fa-shopping-cart"></i>
                  </div>
                  <div>
                    <div className="d-flex align-items-center gap-2">
                      <span className="fw-bold" style={{ fontSize: '0.9rem', color: 'var(--text)' }}>Orders</span>
                      <span className="badge rounded-pill" style={{ background: '#fef3c7', color: '#b45309', fontSize: '0.68rem' }}>
                        {filteredOrders.length} items
                      </span>
                    </div>
                    <div className="text-muted" style={{ fontSize: '0.72rem' }}>Deleted orders</div>
                  </div>
                </div>
                {items.length > 0 && (
                  <button
                    type="button"
                    onClick={() => void handleEmptyOrders()}
                    className="btn btn-sm btn-outline-danger fw-semibold px-3"
                    style={{ borderRadius: '8px' }}
                  >
                    <i className="fas fa-trash-alt me-1"></i> Empty Orders
                  </button>
                )}
              </div>

              <div className="table-responsive">
                <table className="table admin-table align-middle mb-0">
                  <thead>
                    <tr>
                      <th style={{ width: '38px' }}>
                        <input
                          type="checkbox"
                          className="form-check-input"
                          checked={filteredOrders.length > 0 && selectedOrderIds.length === filteredOrders.length}
                          onChange={e => setSelectedOrderIds(e.target.checked ? filteredOrders.map(o => o.id) : [])}
                        />
                      </th>
                      <th style={{ width: '50px' }}>No</th>
                      <th>Order ID</th>
                      <th>Customer</th>
                      <th>Total</th>
                      <th>Status</th>
                      <th>Deleted At</th>
                      <th style={{ width: '64px' }} className="text-end">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.length === 0 ? (
                      <tr><td colSpan={8} className="text-center py-4 text-muted">No deleted orders found.</td></tr>
                    ) : (
                      orderPager.paginatedItems.map((o, idx) => (
                        <tr key={o.id}>
                          <td>
                            <input
                              type="checkbox"
                              className="form-check-input"
                              checked={selectedOrderIds.includes(o.id)}
                              onChange={() =>
                                setSelectedOrderIds(prev => (prev.includes(o.id) ? prev.filter(x => x !== o.id) : [...prev, o.id]))
                              }
                            />
                          </td>
                          <td className="text-muted">{pad2(orderPager.startIndex + idx + 1)}</td>
                          <td>
                            <button
                              type="button"
                              onClick={() => setViewOrder(o)}
                              className="trash-ref-pill"
                            >
                              {o.order_number || `#${o.id}`}
                            </button>
                          </td>
                          <td>
                            <div className="fw-bold" style={{ color: 'var(--text)' }}>{o.customer_name || 'Guest'}</div>
                            {o.customer_name && (
                              <div className="text-muted">By {o.customer_name}</div>
                            )}
                          </td>
                          <td className="fw-bold text-primary text-nowrap">
                            {Number(o.total_amount || 0).toLocaleString()} RFW
                          </td>
                          <td>
                            <span className="trash-status-pill">{o.status}</span>
                          </td>
                          <td className="text-muted text-nowrap">{fmtShortDateTime(o.deleted_at)}</td>
                          <td className="text-end">
                            <ActionMenu
                              items={[
                                { label: 'View Order', icon: 'fas fa-eye', iconClass: 'text-primary', onClick: () => setViewOrder(o) },
                                { label: 'Restore Order', icon: 'fas fa-undo-alt', iconClass: 'text-success', onClick: () => void handleRestoreOrder(o) },
                                { label: 'Delete Forever', icon: 'fas fa-trash-alt', iconClass: 'text-danger', danger: true, dividerBefore: true, onClick: () => void handlePermanentDeleteOrder(o) },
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
                page={orderPager.page}
                pageSize={orderPager.pageSize}
                totalItems={orderPager.totalItems}
                onPageChange={orderPager.setPage}
                onPageSizeChange={orderPager.setPageSize}
              />
            </div>
          )}

          {/* OTHER ARCHIVED SECTIONS (e.g. Support Tickets, Products, etc.) */}
          {visibleArchivedSections.map(sec => {
            const rows = filteredArchived.filter(i => i.item_type === sec.key);
            const slice = activeSection === 'all' ? rows.slice(0, 12) : archivedPager.paginatedItems;
            return (
              <div key={sec.key} className="admin-card admin-table-card overflow-hidden">
                <div className="trash-section-header">
                  <div className="d-flex align-items-center gap-3">
                    <div className="trash-section-icon" style={{ background: sec.iconBg, color: sec.iconColor }}>
                      <i className={sec.icon}></i>
                    </div>
                    <div>
                      <div className="d-flex align-items-center gap-2">
                        <span className="fw-bold" style={{ fontSize: '0.9rem', color: 'var(--text)' }}>{sec.label}</span>
                        <span className="badge rounded-pill" style={{ background: sec.pillBg, color: sec.pillColor, fontSize: '0.68rem' }}>
                          {rows.length} items
                        </span>
                      </div>
                      <div className="text-muted" style={{ fontSize: '0.72rem' }}>{sec.subtitle}</div>
                    </div>
                  </div>
                  {rows.length > 0 && (
                    <button
                      type="button"
                      onClick={() => void handleEmptySection(sec.key, sec.label)}
                      className="btn btn-sm btn-outline-danger fw-semibold px-3"
                      style={{ borderRadius: '8px' }}
                    >
                      <i className="fas fa-trash-alt me-1"></i> Empty {sec.label}
                    </button>
                  )}
                </div>

                <div className="table-responsive">
                  <table className="table admin-table align-middle mb-0">
                    <thead>
                      <tr>
                        <th style={{ width: '38px' }}>
                          <input
                            type="checkbox"
                            className="form-check-input"
                            checked={rows.length > 0 && rows.every(r => selectedArchivedIds.includes(r.id))}
                            onChange={e =>
                              setSelectedArchivedIds(e.target.checked ? Array.from(new Set([...selectedArchivedIds, ...rows.map(r => r.id)])) : [])
                            }
                          />
                        </th>
                        <th style={{ width: '50px' }}>No</th>
                        <th>Ref</th>
                        <th>Name / Title</th>
                        <th>Details</th>
                        <th>Deleted At</th>
                        <th style={{ width: '64px' }} className="text-end">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.length === 0 ? (
                        <tr><td colSpan={7} className="text-center py-4 text-muted">No deleted {sec.label.toLowerCase()}.</td></tr>
                      ) : (
                        slice.map((item, idx) => (
                          <tr key={item.id}>
                            <td>
                              <input
                                type="checkbox"
                                className="form-check-input"
                                checked={selectedArchivedIds.includes(item.id)}
                                onChange={() =>
                                  setSelectedArchivedIds(prev => (prev.includes(item.id) ? prev.filter(x => x !== item.id) : [...prev, item.id]))
                                }
                              />
                            </td>
                            <td className="text-muted">{pad2((activeSection === 'all' ? 0 : archivedPager.startIndex) + idx + 1)}</td>
                            <td><span className="trash-ref-pill">{item.item_identifier || `#${item.item_id}`}</span></td>
                            <td className="fw-bold" style={{ color: 'var(--text)' }}>{item.item_title || '—'}</td>
                            <td className="text-muted">{item.item_summary || '—'}</td>
                            <td className="text-muted text-nowrap">{fmtShortDateTime(item.deleted_at)}</td>
                            <td className="text-end">
                              <ActionMenu
                                items={[
                                  { label: 'Restore', icon: 'fas fa-undo-alt', iconClass: 'text-success', onClick: () => void handleRestoreArchived(item) },
                                  { label: 'Delete Forever', icon: 'fas fa-trash-alt', iconClass: 'text-danger', danger: true, dividerBefore: true, onClick: () => void handleDeleteArchived(item) },
                                ]}
                              />
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>

                {activeSection !== 'all' && (
                  <AdminPagination
                    page={archivedPager.page}
                    pageSize={archivedPager.pageSize}
                    totalItems={archivedPager.totalItems}
                    onPageChange={archivedPager.setPage}
                    onPageSizeChange={archivedPager.setPageSize}
                  />
                )}
              </div>
            );
          })}

          {!showOrdersCard && visibleArchivedSections.length === 0 && (
            <div className="admin-card p-5 text-center text-muted">
              <i className="fas fa-trash-alt fa-2x mb-2 opacity-25 d-block"></i>
              <div className="fw-bold">Trash is empty</div>
              <small>Deleted items from orders, products, categories, and support tickets will appear here.</small>
            </div>
          )}
        </div>
      )}

      {/* VIEW ORDER MODAL */}
      {viewOrder && (
        <div className="modal d-block" style={{ background: 'rgba(15,23,42,0.52)', zIndex: 1060 }} onClick={() => setViewOrder(null)}>
          <div className="modal-dialog modal-lg modal-dialog-centered" onClick={e => e.stopPropagation()}>
            <div className="modal-content border-0 shadow-lg" style={{ background: 'var(--card)', color: 'var(--text)', borderRadius: '14px' }}>
              <div className="modal-header border-bottom p-3">
                <h5 className="modal-title fw-bold">
                  <i className="fas fa-file-invoice me-2 text-primary"></i>
                  Deleted Order: <span className="text-primary">{viewOrder.order_number || `#${viewOrder.id}`}</span>
                </h5>
                <button type="button" className="btn-close" onClick={() => setViewOrder(null)}></button>
              </div>
              <div className="modal-body p-4">
                <div className="row g-3 mb-3">
                  <div className="col-md-6">
                    <div className="p-3 rounded border" style={{ background: 'var(--bg2)', borderColor: 'var(--border)' }}>
                      <div className="small mb-1"><strong>Customer:</strong> {viewOrder.customer_name || 'Guest'}</div>
                      <div className="small mb-1"><strong>Email:</strong> {viewOrder.customer_email || 'N/A'}</div>
                      <div className="small"><strong>Phone:</strong> {viewOrder.customer_phone || 'N/A'}</div>
                    </div>
                  </div>
                  <div className="col-md-6 text-md-end">
                    <div className="fs-5 fw-bold text-primary">{Number(viewOrder.total_amount || 0).toLocaleString()} RFW</div>
                    <span className="trash-status-pill">{viewOrder.status}</span>
                    <div className="small text-muted mt-1">Deleted: {fmtShortDateTime(viewOrder.deleted_at)}</div>
                  </div>
                </div>
              </div>
              <div className="modal-footer border-top p-3 d-flex justify-content-between">
                <button type="button" className="btn btn-sm btn-success px-3" onClick={() => void handleRestoreOrder(viewOrder)}>
                  <i className="fas fa-undo-alt me-1"></i> Restore Order
                </button>
                <button type="button" className="btn btn-sm btn-secondary px-3" onClick={() => setViewOrder(null)}>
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
