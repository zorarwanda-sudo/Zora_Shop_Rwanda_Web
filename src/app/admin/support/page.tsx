'use client';

import React, { useState, useEffect } from 'react';

interface Ticket {
  id: number;
  customer_name: string;
  customer_email: string;
  subject: string;
  message: string;
  status: string;
  created_at: string;
}

export default function AdminSupportPage() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/support')
      .then((r) => r.json())
      .then((d) => {
        if (d.tickets) setTickets(d.tickets);
      })
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="admin-page-container">
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <div>
          <h2 className="admin-page-title m-0" style={{ fontFamily: "'Playfair Display', serif", color: 'var(--primary)', fontWeight: 700 }}>
            <i className="fas fa-headset me-2 text-accent"></i> Customer Support & Inquiries
          </h2>
          <small className="text-muted">Manage customer queries, delivery questions, and support tickets.</small>
        </div>
      </div>

      <div className="dashboard-card">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="text-uppercase text-muted" style={{ fontSize: '0.72rem', letterSpacing: '1px' }}>
              <tr>
                <th>Ticket ID</th>
                <th>Customer</th>
                <th>Email</th>
                <th>Subject</th>
                <th>Message</th>
                <th>Status</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-4 text-muted">
                    Loading tickets...
                  </td>
                </tr>
              ) : tickets.length > 0 ? (
                tickets.map((t) => (
                  <tr key={t.id}>
                    <td className="fw-bold" style={{ color: 'var(--primary)' }}>#{t.id}</td>
                    <td className="fw-semibold">{t.customer_name}</td>
                    <td style={{ fontSize: '0.85rem' }}>{t.customer_email}</td>
                    <td className="fw-bold text-truncate" style={{ maxWidth: '180px' }}>{t.subject}</td>
                    <td className="small text-muted text-truncate" style={{ maxWidth: '240px' }}>{t.message}</td>
                    <td>
                      <span className={`badge rounded-pill ${t.status === 'closed' ? 'bg-secondary' : 'bg-warning text-dark'}`} style={{ fontSize: '0.72rem' }}>
                        {t.status}
                      </span>
                    </td>
                    <td style={{ fontSize: '0.85rem', color: 'var(--text3)' }}>
                      {new Date(t.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="text-center py-5 text-muted">
                    <i className="fas fa-inbox fa-3x mb-3 text-muted" style={{ opacity: 0.4 }}></i>
                    <div>No support tickets at this time. Customer inquiries from contact form will appear here.</div>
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
