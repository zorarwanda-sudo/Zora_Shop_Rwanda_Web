'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';

interface NotificationItem {
  id: number;
  message: string;
  link: string;
  is_read: boolean;
  created_at: string;
}

export default function AdminNotificationsPage() {
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch('/api/admin/notifications')
      .then((r) => r.json())
      .then((d) => {
        if (d.notifications) setNotifications(d.notifications);
      })
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="admin-page-container">
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <div>
          <h2 className="admin-page-title m-0" style={{ fontFamily: "'Playfair Display', serif", color: 'var(--primary)', fontWeight: 700 }}>
            <i className="fas fa-bell me-2 text-accent"></i> System Notifications & Alerts
          </h2>
          <small className="text-muted">Order notifications, stock warnings, and store updates.</small>
        </div>
      </div>

      <div className="dashboard-card">
        {loading ? (
          <div className="text-center py-4 text-muted">Loading notifications...</div>
        ) : notifications.length > 0 ? (
          <div className="d-flex flex-column">
            {notifications.map((n) => (
              <div key={n.id} className="list-item py-3">
                <div
                  style={{
                    width: '38px',
                    height: '38px',
                    borderRadius: '50%',
                    background: n.is_read ? 'var(--bg3)' : 'rgba(251, 124, 0, 0.1)',
                    color: n.is_read ? 'var(--text2)' : 'var(--accent)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    flexShrink: 0,
                  }}
                >
                  <i className="fas fa-bell"></i>
                </div>
                <div className="list-info">
                  <div className="d-flex justify-content-between align-items-center mb-1">
                    <span className="fw-semibold" style={{ color: 'var(--primary)', fontSize: '0.9rem' }}>
                      {n.message}
                    </span>
                    <span className="small text-muted">
                      {new Date(n.created_at).toLocaleDateString('en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </div>
                  {n.link && n.link !== '#' && (
                    <Link href={n.link.startsWith('/') ? n.link : `/${n.link}`} className="small text-accent text-decoration-none">
                      <i className="fas fa-arrow-right me-1"></i> View Details
                    </Link>
                  )}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="text-center py-5 text-muted">
            <i className="fas fa-bell-slash fa-3x mb-3 text-muted" style={{ opacity: 0.4 }}></i>
            <div>No notifications found.</div>
          </div>
        )}
      </div>
    </div>
  );
}
