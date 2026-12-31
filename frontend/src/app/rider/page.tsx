'use client';

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import Swal from 'sweetalert2';
import type { Order, OrderStatus } from '@/types';

type RiderTab = 'active' | 'completed';

const completedStatuses: OrderStatus[] = ['Delivered', 'Delivery Requested'];
const inactiveStatuses: OrderStatus[] = ['Delivered', 'Delivery Requested', 'Cancelled', 'Declined'];
const failureReasons = [
  'Customer phone unreachable',
  'Customer not at destination',
  'Wrong delivery address provided',
  'Customer refused package',
  'Bad weather / road blocked',
];

export default function RiderPortalPage() {
  const { user, loading: authLoading, logout } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loadingOrders, setLoadingOrders] = useState(true);
  const [ordersError, setOrdersError] = useState('');
  const [filter, setFilter] = useState<RiderTab>('active');
  const [search, setSearch] = useState('');
  const [updatingOrder, setUpdatingOrder] = useState<number | null>(null);
  const [failureReason, setFailureReason] = useState('');
  const [issueReport, setIssueReport] = useState<Order | null>(null);
  const [deliveryConfirmation, setDeliveryConfirmation] = useState<Order | null>(null);
  const [deliveryProof, setDeliveryProof] = useState<File | null>(null);

  const loadOrders = useCallback(async (signal?: AbortSignal) => {
    setLoadingOrders(true);
    setOrdersError('');
    try {
      const response = await fetch('/api/orders', { signal });
      const data = await response.json();
      if (!response.ok || data.status !== 'success' || !Array.isArray(data.orders)) {
        throw new Error(data.message || 'Unable to load assigned deliveries.');
      }
      if (!signal?.aborted) setOrders(data.orders);
    } catch (error) {
      if (!signal?.aborted) {
        setOrdersError(error instanceof Error ? error.message : 'Unable to load assigned deliveries.');
      }
    } finally {
      if (!signal?.aborted) setLoadingOrders(false);
    }
  }, []);

  useEffect(() => {
    if (authLoading) return;
    if (!user || user.role !== 'rider') {
      setOrders([]);
      setLoadingOrders(false);
      return;
    }
    const controller = new AbortController();
    void loadOrders(controller.signal);
    return () => controller.abort();
  }, [authLoading, loadOrders, user?.id, user?.role]);

  const completedOrders = useMemo(
    () => orders
      .filter(order => completedStatuses.includes(order.status))
      .sort((a, b) => b.id - a.id),
    [orders]
  );
  const activeOrders = useMemo(
    () => orders
      .filter(order => !inactiveStatuses.includes(order.status))
      .sort((a, b) => {
        const priority = (status: OrderStatus) => status === 'Shipped' ? 0 : status === 'Processing' ? 1 : 2;
        return priority(a.status) - priority(b.status) || a.id - b.id;
      }),
    [orders]
  );
  const totalEarnings = completedOrders.length * 1000;
  const visibleOrders = useMemo(() => {
    const source = filter === 'completed' ? completedOrders : activeOrders;
    const term = search.trim().toLowerCase();
    if (!term) return source;
    return source.filter(order => [
      order.order_number,
      order.customer_name,
      order.customer_phone,
      order.shipping_address,
      order.shipping_district,
      order.shipping_sector,
    ].some(value => String(value || '').toLowerCase().includes(term)));
  }, [activeOrders, completedOrders, filter, search]);

  const updateOrderStatus = async (order: Order, status: OrderStatus, reason?: string): Promise<boolean> => {
    if (status === 'Delivery Requested') {
      const confirm = await Swal.fire({
        title: 'Submit Delivery?',
        text: `Submit delivery for order ${order.order_number} for manager approval?`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#2563eb',
        confirmButtonText: 'Yes, Submit',
        cancelButtonText: 'Cancel',
        reverseButtons: true,
      });
      if (!confirm.isConfirmed) return false;
    }
    if (status === 'Failed' && !reason) return false;

    setUpdatingOrder(order.id);
    setOrdersError('');
    try {
      const response = await fetch(`/api/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, reason }),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success' || !data.order) {
        throw new Error(data.message || 'Unable to update this delivery.');
      }
      setOrders(current => current.map(item => item.id === order.id ? data.order : item));
      if (status === 'Failed') {
        setIssueReport(null);
        setFailureReason('');
      }
      return true;
    } catch (error) {
      setOrdersError(error instanceof Error ? error.message : 'Unable to update this delivery.');
      return false;
    } finally {
      setUpdatingOrder(null);
    }
  };

  const submitDelivery = async () => {
    if (!deliveryConfirmation) return;
    const order = deliveryConfirmation;
    setUpdatingOrder(order.id);
    setOrdersError('');
    try {
      let proofFilename: string | undefined;
      if (deliveryProof) {
        const formData = new FormData();
        formData.append('action', 'delivery_proof');
        formData.append('label', order.order_number || `order-${order.id}`);
        formData.append('file', deliveryProof);
        const uploadResponse = await fetch('/api/upload', { method: 'POST', body: formData });
        const uploadData = await uploadResponse.json();
        if (!uploadResponse.ok || uploadData.status !== 'success' || typeof uploadData.primary !== 'string') {
          throw new Error(uploadData.message || 'Unable to upload delivery proof.');
        }
        proofFilename = uploadData.primary;
      }

      const response = await fetch(`/api/orders/${order.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status: 'Delivery Requested', delivery_proof: proofFilename }),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success' || !data.order) {
        throw new Error(data.message || 'Unable to submit this delivery for approval.');
      }
      setOrders(current => current.map(item => item.id === order.id ? data.order : item));
      setDeliveryConfirmation(null);
      setDeliveryProof(null);
    } catch (error) {
      setOrdersError(error instanceof Error ? error.message : 'Unable to submit this delivery for approval.');
    } finally {
      setUpdatingOrder(null);
    }
  };

  if (authLoading) {
    return <div className="container py-5 text-center"><span className="spinner-border text-primary" role="status" /></div>;
  }

  if (!user || user.role !== 'rider') {
    return (
      <main className="container py-5 text-center" style={{ minHeight: '70vh' }}>
        <i className="fas fa-motorcycle fa-3x text-muted mb-3" aria-hidden="true"></i>
        <h1 className="h4 fw-bold">Rider access required</h1>
        <p className="text-muted">Sign in with an authorized rider account to view assigned deliveries.</p>
        <div className="d-flex justify-content-center gap-2">
          <Link href="/login?redirect=%2Frider" className="btn btn-primary rounded-pill px-4">Sign In</Link>
          <Link href="/" className="btn btn-outline-secondary rounded-pill px-4">Back to Shop</Link>
        </div>
      </main>
    );
  }

  return (
    <main style={{ background: '#f4f6f9', minHeight: '100vh', paddingBottom: '90px', color: '#1e293b' }}>
      <header className="px-3 py-2 d-flex justify-content-between align-items-center sticky-top" style={{ background: 'linear-gradient(135deg, #0b3d6e 0%, #082847 100%)', color: '#fff', boxShadow: '0 4px 12px rgba(11,61,110,.15)', zIndex: 1040 }}>
        <div className="d-flex align-items-center gap-2">
          <div className="rounded-circle d-flex align-items-center justify-content-center text-white fw-bold" style={{ width: 36, height: 36, background: 'rgba(255,255,255,.2)', border: '1px solid rgba(255,255,255,.3)' }}>
            <i className="fas fa-motorcycle" aria-hidden="true"></i>
          </div>
          <div>
            <span className="fw-bold d-block lh-1" style={{ fontSize: '1.05rem' }}>Zora Logistics</span>
            <small className="text-white-50" style={{ fontSize: '.72rem' }}>Rider Delivery Portal</small>
          </div>
        </div>
        <div className="d-flex align-items-center gap-3">
          <span className="badge bg-success bg-opacity-25 text-white border border-success border-opacity-50 rounded-pill px-2 py-1 small d-none d-sm-inline-flex align-items-center gap-1">
            <span className="rounded-circle bg-success" style={{ width: 7, height: 7, display: 'inline-block' }}></span>On Duty
          </span>
          <button
            type="button"
            onClick={async () => {
              const confirm = await Swal.fire({
                title: 'Confirm Logout',
                text: 'Sign out from Rider Dashboard?',
                icon: 'question',
                showCancelButton: true,
                confirmButtonColor: '#dc2626',
                confirmButtonText: 'Yes, Logout',
                cancelButtonText: 'Cancel',
                reverseButtons: true,
              });
              if (confirm.isConfirmed) void logout();
            }}
            className="btn btn-sm btn-outline-light rounded-pill px-3 py-1 fw-bold"
          >
            Logout
          </button>
        </div>
      </header>

      <div className="container-xl px-3 px-md-4 mt-3">
        <section className="card border-0 shadow-sm rounded-4 overflow-hidden mb-4" style={{ background: 'linear-gradient(135deg, #0b3d6e 0%, #0d4b87 100%)', color: '#fff' }}>
          <div className="card-body p-4 d-flex flex-wrap align-items-center justify-content-between gap-3">
            <div className="d-flex align-items-center gap-3">
              <div className="rounded-circle shadow-sm d-flex align-items-center justify-content-center fw-bold overflow-hidden" style={{ width: 68, height: 68, background: '#fff', border: '3px solid rgba(255,255,255,.3)', flexShrink: 0, color: '#0b3d6e' }}>
                {user.profile_picture
                  ? <img src={user.profile_picture.startsWith('/') ? user.profile_picture : `/uploads/${user.profile_picture}`} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  : <i className="fas fa-motorcycle fa-2x" aria-hidden="true"></i>}
              </div>
              <div>
                <span className="badge bg-white bg-opacity-25 text-white rounded-pill px-3 py-1 mb-1 small fw-bold"><i className="fas fa-id-badge me-1" aria-hidden="true"></i>Delivery Partner</span>
                <h1 className="h4 fw-bold mb-0 text-white">{user.first_name} {user.last_name}</h1>
                <small className="text-white-50"><i className="fas fa-calendar-day me-1" aria-hidden="true"></i>{new Date().toLocaleDateString(undefined, { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' })}</small>
              </div>
            </div>
          </div>
        </section>

        <div className="row g-3 mb-4">
          <div className="col-4">
            <section className="card border-0 shadow-sm rounded-4 p-3 text-center h-100 bg-white">
              <div className="rounded-circle mx-auto d-flex align-items-center justify-content-center text-primary mb-2" style={{ width: 44, height: 44, background: 'rgba(11,61,110,.1)' }}><i className="fas fa-shipping-fast fa-lg" aria-hidden="true"></i></div>
              <span className="d-block text-muted text-uppercase fw-bold" style={{ fontSize: '.7rem', letterSpacing: '.5px' }}>Active Tasks</span>
              <strong className="h3 text-dark mb-0">{activeOrders.length}</strong>
            </section>
          </div>
          <div className="col-4">
            <section className="card border-0 shadow-sm rounded-4 p-3 text-center h-100 bg-white">
              <div className="rounded-circle mx-auto d-flex align-items-center justify-content-center text-success mb-2" style={{ width: 44, height: 44, background: 'rgba(40,167,69,.1)' }}><i className="fas fa-check-circle fa-lg" aria-hidden="true"></i></div>
              <span className="d-block text-muted text-uppercase fw-bold" style={{ fontSize: '.7rem', letterSpacing: '.5px' }}>Delivered</span>
              <strong className="h3 text-dark mb-0">{completedOrders.length}</strong>
            </section>
          </div>
          <div className="col-4">
            <section className="card border-0 shadow-sm rounded-4 p-3 text-center h-100 bg-white">
              <div className="rounded-circle mx-auto d-flex align-items-center justify-content-center mb-2" style={{ width: 44, height: 44, color: '#fb7c00', background: 'rgba(251,124,0,.1)' }}><i className="fas fa-wallet fa-lg" aria-hidden="true"></i></div>
              <span className="d-block text-muted text-uppercase fw-bold" style={{ fontSize: '.7rem', letterSpacing: '.5px' }}>My Earnings</span>
              <strong className="text-dark mb-0" style={{ fontSize: '1.35rem' }}>{totalEarnings.toLocaleString()} <small className="fs-6 fw-normal text-muted">RWF</small></strong>
            </section>
          </div>
        </div>

        {ordersError && <div className="alert alert-danger d-flex justify-content-between align-items-center gap-2" role="alert">
          <span>{ordersError}</span>
          <button type="button" className="btn btn-sm btn-outline-danger" onClick={() => void loadOrders()}>Retry</button>
        </div>}

        <div className="d-flex flex-wrap justify-content-between align-items-center gap-3 mb-4">
          <div className="btn-group p-1 bg-white border rounded-pill shadow-sm" role="group" aria-label="Delivery filter">
            <button type="button" onClick={() => setFilter('active')} className={`btn rounded-pill px-3 fw-bold ${filter === 'active' ? 'btn-primary' : 'btn-light text-muted'}`}>
              Active Tasks ({activeOrders.length})
            </button>
            <button type="button" onClick={() => setFilter('completed')} className={`btn rounded-pill px-3 fw-bold ${filter === 'completed' ? 'btn-primary' : 'btn-light text-muted'}`}>
              Completed ({completedOrders.length})
            </button>
          </div>
          <div className="input-group" style={{ maxWidth: '340px' }}>
            <span className="input-group-text bg-white border-end-0"><i className="fas fa-search text-muted" aria-hidden="true"></i></span>
            <input type="search" value={search} onChange={event => setSearch(event.target.value)} className="form-control border-start-0" placeholder="Filter by customer, address, or order #" aria-label="Filter assigned deliveries" />
          </div>
        </div>

        {loadingOrders ? (
          <div className="text-center py-5"><span className="spinner-border text-primary" role="status" /><div className="small text-muted mt-2">Loading assigned tasks...</div></div>
        ) : visibleOrders.length === 0 ? (
          <div className="card border-0 shadow-sm rounded-4 p-5 text-center">
            <i className="fas fa-clipboard-check fa-3x text-muted mb-3" aria-hidden="true"></i>
            <h2 className="h5 fw-bold">{filter === 'completed' ? 'No completed deliveries yet' : 'No deliveries in queue'}</h2>
            <p className="text-muted mb-0">{filter === 'completed' ? 'Completed deliveries will appear here for your records.' : 'Orders assigned to you by the store manager will appear here.'}</p>
          </div>
        ) : (
          <div className="row g-4">
            {visibleOrders.map(order => {
              const isShipped = order.status === 'Shipped';
              const isCompleted = completedStatuses.includes(order.status);
              const location = [
                order.shipping_village,
                order.shipping_cell,
                order.shipping_sector,
                order.shipping_district,
                order.shipping_province,
              ].filter(Boolean).join(', ');
              const address = order.shipping_address || location;
              const mapAddress = [address, 'Rwanda'].filter(Boolean).join(', ') || 'Kigali, Rwanda';
              const mapUrl = `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(mapAddress)}`;
              const phoneDigits = (order.customer_phone || '').replace(/\D/g, '').replace(/^0/, '250');
              const whatsappUrl = `https://wa.me/${phoneDigits}?text=${encodeURIComponent(`Hello ${order.customer_name || 'Customer'}, this is your Zora Delivery Rider. I have your order (${order.order_number}). Are you available for delivery at ${address}?`)}`;
              const paymentMethod = ['cash_on_delivery', 'cod'].includes((order.payment_method || '').toLowerCase())
                ? 'Cash on Delivery'
                : 'Paid / Online';

              return (
                <div key={order.id} className="col-12 col-lg-6">
                  <article className="card h-100 border-0 shadow-sm rounded-4 overflow-hidden">
                    <header className="p-3 bg-white border-bottom d-flex justify-content-between align-items-center gap-2">
                      <div>
                        <strong className="text-primary">#{order.order_number || order.id}</strong>
                        <small className="text-muted ms-2">{new Date(order.created_at).toLocaleString()}</small>
                      </div>
                      <span className={`badge rounded-pill px-3 py-2 ${order.status === 'Delivered' ? 'bg-success' : order.status === 'Delivery Requested' ? 'bg-primary' : order.status === 'Shipped' ? 'bg-info text-dark' : order.status === 'Failed' ? 'bg-danger' : 'bg-warning text-dark'}`}>
                        {order.status === 'Delivery Requested' ? 'Pending Approval' : order.status === 'Shipped' ? 'Out for Delivery' : order.status === 'Failed' ? 'Delivery Issue' : order.status}
                      </span>
                    </header>
                    <div className="card-body p-3 p-md-4 d-flex flex-column gap-3">
                      <section className="p-3 rounded-3 bg-light border">
                        <small className="text-muted text-uppercase fw-bold">Customer Details</small>
                        <h3 className="h6 fw-bold text-dark mt-1 mb-2">{order.customer_name || 'Customer'}</h3>
                        <div className="d-flex flex-wrap gap-2">
                          {phoneDigits && (
                            <>
                              <a href={`tel:${order.customer_phone}`} className="btn btn-sm btn-outline-success rounded-pill px-3"><i className="fas fa-phone-alt me-1" aria-hidden="true"></i>Call {order.customer_phone}</a>
                              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-success rounded-pill px-3"><i className="fab fa-whatsapp me-1" aria-hidden="true"></i>WhatsApp</a>
                            </>
                          )}
                        </div>
                      </section>

                      <section className="p-3 rounded-3 bg-light border">
                        <div className="d-flex justify-content-between align-items-start gap-2">
                          <small className="text-muted text-uppercase fw-bold"><i className="fas fa-map-marker-alt text-danger me-1" aria-hidden="true"></i>Delivery Location</small>
                          <a href={mapUrl} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-primary rounded-pill px-3"><i className="fas fa-directions me-1" aria-hidden="true"></i>Maps</a>
                        </div>
                        <div className="fw-semibold mt-2">{address || 'Kigali, Rwanda'}</div>
                        {order.shipping_gate && <div className="alert alert-warning py-2 px-3 mt-2 mb-0 small"><i className="fas fa-door-closed me-1" aria-hidden="true"></i>Gate / Notes: {order.shipping_gate}</div>}
                      </section>

                      <section className="border rounded-3 p-3 bg-white">
                        <small className="text-muted text-uppercase fw-bold d-block mb-2"><i className="fas fa-shopping-bag text-primary me-1" aria-hidden="true"></i>Package Items ({order.items.length})</small>
                        {order.items.length ? order.items.map(item => (
                          <div key={item.id} className="d-flex justify-content-between gap-2 py-2 border-bottom">
                            <div className="d-flex align-items-center gap-2">
                              {item.image && <img src={item.image.startsWith('http') || item.image.startsWith('/') ? item.image : `/uploads/${item.image}`} alt="" style={{ width: 42, height: 42, objectFit: 'cover', borderRadius: 8 }} />}
                              <div><div className="fw-semibold small">{item.product_name || item.name || 'Product'}</div><div className="text-muted small">{item.color ? `Color: ${item.color}` : ''}{item.size ? ` · Size: ${item.size}` : ''}</div></div>
                            </div>
                            <span className="badge bg-light text-dark border align-self-center">Qty: {item.quantity}</span>
                          </div>
                        )) : <p className="text-muted small mb-0">No item details available.</p>}
                      </section>

                      <div className="d-flex justify-content-between align-items-center p-3 rounded-3 bg-warning bg-opacity-10 border border-warning">
                        <div><small className="text-muted text-uppercase fw-bold">Payment Method</small><div className="fw-bold">{paymentMethod}</div></div>
                        <div className="text-end"><small className="text-muted text-uppercase fw-bold">Total to Collect</small><div className="h5 fw-bold mb-0">{Number(order.total_amount).toLocaleString()} RWF</div></div>
                      </div>

                      {order.delivery_proof && (
                        <div className="alert alert-success py-2 mb-0 d-flex justify-content-between align-items-center">
                          <span><i className="fas fa-check-circle me-2" aria-hidden="true"></i>Delivery proof uploaded</span>
                          <a href={order.delivery_proof.startsWith('http') || order.delivery_proof.startsWith('/') ? order.delivery_proof : `/uploads/${encodeURIComponent(order.delivery_proof)}`} target="_blank" rel="noopener noreferrer" className="btn btn-sm btn-outline-success rounded-pill">View Proof</a>
                        </div>
                      )}

                      <div className="mt-auto pt-2 border-top">
                        {isCompleted ? (
                          <div className={`btn w-100 py-2 fw-bold rounded-3 disabled ${order.status === 'Delivered' ? 'btn-success' : 'btn-secondary'}`}>
                            <i className={`fas ${order.status === 'Delivered' ? 'fa-check-double' : 'fa-clock'} me-2`} aria-hidden="true"></i>
                            {order.status === 'Delivered' ? 'Delivery Successfully Completed' : 'Submitted for Admin Review'}
                          </div>
                        ) : isShipped ? (
                          <div className="d-flex flex-column gap-2">
                            <button type="button" disabled={updatingOrder === order.id} onClick={() => { setDeliveryConfirmation(order); setDeliveryProof(null); }} className="btn btn-success py-2 fw-bold">
                              <i className="fas fa-camera me-2" aria-hidden="true"></i>{updatingOrder === order.id ? 'Submitting...' : 'Complete Delivery & Upload Proof'}
                            </button>
                            <div className="d-flex gap-2">
                              <button
                                type="button"
                                onClick={() => { setIssueReport(order); setFailureReason(''); }}
                                className="btn btn-outline-danger btn-sm rounded-pill fw-bold w-100"
                              >
                                <i className="fas fa-exclamation-triangle me-1" aria-hidden="true"></i>Report Delivery Issue / Customer Unavailable
                              </button>
                            </div>
                          </div>
                        ) : (
                          <button type="button" disabled={updatingOrder === order.id} onClick={() => void updateOrderStatus(order, 'Shipped')} className="btn btn-primary w-100 py-2 fw-bold">
                            <i className="fas fa-motorcycle me-2" aria-hidden="true"></i>{updatingOrder === order.id ? 'Updating...' : 'Start Delivery (Pick Up Package)'}
                          </button>
                        )}
                      </div>
                    </div>
                  </article>
                </div>
              );
            })}
          </div>
        )}
      </div>

      <nav className="position-fixed bottom-0 start-0 end-0 bg-white border-top d-flex justify-content-around py-2" aria-label="Rider navigation" style={{ zIndex: 1030, boxShadow: '0 -4px 16px rgba(0,0,0,.06)' }}>
        <button type="button" onClick={() => setFilter('active')} className={`btn border-0 ${filter === 'active' ? 'text-primary' : 'text-secondary'}`}>
          <i className="fas fa-clipboard-list d-block fs-5 mb-1" aria-hidden="true"></i><span className="small fw-semibold">Active Tasks</span>
        </button>
        <button type="button" onClick={() => setFilter('completed')} className={`btn border-0 ${filter === 'completed' ? 'text-primary' : 'text-secondary'}`}>
          <i className="fas fa-check-circle d-block fs-5 mb-1" aria-hidden="true"></i><span className="small fw-semibold">Completed</span>
        </button>
        <a href="tel:+250791746046" className="btn border-0 text-secondary text-decoration-none">
          <i className="fas fa-headset d-block fs-5 mb-1" aria-hidden="true"></i><span className="small fw-semibold">Dispatch Help</span>
        </a>
      </nav>

      {deliveryConfirmation && (
        <div
          className="modal d-block"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delivery-proof-title"
          style={{ background: 'rgba(0,0,0,.5)' }}
          onMouseDown={event => {
            if (event.target === event.currentTarget) {
              setDeliveryConfirmation(null);
              setDeliveryProof(null);
            }
          }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg rounded-4 overflow-hidden">
              <div className="modal-header bg-success text-white p-4">
                <h2 className="modal-title h5 fw-bold" id="delivery-proof-title"><i className="fas fa-check-circle me-2" aria-hidden="true"></i>Confirm Delivery</h2>
                <button type="button" className="btn-close btn-close-white" aria-label="Close" onClick={() => { setDeliveryConfirmation(null); setDeliveryProof(null); }} />
              </div>
              <div className="modal-body p-4">
                <div className="text-center mb-3">
                  <span className="badge bg-light text-success border border-success px-3 py-2 rounded-pill fs-6">Order #{deliveryConfirmation.order_number}</span>
                </div>
                <label htmlFor="delivery-proof-file" className="form-label fw-bold text-dark">
                  <i className="fas fa-camera text-primary me-2" aria-hidden="true"></i>Take Photo / Proof of Handover
                </label>
                <input
                  id="delivery-proof-file"
                  type="file"
                  accept="image/*,.pdf,application/pdf"
                  capture="environment"
                  className="form-control form-control-lg bg-light"
                  onChange={event => setDeliveryProof(event.target.files?.[0] || null)}
                />
                <small className="text-muted">Take a photo of the delivered package or handover to the customer as proof.</small>
                <div className="p-3 bg-light rounded-3 border mt-3">
                  <div className="d-flex align-items-center gap-2 text-muted small">
                    <i className="fas fa-shield-alt text-success fs-5" aria-hidden="true"></i>
                    <span>Once submitted, your delivery is recorded for manager confirmation.</span>
                  </div>
                </div>
              </div>
              <div className="modal-footer bg-light p-3 border-top">
                <button type="button" className="btn btn-light rounded-pill px-4" onClick={() => { setDeliveryConfirmation(null); setDeliveryProof(null); }}>Cancel</button>
                <button type="button" className="btn btn-success rounded-pill px-4 fw-bold shadow-sm" disabled={updatingOrder === deliveryConfirmation.id} onClick={() => void submitDelivery()}>
                  {updatingOrder === deliveryConfirmation.id ? 'Submitting...' : <><i className="fas fa-check-double me-1" aria-hidden="true"></i>Submit Delivery</>}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {issueReport && (
        <div
          className="modal d-block"
          role="dialog"
          aria-modal="true"
          aria-labelledby="delivery-issue-title"
          style={{ background: 'rgba(0,0,0,.5)' }}
          onMouseDown={event => {
            if (event.target === event.currentTarget) {
              setIssueReport(null);
              setFailureReason('');
            }
          }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content border-0 shadow-lg rounded-4 overflow-hidden">
              <div className="modal-header bg-danger text-white p-4">
                <h2 className="modal-title h5 fw-bold" id="delivery-issue-title"><i className="fas fa-exclamation-triangle me-2" aria-hidden="true"></i>Report Delivery Issue</h2>
                <button type="button" className="btn-close btn-close-white" aria-label="Close" onClick={() => { setIssueReport(null); setFailureReason(''); }} />
              </div>
              <div className="modal-body p-4">
                <label htmlFor="delivery-issue-reason" className="form-label fw-bold text-dark">Reason for Issue</label>
                <select id="delivery-issue-reason" className="form-select form-select-lg" required value={failureReason} onChange={event => setFailureReason(event.target.value)}>
                  <option value="">Select a reason...</option>
                  {failureReasons.map(reason => (
                    <option key={reason} value={reason}>
                      {reason === 'Customer phone unreachable' ? 'Customer phone unreachable / switched off'
                        : reason === 'Customer not at destination' ? 'Customer not at address / requested reschedule'
                          : reason === 'Bad weather / road blocked' ? 'Bad weather / road inaccessible'
                            : reason}
                    </option>
                  ))}
                </select>
                <small className="text-muted">The store manager will be notified to follow up with the customer.</small>
              </div>
              <div className="modal-footer bg-light p-3 border-top">
                <button type="button" className="btn btn-light rounded-pill px-4" onClick={() => { setIssueReport(null); setFailureReason(''); }}>Cancel</button>
                <button
                  type="button"
                  className="btn btn-danger rounded-pill px-4 fw-bold shadow-sm"
                  disabled={!failureReason || updatingOrder === issueReport.id}
                  onClick={() => void updateOrderStatus(issueReport, 'Failed', failureReason)}
                >
                  {updatingOrder === issueReport.id ? 'Submitting...' : 'Submit Issue Report'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
