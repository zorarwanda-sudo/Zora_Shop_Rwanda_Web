'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useAuth } from '@/context/AuthContext';

export default function LoginPage() {
  const router = useRouter();
  const { loginWithServer, registerWithServer } = useAuth();
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const result = await loginWithServer(email, password);
    setSubmitting(false);
    if (!result.success) {
      setError(result.error || 'Unable to sign in.');
      return;
    }
    router.push('/');
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSubmitting(true);
    const result = await registerWithServer(firstName, lastName, email, password);
    setSubmitting(false);
    if (!result.success) {
      setError(result.error || 'Unable to create your account.');
      return;
    }
    router.push('/');
  };

  return (
    <>
      <Header />

      <div className="container py-5 d-flex align-items-center justify-content-center" style={{ minHeight: '70vh' }}>
        <div className="modal-box" style={{ margin: 0, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <div className="modal-title text-center">Welcome Back</div>
          <p className="text-sm text-muted-custom mb-3 text-center" style={{ fontSize: '0.85rem' }}>
            Sign in to your account or create a new one.
          </p>

          <div className="modal-tabs">
            <button
              type="button"
              className={`modal-tab-btn ${activeTab === 'login' ? 'active' : ''}`}
              onClick={() => setActiveTab('login')}
            >
              Sign In
            </button>
            <button
              type="button"
              className={`modal-tab-btn ${activeTab === 'register' ? 'active' : ''}`}
              onClick={() => setActiveTab('register')}
            >
              Register
            </button>
          </div>

          {activeTab === 'login' ? (
            <div className="modal-tab-panel active" id="loginPanel">
              <form onSubmit={handleSignIn}>
                <label className="form-label-custom">Email Address</label>
                <input
                  className="form-input mb-3"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
                <label className="form-label-custom">Password</label>
                <input
                  className="form-input"
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  minLength={8}
                  required
                />
                <div className="d-flex justify-content-end mt-2">
                  <Link href="/forgot-password" className="small text-decoration-none">
                    Forgot password?
                  </Link>
                </div>
                <button type="submit" className="btn-primary-full" disabled={submitting}>
                  {submitting ? 'Signing in...' : 'Sign In'}
                </button>
              </form>
            </div>
          ) : (
            <div className="modal-tab-panel active" id="registerPanel">
              <form onSubmit={handleRegister}>
                <div className="row g-2">
                  <div className="col-6">
                    <label className="form-label-custom">First Name</label>
                    <input
                      className="form-input"
                      type="text"
                      value={firstName}
                      onChange={e => setFirstName(e.target.value)}
                      placeholder="John"
                      required
                    />
                  </div>
                  <div className="col-6">
                    <label className="form-label-custom">Last Name</label>
                    <input
                      className="form-input"
                      type="text"
                      value={lastName}
                      onChange={e => setLastName(e.target.value)}
                      placeholder="Doe"
                      required
                    />
                  </div>
                </div>
                <label className="form-label-custom mt-3">Email Address</label>
                <input
                  className="form-input mb-3"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="you@example.com"
                  required
                />
                <label className="form-label-custom">Password</label>
                <input
                  className="form-input"
                  type="password"
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="Min. 8 characters"
                  minLength={8}
                  required
                />
                <button type="submit" className="btn-primary-full mt-3" disabled={submitting}>
                  {submitting ? 'Creating account...' : 'Create Account'}
                </button>
              </form>
            </div>
          )}

          {error && <div className="alert alert-danger mt-3 mb-0 py-2 small" role="alert">{error}</div>}

          <div className="text-center mt-3">
            <Link href="/" className="small text-muted" style={{ textDecoration: 'none' }}>
              &larr; Back to Shopping
            </Link>
          </div>
        </div>
      </div>

      <Footer />
    </>
  );
}
