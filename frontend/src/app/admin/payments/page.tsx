'use client';

import React, { useState, useEffect } from 'react';

interface Payment {
  id: number;
  order_id: number;
  order_number?: string;
  amount: number;
  payment_method: string;
  transaction_id?: string;
  status: string;
  created_at: string;
  customer_name?: string;
}

export default function AdminPaymentsPage() {
  const [payments, setPayments] = useState<Payment[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/payments')
      .then((r) => r.json())
      .then((data) => {
        if (data.payments) setPayments(data.payments);
      })
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  }, []);

  const totalCollected = payments
    .filter((p) => p.status === 'Paid')
    .reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <div className="admin-page-container">
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <div>
          <h2 className="admin-page-title m-0" style={{ fontFamily: "'Playfair Display', serif", color: 'var(--primary)', fontWeight: 700 }}>
            <i className="fas fa-credit-card me-2 text-accent"></i> Payments & Transactions
          </h2>
          <small className="text-muted">Review MoMo Pay, Airtel Money, and Cash on Delivery payments.</small>
        </div>
        <div className="badge bg-success bg-opacity-10 text-success p-2 px-3 border border-success" style={{ fontSize: '0.85rem' }}>
          Total Collected: <strong>{totalCollected.toLocaleString()} FRW</strong>
        </div>
      </div>

      <div className="dashboard-card">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="text-uppercase text-muted" style={{ fontSize: '0.72rem', letterSpacing: '1px' }}>
              <tr>
                <th>ID</th>
                <th>Order</th>
                <th>Customer</th>
                <th>Payment Method</th>
                <th>Transaction ID</th>
                <th>Amount (RFW)</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={8} className="text-center py-4 text-muted">
                    Loading payments...
                  </td>
                </tr>
              ) : payments.length > 0 ? (
                payments.map((p) => (
                  <tr key={p.id}>
                    <td className="fw-bold" style={{ color: 'var(--primary)' }}>#{p.id}</td>
                    <td className="fw-semibold">#{p.order_number || `ORD-${p.order_id}`}</td>
                    <td>{p.customer_name || 'Customer'}</td>
                    <td>
                      <span className="badge bg-light text-dark border">
                        <i className="fas fa-wallet me-1 text-accent"></i>
                        {p.payment_method}
                      </span>
                    </td>
                    <td className="font-monospace small text-muted">{p.transaction_id || 'N/A'}</td>
                    <td className="fw-bold" style={{ color: 'var(--accent)' }}>
                      {Number(p.amount).toLocaleString()} FRW
                    </td>
                    <td>
                      <span className={`badge rounded-pill ${p.status === 'Paid' ? 'bg-success' : 'bg-warning text-dark'}`} style={{ fontSize: '0.72rem' }}>
                        {p.status}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.85rem', color: 'var(--text3)' }}>
                      {new Date(p.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={8} className="text-center py-4 text-muted">
                    No payment records found.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
