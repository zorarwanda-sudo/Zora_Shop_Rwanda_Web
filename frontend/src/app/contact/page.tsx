'use client';

import React, { useState } from 'react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useLanguage } from '@/context/LanguageContext';

export default function ContactPage() {
  const { t } = useLanguage();
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');
    try {
      const response = await fetch('/api/support', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(form),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') {
        throw new Error(data.message || 'Unable to send your message.');
      }
      setSubmitted(true);
    } catch (submissionError) {
      setError(submissionError instanceof Error ? submissionError.message : 'Unable to send your message.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Header />

      <div className="container py-5">
        <div className="text-center mb-5">
          <div className="section-eyebrow text-uppercase" style={{ color: 'var(--accent)', fontWeight: 800 }}>
            {t('contact_hero_eyebrow')}
          </div>
          <h1 className="section-title mb-2">{t('get_in_touch_title')}</h1>
          <p className="text-muted" style={{ maxWidth: '580px', margin: '0 auto' }}>
            {t('contact_desc')}
          </p>
        </div>

        <div className="row g-4">
          <div className="col-lg-5">
            <div className="admin-card p-4 shadow-sm h-100" style={{ background: 'var(--card)', borderRadius: '14px', border: '1px solid var(--border)' }}>
              <h4 className="fw-bold mb-4">{t('contact_details')}</h4>

              <div className="d-flex align-items-start gap-3 mb-4">
                <div className="rounded-circle d-flex align-items-center justify-content-center" style={{ width: '44px', height: '44px', background: 'var(--bg3)', color: 'var(--accent)', fontSize: '1.2rem', flexShrink: 0 }}>
                  <i className="fas fa-map-marker-alt"></i>
                </div>
                <div>
                  <div className="fw-bold">{t('our_location')}</div>
                  <div className="text-muted small">Kigali City Center, KN 3 Rd, Kigali, Rwanda</div>
                </div>
              </div>

              <div className="d-flex align-items-start gap-3 mb-4">
                <div className="rounded-circle d-flex align-items-center justify-content-center" style={{ width: '44px', height: '44px', background: 'var(--bg3)', color: 'var(--accent)', fontSize: '1.2rem', flexShrink: 0 }}>
                  <i className="fas fa-phone-alt"></i>
                </div>
                <div>
                  <div className="fw-bold">{t('call_us')} & WhatsApp</div>
                  <div className="text-muted small">+250 785 242 513</div>
                </div>
              </div>

              <div className="d-flex align-items-start gap-3 mb-4">
                <div className="rounded-circle d-flex align-items-center justify-content-center" style={{ width: '44px', height: '44px', background: 'var(--bg3)', color: 'var(--accent)', fontSize: '1.2rem', flexShrink: 0 }}>
                  <i className="fas fa-envelope"></i>
                </div>
                <div>
                  <div className="fw-bold">{t('email_us')}</div>
                  <div className="text-muted small">zorarwanda@gmail.com</div>
                </div>
              </div>

              <div className="p-3 rounded-3 mt-auto" style={{ background: 'var(--bg3)', fontSize: '0.85rem' }}>
                <i className="fas fa-clock text-primary me-2"></i> Working Hours: <strong>8:00 AM – 10:00 PM</strong> (Mon – Sun)
              </div>
            </div>
          </div>

          <div className="col-lg-7">
            <div className="admin-card p-4 shadow-sm" style={{ background: 'var(--card)', borderRadius: '14px', border: '1px solid var(--border)' }}>
              <h4 className="fw-bold mb-3">{t('send_message_title')}</h4>

              {submitted ? (
                <div className="alert alert-success py-4 text-center">
                  <i className="fas fa-check-circle fa-2x mb-2"></i>
                  <h5>{t('contact_success')}</h5>
                </div>
              ) : (
                <form onSubmit={handleSubmit}>
                  <div className="row g-3 mb-3">
                    <div className="col-md-6">
                      <label className="form-label small fw-bold text-muted">{t('your_name')} *</label>
                      <input type="text" className="form-control" required value={form.name} onChange={event => setForm(current => ({ ...current, name: event.target.value }))} />
                    </div>
                    <div className="col-md-6">
                      <label className="form-label small fw-bold text-muted">{t('your_email')} *</label>
                      <input type="email" className="form-control" required value={form.email} onChange={event => setForm(current => ({ ...current, email: event.target.value }))} />
                    </div>
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold text-muted">{t('subject')} *</label>
                    <input type="text" className="form-control" required value={form.subject} onChange={event => setForm(current => ({ ...current, subject: event.target.value }))} />
                  </div>
                  <div className="mb-3">
                    <label className="form-label small fw-bold text-muted">{t('your_message')} *</label>
                    <textarea className="form-control" rows={5} required value={form.message} onChange={event => setForm(current => ({ ...current, message: event.target.value }))}></textarea>
                  </div>
                  {error && <p className="text-danger small" role="alert">{error}</p>}
                  <button type="submit" className="btn btn-hero px-4 py-2 border-0 fw-bold" disabled={submitting}>
                    {submitting ? 'Sending...' : t('send_message_btn')}
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </>
  );
}
