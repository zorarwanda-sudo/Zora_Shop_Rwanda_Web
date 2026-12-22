'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { useAuth } from '@/context/AuthContext';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function AuthModal({ isOpen, onClose }: AuthModalProps) {
  const { loginWithServer, registerWithServer } = useAuth();
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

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
    onClose();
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
    onClose();
  };

  return (
    <div
      className="modal-overlay open"
      id="authModal"
      onClick={e => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="modal-box">
        <button
          onClick={onClose}
          type="button"
          style={{
            position: 'absolute',
            top: '1rem',
            right: '1rem',
            background: 'none',
            border: 'none',
            color: 'var(--text3)',
            fontSize: '1.1rem',
            cursor: 'pointer'
          }}
          aria-label="Close"
        >
          <i className="fas fa-times"></i>
        </button>

        <div className="modal-title">Welcome Back</div>
        <p className="text-sm text-muted-custom mb-3" style={{ fontSize: '0.85rem' }}>
          Sign in to your account or create a new one.
        </p>

        <div className="modal-tabs">
          <button
            type="button"
            className={`modal-tab-btn ${activeTab === 'login' ? 'active' : ''}`}
            onClick={() => {
              setError('');
              setActiveTab('login');
            }}
          >
            Login
          </button>
          <button
            type="button"
            className={`modal-tab-btn ${activeTab === 'register' ? 'active' : ''}`}
            onClick={() => {
              setError('');
              setActiveTab('register');
            }}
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
                placeholder="name@zora-shopping.com"
                required
              />
              <div className="d-flex justify-content-between align-items-center">
                <label className="form-label-custom">Password</label>
                <Link href="/forgot-password" className="auth-forgot-link">Forgot password?</Link>
              </div>
              <input
                className="form-input"
                type="password"
                value={password}
                onChange={e => setPassword(e.target.value)}
                placeholder="••••••••"
                minLength={8}
                required
              />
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
      </div>
    </div>
  );
}
