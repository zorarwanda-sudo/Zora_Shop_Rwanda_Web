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

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setLoading(true);
    setError('');
    setMessage('');
    setResetToken('');

    try {
      const response = await fetch('/api/auth/forgot-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: email.trim() }),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') {
        throw new Error(data.message || 'Unable to process your request.');
      }
      setMessage(data.message);
      if (data.reset_token) setResetToken(data.reset_token);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to process your request.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="d-flex flex-column min-vh-100" style={{ background: 'var(--bg)' }}>
      <Header />
      <main className="container py-5 flex-grow-1 d-flex align-items-center justify-content-center" style={{ minHeight: '70vh' }}>
        <section className="modal-box php-auth-card" aria-labelledby="forgot-password-title">
          <h1 id="forgot-password-title" className="modal-title">Forgot Password</h1>
          <p className="text-sm text-muted-custom mb-3" style={{ fontSize: '0.85rem' }}>
            Enter your email address and we will send you a link to reset your password.
          </p>

          {message && (
            <div className="php-auth-alert php-auth-alert-success mb-3" role="status">
              <i className="fas fa-check-circle me-1" aria-hidden="true"></i> {message}
              {resetToken && (
                <div className="mt-2 pt-2 border-top">
                  <Link href={`/reset-password?token=${encodeURIComponent(resetToken)}`} className="fw-bold">
                    Continue to reset password &rarr;
                  </Link>
                </div>
              )}
            </div>
          )}
          {error && (
            <div className="php-auth-alert php-auth-alert-danger mb-3" role="alert">
              <i className="fas fa-exclamation-circle me-1" aria-hidden="true"></i> {error}
            </div>
          )}

          <nav className="modal-tabs" aria-label="Account">
            <Link className="modal-tab-btn text-decoration-none" href="/login">Login</Link>
            <Link className="modal-tab-btn text-decoration-none" href="/login?tab=register">Register</Link>
            <span className="modal-tab-btn active" aria-current="page">Forgot Password</span>
          </nav>

          <form onSubmit={handleSubmit}>
            <label className="form-label-custom" htmlFor="forgot-email">Email Address</label>
            <input
              id="forgot-email"
              className="form-input mb-3"
              type="email"
              value={email}
              onChange={event => setEmail(event.target.value)}
              placeholder="name@zora-shopping.com"
              autoComplete="email"
              required
              autoFocus
            />
            <button type="submit" className="btn-primary-full mt-2" disabled={loading}>
              {loading ? 'Sending…' : 'Send Reset Link'}
            </button>
          </form>

          <div className="text-center mt-3 pt-1">
            <Link href="/login" className="auth-back-link">
              <i className="fas fa-arrow-left me-1" aria-hidden="true"></i>Back to Login
            </Link>
          </div>
        </section>
      </main>
      <Footer />
    </div>
  );
}
