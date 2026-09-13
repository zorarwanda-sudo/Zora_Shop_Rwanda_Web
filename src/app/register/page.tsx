'use client';

import React, { useState } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useAuth } from '@/context/AuthContext';

export default function RegisterPage() {
  const router = useRouter();
  const { login } = useAuth();
  const [activeTab, setActiveTab] = useState<'login' | 'register'>('register');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');

  const handleSignIn = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    login(email);
    router.push('/');
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email) return;
    login(email);
    router.push('/');
  };

  return (
    <>
      <Header />

      <div className="container py-5 d-flex align-items-center justify-content-center" style={{ minHeight: '70vh' }}>
        <div className="modal-box" style={{ margin: 0, boxShadow: '0 10px 30px rgba(0,0,0,0.08)' }}>
          <div className="modal-title text-center">Create an Account</div>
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
                  required
                />
                <button type="submit" className="btn-primary-full">
                  Sign In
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
                  required
                />
                <button type="submit" className="btn-primary-full mt-3">
                  Create Account
                </button>
              </form>
            </div>
          )}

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
