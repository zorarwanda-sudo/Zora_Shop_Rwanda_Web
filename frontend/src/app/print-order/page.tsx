'use client';

import React, { Suspense, useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { Order } from '@/types';
import { useAuth } from '@/context/AuthContext';

function OrderStatement() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const historyMode = searchParams.get('history') === '1';
  const { user, loading: authLoading } = useAuth();
  const [orders, setOrders] = useState<Order[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading) return;
    if (!user) {
      setOrders([]);
      router.replace(`/?error=${encodeURIComponent('Please login to view and print your order report.')}`);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch('/api/orders', { signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok || data.status !== 'success' || !Array.isArray(data.orders)) {
          throw new Error(data.message || 'Unable to load your order report.');
        }
        if (!controller.signal.aborted) setOrders(data.orders);
      })
      .catch(requestError => {
        if (controller.signal.aborted) return;
        setError(requestError instanceof Error ? requestError.message : 'Unable to load your order report.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [authLoading, router, user?.id]);

  const visibleOrders = useMemo(() => orders.filter(order => {
    const historical = ['Delivered', 'Cancelled'].includes(order.status);
    return historyMode ? historical : !historical;
  }), [historyMode, orders]);

  const grandTotal = visibleOrders.reduce((total, order) => total + Number(order.total_amount || 0), 0);

  return (
    <main className="order-report-shell">
      <style jsx global>{`
        body { background: #f1f5f9; color: #0f172a; font-family: Arial, sans-serif; }
        .order-report-shell { padding: 20px; font-size: 13px; line-height: 1.45; }
        .order-report-toolbar, .order-report-page { max-width: 1050px; margin-left: auto; margin-right: auto; }
        .order-report-toolbar { display: flex; justify-content: space-between; align-items: center; gap: 12px; margin-bottom: 16px; padding: 12px 20px; background: white; border: 1px solid #e2e8f0; border-radius: 8px; }
        .order-report-page { padding: 36px 40px; background: white; border: 1px solid #e2e8f0; border-radius: 8px; box-shadow: 0 4px 20px rgba(0,0,0,.06); }
        .order-report-header { text-align: center; padding-bottom: 18px; margin-bottom: 22px; border-bottom: 3px solid #1e3a8a; }
        .order-report-table { width: 100%; border-collapse: collapse; margin-bottom: 20px; font-size: 12px; }
        .order-report-table th, .order-report-table td { padding: 8px 10px; border: 1px solid #d1d5db; text-align: left; vertical-align: middle; }
        .order-report-table th { background: #1e3a8a; color: white; }
        .order-report-total td { background: #f3f4f6; color: #1e3a8a; font-weight: 700; }
        @media (max-width: 700px) { .order-report-shell { padding: 10px; } .order-report-page { padding: 20px 12px; overflow-x: auto; } .order-report-toolbar { padding: 10px; } }
        @media print {
          body { background: white !important; padding: 0 !important; }
          .order-report-shell { padding: 0 !important; }
          .order-report-toolbar { display: none !important; }
          .order-report-page { max-width: none !important; padding: 0 !important; border: 0 !important; box-shadow: none !important; }
          .order-report-table th, .order-report-total td { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
          @page { size: A4 landscape; margin: 12mm 10mm; }
        }
      `}</style>

      <div className="order-report-toolbar">
        <Link href="/user" className="btn btn-outline-secondary btn-sm">
          <i className="fas fa-arrow-left me-1" aria-hidden="true"></i>Back to My Account
        </Link>
        <button type="button" onClick={() => window.print()} className="btn btn-primary btn-sm">
          <i className="fas fa-print me-1" aria-hidden="true"></i>Print Report / Save PDF
        </button>
      </div>

      {loading || authLoading ? (
        <div className="order-report-page text-center py-5" role="status">
          <span className="spinner-border text-primary" aria-hidden="true"></span>
        </div>
      ) : error ? (
        <section className="order-report-page text-center py-5">
          <h1 className="h4 fw-bold">Order Report Unavailable</h1>
          <p className="text-muted">{error}</p>
          {!user && <Link href="/login" className="btn btn-primary">Sign In</Link>}
        </section>
      ) : (
        <section className="order-report-page">
          <header className="order-report-header">
            <img src="/uploads/logo.png" alt="Zora Logo" style={{ maxHeight: '48px', marginBottom: '8px' }} />
            <h1 className="h5 fw-bold mb-1" style={{ color: '#1e3a8a' }}>ZORA ONLINE SHOPPING</h1>
            <h2 className="h6 fw-bold text-uppercase mb-1">
              Customer {historyMode ? 'Order History' : 'Active Orders'} Report
            </h2>
            <p className="small text-muted mb-0">Official Statement of Customer Order Records · Kigali, Rwanda</p>
          </header>

          <div className="d-flex flex-wrap justify-content-between gap-3 p-3 mb-3" style={{ background: '#f8fafc', border: '1px solid #e2e8f0' }}>
            <span><strong>Customer:</strong> {user?.first_name} {user?.last_name}</span>
            <span><strong>Email:</strong> {user?.email}</span>
            <span><strong>Total Orders:</strong> {visibleOrders.length}</span>
            <span><strong>Report Generated:</strong> {new Date().toLocaleString()}</span>
          </div>

          <div className="table-responsive">
            <table className="order-report-table">
              <thead>
                <tr>
                  <th>No.</th>
                  <th>Tracking Code</th>
                  <th>Status</th>
                  <th>Date &amp; Time</th>
                  <th>Products &amp; Descriptions</th>
                  <th>Qty</th>
                  <th>Payment</th>
                  <th className="text-end">Total (RWF)</th>
                </tr>
              </thead>
              <tbody>
                {visibleOrders.length ? visibleOrders.map((order, index) => (
                  <tr key={order.id}>
                    <td className="text-center">{index + 1}</td>
                    <td>
                      <strong>{order.order_number || `#ORD-${order.id}`}</strong>
                      <div className="text-muted small">ID: #{order.id}</div>
                    </td>
                    <td>{order.status}</td>
                    <td className="text-nowrap">{new Date(order.created_at).toLocaleString()}</td>
                    <td>
                      {(order.items || []).map(item => (
                        <div key={item.id}>
                          {item.product_name || item.name}
                          {item.color ? ` · Color: ${item.color}` : ''}
                          {item.size ? ` · Size: ${item.size}` : ''}
                          {' × '}{item.quantity}
                        </div>
                      ))}
                    </td>
                    <td className="text-center fw-bold">
                      {order.items.reduce((quantity, item) => quantity + Number(item.quantity), 0) || 1}
                    </td>
                    <td>{order.payment_method || 'N/A'}</td>
                    <td className="text-end text-nowrap fw-bold">{Number(order.total_amount).toLocaleString()} RWF</td>
                  </tr>
                )) : (
                  <tr><td colSpan={8} className="text-center py-4 text-muted">No order records found for this view.</td></tr>
                )}
                {!!visibleOrders.length && (
                  <tr className="order-report-total">
                    <td colSpan={7} className="text-end">GRAND TOTAL:</td>
                    <td className="text-end text-nowrap">{grandTotal.toLocaleString()} RWF</td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <footer className="d-flex flex-wrap justify-content-between gap-2 pt-3 mt-4 border-top small text-muted">
            <strong>Zora Online Shopping Rwanda · Fast Delivery in Kigali · Tel: +250 785 242 513</strong>
            <span>Page 1 of 1 · Document verified electronically</span>
          </footer>
        </section>
      )}
    </main>
  );
}

export default function PrintOrderListPage() {
  return (
    <Suspense fallback={<div className="container py-5 text-center"><span className="spinner-border text-primary" /></div>}>
      <OrderStatement />
    </Suspense>
  );
}
