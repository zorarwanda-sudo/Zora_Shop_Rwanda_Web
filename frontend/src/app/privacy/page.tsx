'use client';

import React from 'react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useLanguage } from '@/context/LanguageContext';

export default function PrivacyPage() {
  const { t } = useLanguage();

  return (
    <>
      <Header />

      <div className="container py-5" style={{ maxWidth: '840px' }}>
        <h1 className="section-title mb-2">{t('privacy_policy')}</h1>
        <p className="text-muted small mb-4">{t('last_updated')}: September 2026</p>

        <div className="admin-card p-4 mb-4 shadow-sm" style={{ background: 'var(--card)', borderRadius: '14px', border: '1px solid var(--border)', lineHeight: 1.8 }}>
          <p className="text-muted small mb-4">{t('privacy_intro')}</p>

          <h5 className="fw-bold mb-2 text-primary">{t('privacy_sec1_title')}</h5>
          <p className="text-muted small mb-4">{t('privacy_sec1_desc')}</p>

          <h5 className="fw-bold mb-2 text-primary">{t('privacy_sec2_title')}</h5>
          <p className="text-muted small mb-2">{t('privacy_sec2_desc')}</p>
          <ul className="text-muted small mb-4">
            <li>{t('privacy_sec2_li1')}</li>
            <li>{t('privacy_sec2_li2')}</li>
            <li>{t('privacy_sec2_li3')}</li>
            <li>{t('privacy_sec2_li4')}</li>
          </ul>

          <h5 className="fw-bold mb-2 text-primary">{t('privacy_sec3_title')}</h5>
          <p className="text-muted small mb-4">{t('privacy_sec3_desc')}</p>

          <h5 className="fw-bold mb-2 text-primary">{t('privacy_sec4_title')}</h5>
          <p className="text-muted small mb-0">{t('privacy_sec4_desc')}</p>
        </div>

        <div className="p-4 rounded-3 text-center" style={{ background: 'var(--bg2)', border: '1px solid var(--border)' }}>
          <h5 className="fw-bold mb-2">{t('questions_privacy')}</h5>
          <p className="text-muted small mb-0">{t('contact_dpo')} <strong>privacy@zora.rw</strong>.</p>
        </div>
      </div>

      <Footer />
    </>
  );
}
