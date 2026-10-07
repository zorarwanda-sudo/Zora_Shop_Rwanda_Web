'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';
import { useTheme } from '@/context/ThemeContext';

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading, loginWithServer, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState(searchParams.get('error') || '');
  const [msg, setMsg] = useState(searchParams.get('msg') || '');
  const [submitting, setSubmitting] = useState(false);

  // If already logged in as admin or store manager, redirect directly to dashboard
  useEffect(() => {
    if (!authLoading && user && (user.role === 'admin' || user.role === 'store_manager')) {
      router.replace('/admin');
    }
  }, [authLoading, user, router]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setMsg('');
    setSubmitting(true);

    try {
      const result = await loginWithServer(email, password);
      if (result.success && result.user && ['admin', 'store_manager'].includes(result.user.role)) {
        router.replace('/admin');
      } else if (result.success) {
        await logout();
        setError('Access denied. Use an administrator account.');
      } else {
        setError(result.error || 'Invalid email or password.');
      }
    } catch {
      setError('An unexpected error occurred during login.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <div className="split-layout">
        <button
          type="button"
          className="admin-login-theme-toggle"
          onClick={toggleTheme}
          aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} mode`}
          aria-pressed={theme === 'dark'}
        >
          <i className={`fas fa-${theme === 'dark' ? 'sun' : 'moon'}`} aria-hidden="true"></i>
        </button>

        {/* Left Branding Side */}
        <div className="split-left">
          <h1>ZORA</h1>
          <p>Admin Portal</p>
        </div>

        {/* Right Form Side */}
        <div className="split-right">
          <div className="login-form-container">
            <div className="login-header">
              <h2>Welcome Back</h2>
              <p>Please enter your credentials to access the dashboard.</p>
            </div>

            {error && (
              <div
                className="alert alert-danger mb-4"
                style={{
                  fontSize: '0.85rem',
                  padding: '12px',
                  borderRadius: '8px',
                  borderLeft: '4px solid #e05555',
                  background: 'rgba(224,85,85,0.1)',
                  color: '#e05555',
                  borderTop: 'none',
                  borderRight: 'none',
                  borderBottom: 'none'
                }}
              >
                <i className="fas fa-exclamation-circle me-2"></i>
                {error}
              </div>
            )}

            {msg && (
              <div
                className="alert alert-success mb-4"
                style={{
                  fontSize: '0.85rem',
                  padding: '12px',
                  borderRadius: '8px',
                  borderLeft: '4px solid #4caf7d',
                  background: 'rgba(76,175,125,0.1)',
                  color: '#4caf7d',
                  borderTop: 'none',
                  borderRight: 'none',
                  borderBottom: 'none'
                }}
              >
                <i className="fas fa-check-circle me-2"></i>
                {msg}
              </div>
            )}

            <form onSubmit={handleSubmit}>
              <div style={{ marginBottom: '1.35rem' }}>
                <label className="form-label-custom">Email Address</label>
                <div className="custom-input-box">
                  <i className="fas fa-envelope input-icon-left"></i>
                  <input
                    className="custom-input-field"
                    type="email"
                    name="email"
                    placeholder="admin@zora.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    required
                    autoComplete="email"
                  />
                </div>
              </div>

              <div style={{ marginBottom: '1.35rem' }}>
                <label className="form-label-custom">Password</label>
                <div className="custom-input-box">
                  <i className="fas fa-lock input-icon-left"></i>
                  <input
                    className="custom-input-field has-trailing-btn"
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    required
                    autoComplete="current-password"
                  />
                  <button
                    type="button"
                    className="password-toggle-btn"
                    onClick={() => setShowPassword(!showPassword)}
                    aria-label="Toggle password visibility"
                  >
                    <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`}></i>
                  </button>
                </div>
              </div>

              <button type="submit" className="btn-login" disabled={submitting}>
                {submitting ? (
                  <>
                    <span className="spinner-border spinner-border-sm me-2" role="status" aria-hidden="true"></span>
                    LOGGING IN...
                  </>
                ) : (
                  <>
                    <i className="fas fa-sign-in-alt me-2"></i> LOGIN TO DASHBOARD
                  </>
                )}
              </button>

              <Link
                href="/"
                className="d-block text-center mt-4 text-decoration-none"
                style={{ color: '#64748b', fontSize: '0.85rem', fontWeight: 500 }}
              >
                <i className="fas fa-arrow-left me-1"></i> Return to Main Site
              </Link>
            </form>
          </div>
        </div>
      </div>
    </>
  );
}

export default function AdminLoginPage() {
  return (
    <Suspense
      fallback={
        <div className="d-flex align-items-center justify-content-center vh-100 bg-white">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
      }
    >
      <AdminLoginForm />
    </Suspense>
  );
}
