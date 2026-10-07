'use client';

import React from 'react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useLanguage } from '@/context/LanguageContext';

export default function AboutPage() {
  const { t } = useLanguage();

  return (
    <>
      <Header />

      <div className="container py-5">
        <div className="row align-items-center g-4 mb-5">
          <div className="col-lg-6">
            <div className="section-eyebrow text-uppercase" style={{ color: 'var(--accent)', fontWeight: 800 }}>
              {t('our_story')}
            </div>
            <h1 className="display-5 fw-bold mb-3" style={{ color: 'var(--primary)' }}>
              {t('redefining_shopping')}
            </h1>
            <p style={{ fontSize: '1.05rem', lineHeight: '1.8', color: 'var(--text)' }}>
              {t('founded_vision')}
            </p>
            <div className="d-flex gap-3 mt-4">
              <div className="p-3 rounded-3 text-center" style={{ background: 'var(--bg3)', minWidth: '110px' }}>
                <div className="fw-bold fs-3 text-primary">10k+</div>
                <small className="text-muted">Happy Clients</small>
              </div>
              <div className="p-3 rounded-3 text-center" style={{ background: 'var(--bg3)', minWidth: '110px' }}>
                <div className="fw-bold fs-3 text-primary">2–4h</div>
                <small className="text-muted">Avg Delivery</small>
              </div>
              <div className="p-3 rounded-3 text-center" style={{ background: 'var(--bg3)', minWidth: '110px' }}>
                <div className="fw-bold fs-3 text-primary">100%</div>
                <small className="text-muted">Authentic</small>
              </div>
            </div>
          </div>
          <div className="col-lg-6">
            <div
              className="rounded-4 shadow-sm overflow-hidden"
              style={{ border: '1px solid var(--border)', background: 'var(--bg3)', aspectRatio: '4 / 3' }}
            >
              <img
                src="/uploads/about_hero.png"
                alt="About Zora"
                style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                onError={e => {
                  (e.currentTarget as HTMLImageElement).src = '/uploads/hero-background-image.png';
                }}
              />
            </div>
          </div>
        </div>

        {/* Why Choose Us */}
        <div className="pt-4 border-top">
          <div className="text-center mb-5">
            <h2 className="section-title">{t('why_choose_us')}</h2>
          </div>
          <div className="row g-4">
            <div className="col-md-4">
              <div className="p-4 rounded-3 h-100 shadow-sm" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                <div className="rounded-circle d-flex align-items-center justify-content-center mb-3" style={{ width: '50px', height: '50px', background: 'rgba(59,130,246,0.1)', color: '#3b82f6', fontSize: '1.4rem' }}>
                  <i className="fas fa-shipping-fast"></i>
                </div>
                <h5 className="fw-bold">{t('fast_delivery')}</h5>
                <p className="text-muted small">{t('fast_delivery_desc')}</p>
              </div>
            </div>
            <div className="col-md-4">
              <div className="p-4 rounded-3 h-100 shadow-sm" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                <div className="rounded-circle d-flex align-items-center justify-content-center mb-3" style={{ width: '50px', height: '50px', background: 'rgba(16,185,129,0.1)', color: '#10b981', fontSize: '1.4rem' }}>
                  <i className="fas fa-shield-alt"></i>
                </div>
                <h5 className="fw-bold">{t('secure_payments')}</h5>
                <p className="text-muted small">{t('secure_payments_desc')}</p>
              </div>
            </div>
            <div className="col-md-4">
              <div className="p-4 rounded-3 h-100 shadow-sm" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                <div className="rounded-circle d-flex align-items-center justify-content-center mb-3" style={{ width: '50px', height: '50px', background: 'rgba(251,124,0,0.1)', color: 'var(--accent)', fontSize: '1.4rem' }}>
                  <i className="fas fa-headset"></i>
                </div>
                <h5 className="fw-bold">{t('24_7_support')}</h5>
                <p className="text-muted small">{t('support_desc')}</p>
              </div>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </>
  );
}
