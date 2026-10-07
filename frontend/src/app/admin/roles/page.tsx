'use client';

import React, { useState, useEffect } from 'react';

interface UserItem {
  id: number;
  first_name: string;
  last_name: string;
  email: string;
  role: string;
  phone?: string;
  created_at: string;
}

export default function AdminRolesPage() {
  const [users, setUsers] = useState<UserItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/roles')
      .then((r) => r.json())
      .then((d) => {
        if (d.users) setUsers(d.users);
      })
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  }, []);

  const roleColor = (role: string) => {
    switch (role) {
      case 'admin':
        return 'bg-danger text-white';
      case 'store_manager':
        return 'bg-primary text-white';
      case 'rider':
        return 'bg-warning text-dark';
      default:
        return 'bg-secondary text-white';
    }
  };

  return (
    <div className="admin-page-container">
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <div>
          <h2 className="admin-page-title m-0" style={{ fontFamily: "'Playfair Display', serif", color: 'var(--primary)', fontWeight: 700 }}>
            <i className="fas fa-user-shield me-2 text-accent"></i> Roles & Permissions
          </h2>
          <small className="text-muted">Manage system administrators, store managers, riders, and role capabilities.</small>
        </div>
      </div>

      <div className="dashboard-card">
        <div className="table-responsive">
          <table className="table table-hover align-middle mb-0">
            <thead className="text-uppercase text-muted" style={{ fontSize: '0.72rem', letterSpacing: '1px' }}>
              <tr>
                <th>ID</th>
                <th>Name</th>
                <th>Email</th>
                <th>Phone</th>
                <th>Role</th>
                <th>Permissions</th>
                <th>Joined</th>
              </tr>
            </thead>
            <tbody>
              {loading ? (
                <tr>
                  <td colSpan={7} className="text-center py-4 text-muted">
                    Loading users...
                  </td>
                </tr>
              ) : users.length > 0 ? (
                users.map((u) => (
                  <tr key={u.id}>
                    <td className="fw-bold" style={{ color: 'var(--primary)' }}>#{u.id}</td>
                    <td className="fw-semibold">
                      <i className="fas fa-user-circle me-2 text-muted"></i>
                      {u.first_name} {u.last_name}
                    </td>
                    <td style={{ fontSize: '0.85rem' }}>{u.email}</td>
                    <td style={{ fontSize: '0.85rem' }}>{u.phone || 'N/A'}</td>
                    <td>
                      <span className={`badge rounded-pill px-2 py-1 ${roleColor(u.role)}`} style={{ fontSize: '0.72rem' }}>
                        {u.role.replace('_', ' ').toUpperCase()}
                      </span>
                    </td>
                    <td className="small text-muted">
                      {u.role === 'admin'
                        ? 'Full System Access'
                        : u.role === 'store_manager'
                        ? 'Products & Orders Management'
                        : u.role === 'rider'
                        ? 'Delivery Dispatch Portal'
                        : 'Customer Storefront'}
                    </td>
                    <td style={{ fontSize: '0.85rem', color: 'var(--text3)' }}>
                      {new Date(u.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={7} className="text-center py-4 text-muted">
                    No users found.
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
