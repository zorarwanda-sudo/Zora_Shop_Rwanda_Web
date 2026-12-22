'use client';

import React, { Suspense, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get('token') || '';
  const [token, setToken] = useState(initialToken);
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMessage('');
    if (password.length < 6) {
      setError('Password must be at least 6 characters.');
      return;
    }
    if (password !== confirm) {
      setError('Passwords do not match.');
      return;
    }
    setLoading(true);
    try {
      const res = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') {
        throw new Error(data.message || 'Unable to reset password.');
      }
      setMessage(data.message);
      setPassword('');
      setConfirm('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div
      className="card border-0 shadow-sm p-4 p-md-5 w-100"
      style={{ maxWidth: '460px', background: 'var(--card)', borderRadius: '18px' }}
    >
      <div className="text-center mb-4">
        <div
          className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-circle"
          style={{ width: '56px', height: '56px', background: 'var(--accent3)', color: 'var(--accent)' }}
        >
          <i className="fas fa-lock fa-lg"></i>
        </div>
        <h1 className="h4 fw-bold mb-1">Reset Password</h1>
        <p className="text-muted small mb-0">Choose a strong new password for your account.</p>
      </div>

      {message && (
        <div className="alert alert-success small">
          {message}{' '}
          <Link href="/login" className="fw-bold d-block mt-1">
            Sign in now &rarr;
          </Link>
        </div>
      )}
      {error && <div className="alert alert-danger small">{error}</div>}

      <form onSubmit={handleSubmit}>
        {!initialToken && (
          <div className="mb-3">
            <label className="form-label small fw-semibold">Reset Token</label>
            <input
              type="text"
              className="form-control"
              value={token}
              onChange={e => setToken(e.target.value)}
              required
            />
          </div>
        )}
        <div className="mb-3">
          <label className="form-label small fw-semibold">New Password</label>
          <input
            type="password"
            className="form-control"
            value={password}
            onChange={e => setPassword(e.target.value)}
            minLength={6}
            required
          />
        </div>
        <div className="mb-3">
          <label className="form-label small fw-semibold">Confirm New Password</label>
          <input
            type="password"
            className="form-control"
            value={confirm}
            onChange={e => setConfirm(e.target.value)}
            minLength={6}
            required
          />
        </div>
        <button type="submit" className="btn btn-primary w-100 fw-semibold py-2" disabled={loading}>
          {loading ? 'Updating...' : 'Update Password'}
        </button>
      </form>

      <div className="text-center mt-4 small">
        <Link href="/login" className="text-decoration-none">
          <i className="fas fa-arrow-left me-1"></i> Back to Sign In
        </Link>
      </div>
    </div>
  );
}

export default function ResetPasswordPage() {
  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg)' }}>
      <Header />
      <main className="container py-5 flex-grow-1 d-flex align-items-center justify-content-center">
        <Suspense fallback={<div className="spinner-border text-primary" />}>
          <ResetPasswordForm />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
