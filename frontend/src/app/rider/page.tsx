'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { Order, OrderStatus } from '@/types';
import Swal from 'sweetalert2';

export default function RiderPortalPage() {
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | 'active' | 'completed'>('active');

  const RATE_PER_DELIVERY = 1000; // 1,000 RWF courier payout per drop

  const loadOrders = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/orders');
      const data = await res.json();
      if (data.orders) {
        // In demo, show orders assigned to riders or all dispatchable orders
        setOrders(data.orders);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadOrders();
  }, []);

  const handleUpdateStatus = async (orderId: number, newStatus: OrderStatus) => {
    try {
      const res = await fetch(`/api/orders/${orderId}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: newStatus }),
      });
      const data = await res.json();
      if (data.status === 'success') {
        Swal.fire({
          icon: 'success',
          title: `Status: ${newStatus}`,
          text: `Order #${orderId} marked as ${newStatus}.`,
          timer: 1500,
          showConfirmButton: false,
        });
        loadOrders();
      }
    } catch {
      Swal.fire('Error', 'Failed to update delivery status', 'error');
    }
  };

  const completedCount = orders.filter((o) => o.status === 'Delivered').length;
  const activeCount = orders.filter(
    (o) => o.status === 'Pending' || o.status === 'Processing' || o.status === 'Shipped'
  ).length;
  const totalEarnings = completedCount * RATE_PER_DELIVERY;

  const filteredOrders = orders.filter((o) => {
    if (filter === 'active') {
      return o.status === 'Pending' || o.status === 'Processing' || o.status === 'Shipped';
    }
    if (filter === 'completed') {
      return o.status === 'Delivered';
    }
    return true;
  });

  return (
    <div style={{ background: 'var(--bg)', minHeight: '100vh', paddingBottom: '4rem' }}>
      {/* RIDER TOP APP BAR */}
      <header
        className="sticky-top p-3 d-flex align-items-center justify-content-between shadow-sm"
        style={{ background: 'var(--card)', borderBottom: '1px solid var(--border)' }}
      >
        <div className="d-flex align-items-center gap-2">
          <div
            style={{
              width: '40px',
              height: '40px',
              borderRadius: '10px',
              background: 'rgba(251, 124, 0, 0.1)',
              color: 'var(--accent)',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '1.2rem',
            }}
          >
            <i className="fas fa-motorcycle"></i>
          </div>
          <div>
            <h6 className="fw-bold mb-0" style={{ color: 'var(--primary)' }}>
              Zora Courier Dispatch
            </h6>
            <span className="badge bg-success bg-opacity-25 text-success small" style={{ fontSize: '0.68rem' }}>
              <i className="fas fa-circle me-1 small"></i> Online & Active
            </span>
          </div>
        </div>

        <div className="d-flex align-items-center gap-2">
          <Link href="/admin" className="btn btn-sm btn-outline-secondary" style={{ fontSize: '0.75rem' }}>
            <i className="fas fa-cog me-1"></i> Admin
          </Link>
          <Link href="/" className="btn btn-sm btn-outline-primary" style={{ fontSize: '0.75rem' }}>
            <i className="fas fa-store me-1"></i> Shop
          </Link>
        </div>
      </header>

      <div className="container py-3" style={{ maxWidth: '720px' }}>
        {/* RIDER STATS BANNER */}
        <div
          className="p-4 rounded-4 text-white mb-4 shadow-sm"
          style={{
            background: 'linear-gradient(135deg, #012a5e 0%, #083c7d 100%)',
          }}
        >
          <div className="d-flex align-items-center gap-3 mb-3">
            <div
              style={{
                width: '56px',
                height: '56px',
                borderRadius: '50%',
                background: 'rgba(255, 255, 255, 0.2)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontSize: '1.5rem',
                border: '2px solid rgba(255,255,255,0.4)',
              }}
            >
              🏍️
            </div>
            <div>
              <h5 className="fw-bold mb-0">Eric Mugisha</h5>
              <div className="small text-white-50">
                Kigali Moto Express &bull; TVS HLX 125 (RAC 452 B)
              </div>
            </div>
          </div>

          <div className="row g-2 text-center pt-2 border-top border-white border-opacity-10">
            <div className="col-4">
              <div className="h4 fw-bold mb-0 text-warning">{activeCount}</div>
              <div className="small text-white-50" style={{ fontSize: '0.72rem' }}>To Deliver</div>
            </div>
            <div className="col-4">
              <div className="h4 fw-bold mb-0 text-success">{completedCount}</div>
              <div className="small text-white-50" style={{ fontSize: '0.72rem' }}>Completed</div>
            </div>
            <div className="col-4">
              <div className="h4 fw-bold mb-0 text-white">
                {totalEarnings.toLocaleString()}
              </div>
              <div className="small text-white-50" style={{ fontSize: '0.72rem' }}>Earned (RWF)</div>
            </div>
          </div>
        </div>

        {/* TABS */}
        <div className="btn-group w-100 mb-4 shadow-sm" style={{ borderRadius: '12px', overflow: 'hidden' }}>
          <button
            className={`btn py-2 fw-semibold ${filter === 'active' ? 'btn-primary' : 'btn-light border'}`}
            style={{ fontSize: '0.85rem' }}
            onClick={() => setFilter('active')}
          >
            <i className="fas fa-boxes me-1"></i> Active Deliveries ({activeCount})
          </button>
          <button
            className={`btn py-2 fw-semibold ${filter === 'completed' ? 'btn-primary' : 'btn-light border'}`}
            style={{ fontSize: '0.85rem' }}
            onClick={() => setFilter('completed')}
          >
            <i className="fas fa-check-double me-1"></i> Delivered ({completedCount})
          </button>
          <button
            className={`btn py-2 fw-semibold ${filter === 'all' ? 'btn-primary' : 'btn-light border'}`}
            style={{ fontSize: '0.85rem' }}
            onClick={() => setFilter('all')}
          >
            All
          </button>
        </div>

        {/* DELIVERIES LIST */}
        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status"></div>
            <div className="text-muted small mt-2">Loading assigned tasks...</div>
          </div>
        ) : filteredOrders.length === 0 ? (
          <div className="dashboard-card text-center py-5">
            <i className="fas fa-clipboard-check fa-3x text-muted mb-3"></i>
            <h5 className="fw-bold mb-1">No Deliveries in Queue</h5>
            <p className="text-muted small mb-0">
              You are all caught up! New customer orders will appear here automatically.
            </p>
          </div>
        ) : (
          <div className="d-flex flex-column gap-3">
            {filteredOrders.map((order) => (
              <div
                key={order.id}
                className="dashboard-card p-3 shadow-sm"
                style={{
                  borderLeft:
                    order.status === 'Delivered'
                      ? '5px solid #28a745'
                      : order.status === 'Shipped'
                      ? '5px solid #007bff'
                      : '5px solid #fb7c00',
                }}
              >
                <div className="d-flex justify-content-between align-items-center mb-2">
                  <div>
                    <span className="fw-bold me-2" style={{ color: 'var(--primary)' }}>
                      #{order.order_number}
                    </span>
                    <span className="badge bg-light text-muted border small">
                      {new Date(order.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <span
                    className={`badge ${
                      order.status === 'Delivered'
                        ? 'bg-success'
                        : order.status === 'Shipped'
                        ? 'bg-primary'
                        : 'bg-warning text-dark'
                    }`}
                  >
                    {order.status}
                  </span>
                </div>

                {/* Recipient & Location */}
                <div className="p-3 rounded mb-3" style={{ background: 'var(--bg2)' }}>
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <div className="fw-bold" style={{ color: 'var(--primary)' }}>
                      <i className="fas fa-user me-2 text-muted"></i>
                      {order.customer_name || 'Customer'}
                    </div>
                    {order.customer_phone && (
                      <div className="d-flex gap-2">
                        <a
                          href={`tel:${order.customer_phone}`}
                          className="btn btn-sm btn-success px-3"
                          style={{ borderRadius: '20px', fontSize: '0.78rem' }}
                        >
                          <i className="fas fa-phone-alt me-1"></i> Call
                        </a>
                        <a
                          href={`https://wa.me/${order.customer_phone.replace(/[^0-9]/g, '')}`}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn btn-sm btn-outline-success"
                          style={{ borderRadius: '20px', fontSize: '0.78rem' }}
                        >
                          <i className="fab fa-whatsapp"></i>
                        </a>
                      </div>
                    )}
                  </div>

                  <div className="small text-muted mb-1">
                    <i className="fas fa-map-marker-alt me-2 text-danger"></i>
                    <strong>
                      {order.shipping_district || 'Kigali'}, {order.shipping_sector || 'Rwanda'}
                    </strong>
                    {order.shipping_cell ? ` - ${order.shipping_cell}` : ''}
                  </div>
                  {(order.shipping_gate || order.shipping_address) && (
                    <div className="small text-muted ps-4">
                      {order.shipping_gate || order.shipping_address}
                    </div>
                  )}
                </div>

                {/* Amount to Collect */}
                <div className="d-flex justify-content-between align-items-center mb-3 px-1">
                  <div>
                    <span className="small text-muted">Collect from Customer:</span>
                    <div className="fw-bold h5 mb-0" style={{ color: 'var(--accent)' }}>
                      {order.total_amount?.toLocaleString()} RWF
                    </div>
                  </div>
                  <span className="badge bg-light text-dark border">
                    <i className="fas fa-money-bill-wave me-1 text-success"></i>
                    {order.payment_method?.toUpperCase() || 'MOMO'}
                  </span>
                </div>

                {/* Items preview */}
                <div className="small text-muted mb-3 px-1">
                  <strong>Items:</strong>{' '}
                  {order.items?.map((it) => `${it.product_name || it.name} (x${it.quantity})`).join(', ') || 'N/A'}
                </div>

                {/* Action Buttons */}
                {order.status !== 'Delivered' && (
                  <div className="d-flex gap-2 pt-2 border-top">
                    {order.status !== 'Shipped' && (
                      <button
                        onClick={() => handleUpdateStatus(order.id, 'Shipped')}
                        className="btn btn-outline-primary flex-grow-1 fw-semibold py-2"
                        style={{ fontSize: '0.82rem', borderRadius: '8px' }}
                      >
                        <i className="fas fa-biking me-1"></i> Picked Up & In Transit
                      </button>
                    )}
                    <button
                      onClick={() => handleUpdateStatus(order.id, 'Delivered')}
                      className="btn btn-success flex-grow-1 fw-semibold py-2"
                      style={{ fontSize: '0.82rem', borderRadius: '8px' }}
                    >
                      <i className="fas fa-check-circle me-1"></i> Confirm Delivered
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
