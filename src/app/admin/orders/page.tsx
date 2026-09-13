'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useSearchParams } from 'next/navigation';
import { Order, OrderStatus, Rider } from '@/types';
import Swal from 'sweetalert2';

function AdminOrdersContent() {
  const searchParams = useSearchParams();
  const statusParam = searchParams.get('status');
  const idParam = searchParams.get('id');

  const [orders, setOrders] = useState<Order[]>([]);
  const [riders, setRiders] = useState<Rider[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<string>(statusParam ? statusParam.toLowerCase() : 'all');
  const [search, setSearch] = useState('');
  const [selectedOrder, setSelectedOrder] = useState<Order | null>(null);

  const loadData = async () => {
    setLoading(true);
    try {
      const [ordersRes, ridersRes] = await Promise.all([
        fetch('/api/orders'),
        fetch('/api/riders'),
      ]);
      const oData = await ordersRes.json();
      const rData = await ridersRes.json();

      if (oData.orders) {
        setOrders(oData.orders);
        if (idParam) {
          const target = oData.orders.find((o: Order) => o.id === Number(idParam));
          if (target) setSelectedOrder(target);
        }
      }
      if (rData.riders) setRiders(rData.riders);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  useEffect(() => {
    if (statusParam) {
      setActiveTab(statusParam.toLowerCase());
    }
  }, [statusParam]);

  useEffect(() => {
    if (idParam && orders.length > 0) {
      const target = orders.find(o => o.id === Number(idParam));
      if (target) setSelectedOrder(target);
    }
  }, [idParam, orders]);

  const handleStatusChange = async (orderId: number, newStatus: OrderStatus) => {
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (data.status === 'success') {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: `Status changed to ${newStatus}`,
          timer: 2000,
          showConfirmButton: false,
        });
        loadData();
      }
    } catch {
      Swal.fire('Error', 'Failed to update order status', 'error');
    }
  };

  const handleAssignRider = async (orderId: number, riderId: number) => {
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rider_id: riderId || null }),
      });
      const data = await res.json();
      if (data.status === 'success') {
        Swal.fire({
          toast: true,
          position: 'top-end',
          icon: 'success',
          title: riderId ? 'Courier dispatched!' : 'Rider unassigned',
          timer: 2000,
          showConfirmButton: false,
        });
        loadData();
      }
    } catch {
      Swal.fire('Error', 'Failed to assign rider', 'error');
    }
  };

  const handleDelete = async (order: Order) => {
    const res = await Swal.fire({
      title: 'Move Order to Trash?',
      text: `Send order #${order.order_number} to trash?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Yes, trash order',
    });

    if (res.isConfirmed) {
      try {
        const delRes = await fetch(`/api/orders/${order.id}`, { method: 'DELETE' });
        const d = await delRes.json();
        if (d.status === 'success') {
          Swal.fire({ icon: 'success', title: 'Trashed', timer: 1200, showConfirmButton: false });
          loadData();
        }
      } catch {
        Swal.fire('Error', 'Could not delete order', 'error');
      }
    }
  };

  const filteredOrders = orders.filter((o) => {
    const matchesTab = activeTab === 'all' || o.status.toLowerCase() === activeTab.toLowerCase();
    const matchesSearch =
      o.order_number.toLowerCase().includes(search.toLowerCase()) ||
      (o.customer_name || '').toLowerCase().includes(search.toLowerCase()) ||
      (o.customer_phone || '').includes(search);
    return matchesTab && matchesSearch;
  });

  const getStatusBadgeClass = (status: string) => {
    switch (status.toLowerCase()) {
      case 'pending': return 'bg-warning text-dark';
      case 'processing': return 'bg-info text-white';
      case 'shipped': return 'bg-primary text-white';
      case 'delivered': return 'bg-success text-white';
      case 'cancelled': return 'bg-danger text-white';
      default: return 'bg-secondary text-white';
    }
  };

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h2 className="admin-page-title mb-1 fw-bold" style={{ color: 'var(--primary)', fontFamily: 'Playfair Display, serif' }}>
            <i className="fas fa-shopping-cart me-2" style={{ color: 'var(--accent)' }}></i>
            Orders &amp; Shipments
          </h2>
          <p className="text-muted small mb-0">
            Track, fulfill, assign courier riders, and monitor delivery stages
          </p>
        </div>
      </div>

      {/* TABS & SEARCH */}
      <div className="dashboard-card mb-4 p-3">
        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3">
          <div className="btn-group btn-group-sm flex-wrap">
            {['all', 'Pending', 'Processing', 'Shipped', 'Delivered', 'Cancelled'].map((tab) => (
              <button
                key={tab}
                className={`btn ${activeTab === tab ? 'btn-primary' : 'btn-outline-secondary'}`}
                onClick={() => setActiveTab(tab)}
              >
                {tab === 'all' ? 'All Orders' : tab}
              </button>
            ))}
          </div>

          <div style={{ minWidth: '260px' }}>
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-transparent border-end-0">
                <i className="fas fa-search text-muted"></i>
              </span>
              <input
                type="text"
                className="form-control border-start-0"
                placeholder="Search by order # or customer..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      {/* ORDERS TABLE */}
      <div className="dashboard-card p-0 overflow-hidden">
        <div className="table-responsive">
          <table className="table table-hover align-middle table-custom mb-0">
            <thead style={{ background: 'var(--bg2)' }}>
              <tr>
                <th>Order #</th>
                <th>Recipient &amp; Location</th>
                <th>Payment</th>
                <th>Total (RFW)</th>
                <th>Order Status</th>
                <th>Courier / Rider</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-5">
                    <div className="spinner-border text-primary" role="status"></div>
                  </td>
                </tr>
              ) : filteredOrders.length === 0 ? (
                <tr>
                  <td colSpan={7} className="text-center py-5 text-muted">
                    <i className="fas fa-inbox fa-3x mb-2 text-muted"></i>
                    <p className="mb-0">No matching orders found.</p>
                  </td>
                </tr>
              ) : (
                filteredOrders.map((order) => {
                  return (
                    <tr key={order.id}>
                      <td>
                        <div className="fw-bold" style={{ color: 'var(--primary)' }}>
                          #{order.order_number}
                        </div>
                        <small className="text-muted" style={{ fontSize: '0.72rem' }}>
                          {new Date(order.created_at).toLocaleDateString('en-US', {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </small>
                      </td>
                      <td>
                        <div className="fw-semibold small">{order.customer_name}</div>
                        <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                          <i className="fas fa-map-marker-alt text-danger me-1"></i>
                          {order.shipping_district}, {order.shipping_sector}
                        </div>
                        <div className="text-muted" style={{ fontSize: '0.72rem' }}>
                          <i className="fas fa-phone-alt text-success me-1"></i>
                          {order.customer_phone}
                        </div>
                      </td>
                      <td>
                        <span className="badge bg-light text-dark border">
                          {order.payment_method?.toUpperCase() || 'MOMO'}
                        </span>
                      </td>
                      <td>
                        <div className="fw-bold" style={{ color: 'var(--accent)' }}>
                          {order.total_amount.toLocaleString()} RFW
                        </div>
                        <small className="text-muted" style={{ fontSize: '0.7rem' }}>
                          {order.items?.length || 0} item(s)
                        </small>
                      </td>
                      <td>
                        <select
                          className={`form-select form-select-sm fw-semibold ${getStatusBadgeClass(order.status)}`}
                          style={{ width: '130px', fontSize: '0.75rem' }}
                          value={order.status}
                          onChange={(e) => handleStatusChange(order.id, e.target.value as OrderStatus)}
                        >
                          <option value="Pending" className="text-dark bg-white">Pending</option>
                          <option value="Processing" className="text-dark bg-white">Processing</option>
                          <option value="Shipped" className="text-dark bg-white">Shipped</option>
                          <option value="Delivered" className="text-dark bg-white">Delivered</option>
                          <option value="Cancelled" className="text-dark bg-white">Cancelled</option>
                        </select>
                      </td>
                      <td>
                        <select
                          className="form-select form-select-sm"
                          style={{ width: '150px', fontSize: '0.75rem' }}
                          value={order.rider_id || ''}
                          onChange={(e) => handleAssignRider(order.id, Number(e.target.value))}
                        >
                          <option value="">-- No Rider --</option>
                          {riders.map((r) => (
                            <option key={r.id} value={r.id}>
                              {r.first_name} {r.last_name} ({r.vehicle_plate || 'Bike'})
                            </option>
                          ))}
                        </select>
                      </td>
                      <td className="text-end">
                        <div className="btn-group btn-group-sm">
                          <button
                            onClick={() => setSelectedOrder(order)}
                            className="btn btn-outline-primary"
                            title="Inspect Details"
                          >
                            <i className="fas fa-eye"></i>
                          </button>
                          <button
                            onClick={() => handleDelete(order)}
                            className="btn btn-outline-danger"
                            title="Move to Trash"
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

      {/* INSPECT ORDER MODAL */}
      {selectedOrder && (
        <div 
          className="modal d-block" 
          style={{ background: 'rgba(0,0,0,0.5)', zIndex: 1050 }}
          onClick={() => setSelectedOrder(null)}
        >
          <div 
            className="modal-dialog modal-lg modal-dialog-centered" 
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-content border-0 shadow-lg" style={{ borderRadius: '16px' }}>
              <div className="modal-header border-bottom p-3">
                <h5 className="modal-title fw-bold" style={{ color: 'var(--primary)' }}>
                  Order Details: #{selectedOrder.order_number}
                </h5>
                <button 
                  type="button" 
                  className="btn-close" 
                  onClick={() => setSelectedOrder(null)}
                ></button>
              </div>
              <div className="modal-body p-4">
                <div className="row g-3 mb-4">
                  <div className="col-md-6">
                    <div className="p-3 rounded border" style={{ background: 'var(--bg2)' }}>
                      <h6 className="fw-bold mb-2 text-primary">Customer &amp; Delivery</h6>
                      <div className="small mb-1"><strong>Name:</strong> {selectedOrder.customer_name}</div>
                      <div className="small mb-1"><strong>Phone:</strong> {selectedOrder.customer_phone}</div>
                      <div className="small mb-1"><strong>Province:</strong> {selectedOrder.shipping_province || 'Kigali City'}</div>
                      <div className="small mb-1"><strong>District:</strong> {selectedOrder.shipping_district}</div>
                      <div className="small mb-1"><strong>Sector:</strong> {selectedOrder.shipping_sector}</div>
                      <div className="small"><strong>Street/Landmark:</strong> {selectedOrder.shipping_gate || selectedOrder.shipping_address || 'N/A'}</div>
                    </div>
                  </div>
                  <div className="col-md-6">
                    <div className="p-3 rounded border" style={{ background: 'var(--bg2)' }}>
                      <h6 className="fw-bold mb-2 text-primary">Payment &amp; Summary</h6>
                      <div className="small mb-1"><strong>Payment:</strong> {selectedOrder.payment_method?.toUpperCase()}</div>
                      <div className="small mb-1"><strong>Subtotal:</strong> {(selectedOrder.subtotal ?? (selectedOrder.total_amount - (selectedOrder.shipping_fee || 0) + (selectedOrder.discount_amount || 0))).toLocaleString()} RWF</div>
                      <div className="small mb-1"><strong>Delivery Fee:</strong> {(selectedOrder.delivery_fee ?? selectedOrder.shipping_fee ?? 0).toLocaleString()} RWF</div>
                      {Boolean(selectedOrder.discount_amount && selectedOrder.discount_amount > 0) && (
                        <div className="small mb-1 text-success">
                          <strong>Discount:</strong> -{selectedOrder.discount_amount?.toLocaleString()} RWF
                        </div>
                      )}
                      <div className="small fw-bold text-accent h6 mb-0 mt-2">
                        Total: {selectedOrder.total_amount?.toLocaleString()} RWF
                      </div>
                    </div>
                  </div>
                </div>

                <h6 className="fw-bold mb-2 text-primary">Purchased Items</h6>
                <div className="table-responsive border rounded">
                  <table className="table align-middle mb-0 small">
                    <thead className="table-light">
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
                          const subtotal = Number(item.price) * Number(item.quantity);

                          return (
                            <tr key={idx}>
                              <td className="text-muted fw-bold">({idx + 1})</td>
                              <td>
                                <div className="d-flex align-items-center gap-2">
                                  <img
                                    src={imgSrc}
                                    alt={item.product_name || item.name || 'Product'}
                                    className="rounded shadow-sm"
                                    style={{ width: '38px', height: '38px', objectFit: 'cover' }}
                                    onError={(e: any) => {
                                      e.target.src = '/uploads/Logo.png';
                                    }}
                                  />
                                  <div>
                                    <div className="fw-semibold">
                                      {item.product_name || item.name || 'Product Item'}
                                    </div>
                                    {(item.color || item.size) && (
                                      <div className="text-muted" style={{ fontSize: '0.75rem' }}>
                                        {item.color && <span>Color: <strong>{item.color}</strong></span>}
                                        {item.color && item.size && ' • '}
                                        {item.size && <span>Size: <strong>{item.size}</strong></span>}
                                      </div>
                                    )}
                                  </div>
                                </div>
                              </td>
                              <td>{Number(item.price).toLocaleString()} RFW</td>
                              <td>
                                <span className="badge bg-light text-dark border">
                                  x{item.quantity}
                                </span>
                              </td>
                              <td className="text-end fw-bold" style={{ color: 'var(--primary)' }}>
                                {subtotal.toLocaleString()} RFW
                              </td>
                            </tr>
                          );
                        })
                      ) : (
                        <tr>
                          <td colSpan={5} className="text-center text-muted py-3">
                            No individual items found for this order.
                          </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
              <div className="modal-footer p-3 border-top d-flex justify-content-between">
                <button
                  type="button"
                  className="btn btn-outline-primary"
                  onClick={() => window.print()}
                >
                  <i className="fas fa-print me-1"></i> Print Invoice
                </button>
                <button 
                  type="button" 
                  className="btn btn-secondary px-4" 
                  onClick={() => setSelectedOrder(null)}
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

export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<div className="p-4 text-center"><div className="spinner-border text-primary" role="status"></div></div>}>
      <AdminOrdersContent />
    </Suspense>
  );
}
