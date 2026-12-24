'use client';

import React, { Suspense, useEffect, useState } from 'react';
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

type TokenStatus = 'checking' | 'valid' | 'invalid' | 'error' | 'complete';
const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;

function ResetPasswordForm() {
  const searchParams = useSearchParams();
  const initialToken = searchParams.get('token') || '';
  const [token, setToken] = useState(initialToken);
  const [tokenStatus, setTokenStatus] = useState<TokenStatus>('checking');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    setToken(initialToken);
    setError('');

    if (!initialToken) {
      setTokenStatus('invalid');
      return () => controller.abort();
    }

    setTokenStatus('checking');
    fetch(`/api/auth/reset-password?token=${encodeURIComponent(initialToken)}`, {
      signal: controller.signal,
    })
      .then(async response => {
        const data = await response.json();
        if (!response.ok || data.status !== 'success') {
          throw new Error(data.message || 'Unable to validate this reset link.');
        }
        if (!controller.signal.aborted) {
          setTokenStatus(data.valid ? 'valid' : 'invalid');
        }
      })
      .catch(requestError => {
        if (controller.signal.aborted) return;
        setTokenStatus('error');
        setError(requestError instanceof Error ? requestError.message : 'Unable to validate this reset link.');
      });

    return () => controller.abort();
  }, [initialToken]);

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError('');
    setMessage('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!STRONG_PASSWORD.test(password)) {
      setError('Use at least 8 characters with an uppercase letter, a number, and a symbol.');
      return;
    }

    setLoading(true);
    try {
      const response = await fetch('/api/auth/reset-password', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token, password }),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') {
        throw new Error(data.message || 'Unable to reset your password.');
      }
      setMessage(data.message);
      setPassword('');
      setConfirmPassword('');
      setTokenStatus('complete');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Unable to reset your password.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <section className="modal-box php-auth-card" aria-labelledby="reset-password-title">
      <h1 id="reset-password-title" className="modal-title">Reset Password</h1>
      <p className="text-sm text-muted-custom mb-4" style={{ fontSize: '0.85rem' }}>
        Create a secure new password for your account
      </p>

      {tokenStatus === 'checking' && (
        <div className="text-center py-4" role="status">
          <span className="spinner-border text-primary" aria-hidden="true"></span>
          <span className="visually-hidden">Checking reset link…</span>
        </div>
      )}
      {tokenStatus === 'invalid' && (
        <div className="php-auth-alert php-auth-alert-danger mb-4" role="alert">
          <i className="fas fa-exclamation-triangle me-1" aria-hidden="true"></i>
          This password reset link is invalid or has expired. Please request a new one.
        </div>
      )}
      {tokenStatus === 'error' && error && (
        <div className="php-auth-alert php-auth-alert-danger mb-4" role="alert">
          <i className="fas fa-exclamation-circle me-1" aria-hidden="true"></i> {error}
        </div>
      )}
      {message && (
        <div className="php-auth-alert php-auth-alert-success mb-3" role="status">
          <i className="fas fa-check-circle me-1" aria-hidden="true"></i> {message}{' '}
          <Link href="/login" className="fw-bold d-block mt-1">Sign in now &rarr;</Link>
        </div>
      )}
      {tokenStatus === 'valid' && (
        <>
          {error && (
            <div className="php-auth-alert php-auth-alert-danger mb-3" role="alert">
              <i className="fas fa-exclamation-circle me-1" aria-hidden="true"></i> {error}
            </div>
          )}
          <form onSubmit={handleSubmit}>
            <label className="form-label-custom" htmlFor="new-password">New Password</label>
            <div className="auth-password-wrap mb-3">
              <input
                id="new-password"
                className="form-input"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={event => setPassword(event.target.value)}
                placeholder="8+ chars, uppercase, number, symbol"
                autoComplete="new-password"
                minLength={8}
                required
                autoFocus
              />
              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowPassword(v => !v)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
              >
                <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
              </button>
            </div>
            <label className="form-label-custom" htmlFor="confirm-password">Confirm Password</label>
            <div className="auth-password-wrap mb-4">
              <input
                id="confirm-password"
                className="form-input"
                type={showConfirmPassword ? 'text' : 'password'}
                value={confirmPassword}
                onChange={event => setConfirmPassword(event.target.value)}
                placeholder="Confirm Password"
                autoComplete="new-password"
                minLength={8}
                required
              />
              <button
                type="button"
                className="auth-password-toggle"
                onClick={() => setShowConfirmPassword(v => !v)}
                aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
              >
                <i className={`fas ${showConfirmPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
              </button>
            </div>
            <button type="submit" className="btn-primary-full mt-2" disabled={loading}>
              {loading ? 'Updating…' : 'Reset Password'}
            </button>
          </form>
        </>
      )}
      {tokenStatus !== 'valid' && tokenStatus !== 'complete' && (
        <Link href="/forgot-password" className="btn-primary-full text-center text-decoration-none d-block">
          Request New Link
        </Link>
      )}

      <div className="text-center mt-4 pt-2">
        <Link href="/login" className="auth-back-link">
          <i className="fas fa-arrow-left me-1" aria-hidden="true"></i>Back to Login
        </Link>
      </div>
    </section>
  );
}

export default function ResetPasswordPage() {
  return (
    <div className="d-flex flex-column min-vh-100" style={{ background: 'var(--bg)' }}>
      <Header />
      <main className="container py-5 flex-grow-1 d-flex align-items-center justify-content-center">
        <Suspense fallback={<div className="spinner-border text-primary" role="status" />}>
          <ResetPasswordForm />
        </Suspense>
      </main>
      <Footer />
    </div>
  );
}
