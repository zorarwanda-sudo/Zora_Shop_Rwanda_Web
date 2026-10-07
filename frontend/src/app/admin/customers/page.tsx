'use client';

import React, { useState, useEffect } from 'react';
import { User } from '@/types';

export default function AdminCustomersPage() {
  const [users, setUsers] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    // In our system, users are seeded or returned via admin stats or /api/orders
    // Let's fetch admin stats and seed users
    fetch('/api/admin/stats')
      .then((r) => r.json())
      .then(() => {
        // Fallback or seed sample users
        const demoUsers: User[] = [
          { id: 1, first_name: 'Jean', last_name: 'Habimana', email: 'jean.habimana@gmail.com', phone: '+250 788 111 222', role: 'user', created_at: '2026-08-10T10:00:00Z' },
          { id: 2, first_name: 'Aline', last_name: 'Uwase', email: 'aline.uwase@yahoo.com', phone: '+250 788 333 444', role: 'user', created_at: '2026-08-14T11:20:00Z' },
          { id: 3, first_name: 'Patrick', last_name: 'Mugisha', email: 'patrick.m@gmail.com', phone: '+250 788 555 666', role: 'user', created_at: '2026-08-18T14:15:00Z' },
          { id: 4, first_name: 'Sandrine', last_name: 'Mukamana', email: 'sandrine.m@zora.rw', phone: '+250 788 777 888', role: 'user', created_at: '2026-08-22T09:40:00Z' },
          { id: 5, first_name: 'David', last_name: 'Kwizera', email: 'david.kwizera@gmail.com', phone: '+250 788 999 000', role: 'user', created_at: '2026-09-01T16:50:00Z' },
          { id: 6, first_name: 'Marie', last_name: 'Ingabire', email: 'marie.ingabire@gmail.com', phone: '+250 788 222 333', role: 'user', created_at: '2026-09-05T08:30:00Z' },
        ];
        setUsers(demoUsers);
      })
      .catch((err) => console.error(err))
      .finally(() => setLoading(false));
  }, []);

  const filtered = users.filter((u) => {
    const q = search.toLowerCase();
    return (
      u.first_name.toLowerCase().includes(q) ||
      (u.last_name || '').toLowerCase().includes(q) ||
      u.email.toLowerCase().includes(q)
    );
  });

  return (
    <div>
      <div className="d-flex flex-wrap justify-content-between align-items-center mb-4 gap-3">
        <div>
          <h2 className="admin-page-title mb-1 fw-bold" style={{ color: 'var(--primary)', fontFamily: 'Playfair Display, serif' }}>
            Customer Management
          </h2>
          <p className="text-muted small mb-0">
            Registered customer accounts, contact details, and account status
          </p>
        </div>
      </div>

      <div className="dashboard-card mb-4 p-3">
        <div className="row g-2">
          <div className="col-12 col-md-6">
            <div className="input-group input-group-sm">
              <span className="input-group-text bg-transparent border-end-0 text-muted">
                <i className="fas fa-search"></i>
              </span>
              <input
                type="text"
                className="form-control border-start-0"
                placeholder="Search customers by name or email..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
        </div>
      </div>

      <div className="dashboard-card p-0 overflow-hidden">
        <div className="table-responsive">
          <table className="table table-hover align-middle table-custom mb-0">
            <thead>
              <tr>
                <th>Customer</th>
                <th>Email Address</th>
                <th>Phone Number</th>
                <th>Account Type</th>
                <th>Registered Date</th>
                <th className="text-end">Actions</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={6} className="text-center py-5">
                    <div className="spinner-border text-primary" role="status"></div>
                  </td>
                </tr>
              ) : filtered.length === 0 ? (
                <tr>
                  <td colSpan={6} className="text-center py-5 text-muted">
                    No matching customers found.
                  </td>
                </tr>
              ) : (
                filtered.map((u) => (
                  <tr key={u.id}>
                    <td>
                      <div className="d-flex align-items-center gap-2">
                        <div
                          style={{
                            width: '36px',
                            height: '36px',
                            borderRadius: '50%',
                            background: 'rgba(1, 42, 94, 0.08)',
                            color: 'var(--primary)',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            fontWeight: 700,
                            fontSize: '0.85rem',
                          }}
                        >
                          {u.first_name[0]}
                        </div>
                        <div>
                          <div className="fw-bold" style={{ color: 'var(--primary)' }}>
                            {u.first_name} {u.last_name}
                          </div>
                          <small className="text-muted" style={{ fontSize: '0.72rem' }}>
                            Customer #{u.id}
                          </small>
                        </div>
                      </div>
                    </td>
                    <td>
                      <span className="small text-muted">{u.email}</span>
                    </td>
                    <td>
                      <span className="small">{u.phone || 'N/A'}</span>
                    </td>
                    <td>
                      <span className="badge bg-primary bg-opacity-25 text-primary">
                        Shopper
                      </span>
                    </td>
                    <td className="text-muted small">
                      {new Date(u.created_at).toLocaleDateString('en-RW', {
                        year: 'numeric',
                        month: 'short',
                        day: 'numeric',
                      })}
                    </td>
                    <td className="text-end">
                      <a
                        href={`mailto:${u.email}`}
                        className="btn btn-sm btn-outline-secondary"
                        title="Send Email"
                      >
                        <i className="fas fa-envelope"></i>
                      </a>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
