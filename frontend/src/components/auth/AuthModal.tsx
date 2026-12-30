'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'login' | 'register' | 'forgot';
}

const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).{8,}$/;

export function AuthModal({ isOpen, onClose, initialTab = 'login' }: AuthModalProps) {
  const router = useRouter();
  const { loginWithServer, registerWithServer } = useAuth();
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'login' | 'register' | 'forgot'>(initialTab);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setActiveTab(initialTab);
      setError('');
      setSuccessMsg('');
      setResetToken('');
    }
  }, [initialTab, isOpen]);

  if (!isOpen) return null;

  const switchTab = (tab: 'login' | 'register' | 'forgot') => {
    setError('');
    setSuccessMsg('');
    setResetToken('');
    setActiveTab(tab);
  };

  const title =
    activeTab === 'register'
      ? t('create_account')
      : activeTab === 'forgot'
      ? 'Forgot Password'
      : t('welcome_back');

  const desc =
    activeTab === 'register'
      ? 'Join us today for exclusive offers and faster checkout.'
      : activeTab === 'forgot'
      ? 'Enter your email address and we will send you a link to reset your password.'
      : t('sign_in_desc');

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
    const role = result.user?.role;
    if (role === 'admin' || role === 'store_manager') {
      router.push('/admin');
    } else if (role === 'data_entry') {
      router.push('/admin/products');
    } else if (role === 'rider') {
      router.push('/rider');
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    if (password !== confirmPassword) {
      setError('Passwords do not match.');
      return;
    }
    if (!STRONG_PASSWORD.test(password)) {
      setError('Password must be at least 8 characters and include an uppercase letter, a number, and a symbol.');
      return;
    }
    setSubmitting(true);
    const result = await registerWithServer(firstName, lastName, email, password);
    setSubmitting(false);
    if (!result.success) {
      setError(result.error || 'Unable to create your account.');
      return;
    }
    onClose();
  };

  const handleForgot = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setResetToken('');
    setSubmitting(true);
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
      setSuccessMsg(data.message);
      if (data.reset_token) setResetToken(data.reset_token);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Unable to process your request.');
    } finally {
      setSubmitting(false);
    }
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
          className="auth-modal-close"
          aria-label="Close"
        >
          <i className="fas fa-times"></i>
        </button>

        <div className="modal-title" id="authModalTitle">{title}</div>
        <p className="text-sm text-muted-custom mb-3" id="authModalDesc" style={{ fontSize: '0.85rem' }}>
          {desc}
        </p>

        {successMsg && (
          <div className="php-auth-alert php-auth-alert-success mb-3" role="status">
            <i className="fas fa-check-circle me-1" aria-hidden="true"></i> {successMsg}
            {resetToken && (
              <div className="mt-2 pt-2 border-top">
                <Link
                  href={`/reset-password?token=${encodeURIComponent(resetToken)}`}
                  className="fw-bold"
                  onClick={onClose}
                >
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

        <div className="modal-tabs" id="modalTabButtons">
          <button
            type="button"
            className={`modal-tab-btn ${activeTab === 'login' ? 'active' : ''}`}
            id="tabBtnLogin"
            onClick={() => switchTab('login')}
          >
            {t('login')}
          </button>
          <button
            type="button"
            className={`modal-tab-btn ${activeTab === 'register' ? 'active' : ''}`}
            id="tabBtnRegister"
            onClick={() => switchTab('register')}
          >
            {t('register')}
          </button>
        </div>

        {activeTab === 'login' && (
          <div className="modal-tab-panel active" id="loginPanel">
            <form id="loginForm" onSubmit={handleSignIn}>
              <div className="mb-3">
                <label className="form-label-custom" htmlFor="auth-login-email">Email Address</label>
                <input
                  id="auth-login-email"
                  className="form-input"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="name@zora-shopping.com"
                  autoComplete="email"
                  required
                />
              </div>
              <div className="d-flex justify-content-between align-items-center mb-1">
                <label className="form-label-custom mb-0" htmlFor="auth-login-password">{t('password')}</label>
                <button
                  type="button"
                  onClick={() => switchTab('forgot')}
                  className="auth-forgot-link border-0 bg-transparent p-0 mb-0"
                >
                  Forgot password?
                </button>
              </div>
              <div className="auth-password-wrap">
                <input
                  id="auth-login-password"
                  className="form-input"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete="current-password"
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowPassword(value => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`} aria-hidden="true"></i>
                </button>
              </div>
              <button type="submit" className="btn-primary-full mt-3" disabled={submitting}>
                {submitting ? 'Signing in...' : t('login')}
              </button>
            </form>
          </div>
        )}

        {activeTab === 'register' && (
          <div className="modal-tab-panel active" id="registerPanel">
            <form id="registerForm" onSubmit={handleRegister}>
              <div className="row g-2">
                <div className="col-6">
                  <label className="form-label-custom" htmlFor="auth-reg-first">First Name</label>
                  <input
                    id="auth-reg-first"
                    className="form-input"
                    type="text"
                    value={firstName}
                    onChange={e => setFirstName(e.target.value)}
                    placeholder="First Name"
                    required
                  />
                </div>
                <div className="col-6">
                  <label className="form-label-custom" htmlFor="auth-reg-last">Last Name</label>
                  <input
                    id="auth-reg-last"
                    className="form-input"
                    type="text"
                    value={lastName}
                    onChange={e => setLastName(e.target.value)}
                    placeholder="Last Name"
                    required
                  />
                </div>
              </div>
              <div className="mt-3 mb-3">
                <label className="form-label-custom" htmlFor="auth-reg-email">Email Address</label>
                <input
                  id="auth-reg-email"
                  className="form-input"
                  type="email"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  placeholder="name@zora-shopping.com"
                  autoComplete="email"
                  required
                />
              </div>
              <label className="form-label-custom" htmlFor="auth-reg-password">{t('password')}</label>
              <div className="auth-password-wrap mb-2">
                <input
                  id="auth-reg-password"
                  className="form-input"
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={e => setPassword(e.target.value)}
                  placeholder="8+ chars, uppercase, number, symbol"
                  autoComplete="new-password"
                  minLength={8}
                  required
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowPassword(value => !value)}
                  aria-label={showPassword ? 'Hide password' : 'Show password'}
                  title={showPassword ? 'Hide password' : 'Show password'}
                >
                  <i className={`fas ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`} aria-hidden="true"></i>
                </button>
              </div>
              <label className="form-label-custom" htmlFor="auth-reg-confirm">{t('confirm_password')}</label>
              <div className="auth-password-wrap">
                <input
                  id="auth-reg-confirm"
                  className="form-input"
                  type={showConfirmPassword ? 'text' : 'password'}
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  placeholder={t('confirm_password')}
                  autoComplete="new-password"
                  required
                />
                <button
                  type="button"
                  className="auth-password-toggle"
                  onClick={() => setShowConfirmPassword(value => !value)}
                  aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                  title={showConfirmPassword ? 'Hide password' : 'Show password'}
                >
                  <i className={`fas ${showConfirmPassword ? 'fa-eye-slash' : 'fa-eye'}`} aria-hidden="true"></i>
                </button>
              </div>
              <button type="submit" className="btn-primary-full mt-3" disabled={submitting}>
                {submitting ? 'Creating account...' : t('create_account')}
              </button>
            </form>
          </div>
        )}

        {activeTab === 'forgot' && (
          <div className="modal-tab-panel active" id="forgotPanel">
            <form id="forgotForm" onSubmit={handleForgot}>
              <label className="form-label-custom">Email Address</label>
              <input
                className="form-input mb-3"
                type="email"
                value={email}
                onChange={e => setEmail(e.target.value)}
                placeholder="name@zora-shopping.com"
                autoComplete="email"
                required
                autoFocus
              />
              <button type="submit" className="btn-primary-full mt-2" disabled={submitting}>
                {submitting ? 'Sending...' : 'Send Reset Link'}
              </button>
              <div className="text-center mt-3">
                <button
                  type="button"
                  onClick={() => switchTab('login')}
                  className="border-0 bg-transparent p-0 auth-back-link"
                >
                  <i className="fas fa-arrow-left me-1"></i> Back to Login
                </button>
              </div>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
