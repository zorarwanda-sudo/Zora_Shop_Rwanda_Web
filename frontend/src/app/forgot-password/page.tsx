'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

export default function ForgotPasswordPage() {
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [resetToken, setResetToken] = useState('');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    setResetToken('');
    try {
      const res = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email }),
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success') {
        throw new Error(data.message || 'Unable to process request.');
      }
      setMessage(data.message);
      if (data.reset_token) setResetToken(data.reset_token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Something went wrong.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg)' }}>
      <Header />
      <main className="container py-5 flex-grow-1 d-flex align-items-center justify-content-center">
        <div
          className="card border-0 shadow-sm p-4 p-md-5 w-100"
          style={{ maxWidth: '460px', background: 'var(--card)', borderRadius: '18px' }}
        >
          <div className="text-center mb-4">
            <div
              className="mx-auto mb-3 d-flex align-items-center justify-content-center rounded-circle"
              style={{ width: '56px', height: '56px', background: 'var(--accent3)', color: 'var(--accent)' }}
            >
              <i className="fas fa-key fa-lg"></i>
            </div>
            <h1 className="h4 fw-bold mb-1">Forgot Password</h1>
            <p className="text-muted small mb-0">
              Enter your email address and we will help you reset your password.
            </p>
          </div>

          {message && (
            <div className="alert alert-success small">
              {message}
              {resetToken && (
                <div className="mt-2 pt-2 border-top">
                  <Link href={`/reset-password?token=${encodeURIComponent(resetToken)}`} className="fw-bold">
                    Continue to reset password &rarr;
                  </Link>
                </div>
              )}
            </div>
          )}
          {error && <div className="alert alert-danger small">{error}</div>}

          <form onSubmit={handleSubmit}>
            <div className="mb-3">
              <label className="form-label small fw-semibold">Email Address</label>
              <input
                type="email"
                className="form-control"
                placeholder="you@example.com"
                value={email}
                onChange={e => setEmail(e.target.value)}
                required
              />
            </div>
            <button type="submit" className="btn btn-primary w-100 fw-semibold py-2" disabled={loading}>
              {loading ? 'Sending...' : 'Request Reset Link'}
            </button>
          </form>

          <div className="text-center mt-4 small">
            <Link href="/login" className="text-decoration-none">
              <i className="fas fa-arrow-left me-1"></i> Back to Sign In
            </Link>
          </div>
        </div>
      </main>
      <Footer />
    </div>
  );
}
