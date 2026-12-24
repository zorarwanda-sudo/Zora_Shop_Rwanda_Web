'use client';

import React, { useState, useEffect, useCallback } from 'react';
import Link from 'next/link';
import Swal from 'sweetalert2';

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
  const [clearing, setClearing] = useState(false);

  const loadNotifications = useCallback(() => {
    setLoading(true);
    fetch('/api/admin/notifications')
      .then((r) => r.json())
      .then((d) => {
        if (d.notifications) setNotifications(d.notifications);
      })
      .catch((e) => console.error(e))
      .finally(() => setLoading(false));
  }, []);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications]);

  const handleClearAll = async () => {
    if (!notifications.length) return;
    const confirm = await Swal.fire({
      title: 'Clear all notifications?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#dc3545',
      confirmButtonText: 'Yes, Clear All',
    });
    if (!confirm.isConfirmed) return;

    setClearing(true);
    try {
      const res = await fetch('/api/admin/notifications', { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') {
        throw new Error(data.message || 'Failed to clear notifications.');
      }
      setNotifications([]);
      Swal.fire({ toast: true, position: 'top-end', icon: 'success', title: 'Notifications cleared', timer: 1600, showConfirmButton: false });
    } catch (err) {
      Swal.fire('Error', err instanceof Error ? err.message : 'Unable to clear notifications.', 'error');
    } finally {
      setClearing(false);
    }
  };

  const getVisual = (msg: string) => {
    const lower = msg.toLowerCase();
    if (lower.includes('order')) {
      return { icon: 'fas fa-shopping-cart text-primary', bg: 'rgba(1, 42, 94, 0.1)' };
    }
    if (lower.includes('user')) {
      return { icon: 'fas fa-user text-success', bg: 'rgba(76, 175, 125, 0.1)' };
    }
    if (lower.includes('stock')) {
      return { icon: 'fas fa-exclamation-triangle text-danger', bg: 'rgba(220, 53, 69, 0.1)' };
    }
    return { icon: 'fas fa-info-circle text-info', bg: 'rgba(23, 162, 184, 0.1)' };
  };

  return (
    <div>
      <div className="d-flex justify-content-end align-items-center mb-2">
        <button
          type="button"
          className="btn btn-sm btn-outline-danger"
          onClick={handleClearAll}
          disabled={clearing || notifications.length === 0}
        >
          <i className="fas fa-trash-alt me-1"></i> {clearing ? 'Clearing...' : 'Clear All'}
        </button>
      </div>

      <div className="admin-card overflow-hidden p-0">
        {loading ? (
          <div className="text-center text-muted py-5">
            <div className="spinner-border spinner-border-sm text-primary me-2"></div> Loading notifications...
          </div>
        ) : notifications.length === 0 ? (
          <div className="text-center text-muted py-5">
            <i className="far fa-bell-slash fa-3x mb-3 d-block text-muted" style={{ opacity: 0.5 }}></i>
            No recent notifications or activities.
          </div>
        ) : (
          <ul className="list-group list-group-flush">
            {notifications.map((row) => {
              const v = getVisual(row.message);
              return (
                <li
                  key={row.id}
                  className="list-group-item bg-transparent p-3 px-4 border-bottom"
                  style={{ borderColor: 'var(--border)' }}
                >
                  <div className="d-flex align-items-start gap-3">
                    <div
                      className="rounded-circle d-flex align-items-center justify-content-center flex-shrink-0"
                      style={{ width: '42px', height: '42px', background: v.bg }}
                    >
                      <i className={`${v.icon} fs-6`}></i>
                    </div>
                    <div className="flex-grow-1">
                      <p className="mb-1 fw-bold" style={{ color: 'var(--text)', fontSize: '0.9rem' }}>
                        {!row.is_read && (
                          <span className="badge bg-primary me-2" style={{ fontSize: '0.6rem' }}>NEW</span>
                        )}
                        {row.message}
                      </p>
                      <small className="text-muted">
                        <i className="far fa-clock me-1"></i>{' '}
                        {new Date(row.created_at).toLocaleString('en-US', {
                          month: 'short',
                          day: '2-digit',
                          year: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        })}
                      </small>
                    </div>
                    {row.link && row.link !== '#' && (
                      <Link
                        href={row.link.startsWith('/') ? row.link : `/${row.link}`}
                        className="btn-action-dots"
                        title="View Details"
                      >
                        <i className="fas fa-eye text-primary"></i>
                      </Link>
                    )}
                  </div>
                </li>
              );
            })}
          </ul>
        )}
      </div>
    </div>
  );
}
