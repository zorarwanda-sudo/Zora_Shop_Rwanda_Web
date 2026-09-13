'use client';

import React, { useState, useEffect, Suspense } from 'react';
import { useRouter, useSearchParams } from 'next/navigation';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';

function AdminLoginForm() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { user, loading: authLoading, loginWithServer } = useAuth();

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
      if (result.success) {
        router.replace('/admin');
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
      <style>{`
        .split-layout {
          display: flex;
          min-height: 100vh;
          width: 100%;
          font-family: 'DM Sans', sans-serif;
          background-color: #ffffff;
          position: absolute;
          top: 0;
          
          
        }
        .split-left {
          flex: 1.1;
          background: linear-gradient(135deg, #02387e 0%, #012a5e 100%);
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          color: #ffffff;
          padding: 3rem;
          position: relative;
          overflow: hidden;
        }
        .split-left::before {
          content: '';
          position: absolute;
          top: 0; left: 0; right: 0; bottom: 0;
          background: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='100' height='100' opacity='0.08'%3E%3Ccircle cx='50' cy='50' r='38' fill='white'/%3E%3C/svg%3E") repeat;
          background-size: 80px 80px;
          pointer-events: none;
        }
        .split-left h1 {
          font-family: 'Playfair Display', serif;
          font-size: clamp(3.5rem, 5vw, 4.8rem);
          font-weight: 900;
          letter-spacing: 3px;
          margin-bottom: 0.4rem;
          z-index: 1;
          color: #ffffff;
          line-height: 1;
          text-align: center;
        }
        .split-left p {
          font-size: 0.95rem;
          font-weight: 600;
          letter-spacing: 4px;
          text-transform: uppercase;
          z-index: 1;
          color: #93c5fd;
          margin: 0;
          text-align: center;
        }
        .split-right {
          flex: 1;
          display: flex;
          flex-direction: column;
          justify-content: center;
          align-items: center;
          background-color: #ffffff;
          padding: 3rem 2.5rem;
        }
        .login-form-container {
          width: 100%;
          max-width: 440px;
        }
        .login-header {
          margin-bottom: 2.2rem;
          text-align: center;
        }
        .login-header h2 {
          font-weight: 800;
          font-size: 1.85rem;
          color: #012a5e;
          margin-bottom: 0.4rem;
          letter-spacing: -0.5px;
        }
        .login-header p {
          color: #64748b;
          font-size: 0.92rem;
          margin: 0;
        }
        .form-label-custom {
          font-size: 0.72rem;
          font-weight: 700;
          color: #475569;
          text-transform: uppercase;
          letter-spacing: 0.5px;
          margin-bottom: 8px;
          display: block;
        }

        /* Modern Input Design */
        .custom-input-box {
          position: relative;
          display: flex;
          align-items: center;
          width: 100%;
          background: #edf3fc;
          border: 1.5px solid transparent;
          border-radius: 8px;
          transition: all 0.25s ease;
        }
        .custom-input-box:focus-within {
          border-color: #2563eb;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.12);
          background: #ffffff;
        }
        .custom-input-box .input-icon-left {
          position: absolute;
          left: 16px;
          color: #94a3b8;
          font-size: 0.95rem;
          pointer-events: none;
          transition: color 0.2s ease;
          z-index: 2;
        }
        .custom-input-box:focus-within .input-icon-left {
          color: #2563eb;
        }
        .custom-input-field {
          width: 100%;
          padding: 0.85rem 1rem 0.85rem 2.85rem;
          background: transparent;
          border: none;
          outline: none;
          font-size: 0.95rem;
          color: #1e293b;
          font-weight: 500;
          border-radius: 8px;
          box-sizing: border-box;
        }
        .custom-input-field.has-trailing-btn {
          padding-right: 2.85rem;
        }
        .custom-input-field::placeholder {
          color: #94a3b8;
          font-weight: 400;
        }
        .password-toggle-btn {
          position: absolute;
          right: 8px;
          top: 50%;
          transform: translateY(-50%);
          background: transparent;
          border: none;
          padding: 6px 10px;
          color: #94a3b8;
          cursor: pointer;
          font-size: 0.95rem;
          display: flex;
          align-items: center;
          justify-content: center;
          border-radius: 6px;
          transition: all 0.2s ease;
          z-index: 2;
        }
        .password-toggle-btn:hover {
          color: #2563eb;
          background: rgba(37, 99, 235, 0.08);
        }

        .btn-login {
          background: #2563eb;
          color: #ffffff;
          border: none;
          width: 100%;
          padding: 0.85rem;
          border-radius: 8px;
          font-weight: 700;
          font-size: 0.88rem;
          cursor: pointer;
          transition: all 0.2s ease;
          text-transform: uppercase;
          letter-spacing: 0.8px;
          margin-top: 1.6rem;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          box-shadow: 0 4px 12px rgba(37, 99, 235, 0.25);
        }
        .btn-login:hover:not(:disabled) {
          background: #1d4ed8;
          transform: translateY(-1px);
          box-shadow: 0 6px 18px rgba(37, 99, 235, 0.35);
        }
        .btn-login:disabled {
          opacity: 0.7;
          cursor: not-allowed;
        }
        @media (max-width: 768px) {
          .split-left {
            display: none;
          }
          .split-right {
            padding: 2rem 1.5rem;
          }
        }
      `}</style>

      <div className="split-layout">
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
