'use client';

import React from 'react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useLanguage } from '@/context/LanguageContext';

export default function TermsPage() {
  const { t, lang } = useLanguage();

  return (
    <>
      <Header />

      <div className="container py-5" style={{ maxWidth: '840px' }}>
        <h1 className="section-title mb-2">
          {lang === 'rw' ? 'Amategeko n\'Amabwiriza' : 'Terms of Service'}
        </h1>
        <p className="text-muted small mb-4">
          {t('last_updated')}: September 2026
        </p>

        <div className="admin-card p-4 mb-4 shadow-sm" style={{ background: 'var(--card)', borderRadius: '14px', border: '1px solid var(--border)', lineHeight: 1.8 }}>
          <p className="text-muted small mb-4">
            {lang === 'rw' 
              ? 'Muri ikaze kuri Zora Online Shopping. Mukoresheje uru rubuga no kugura ibicuruzwa byacu, mwemeye gukurikiza amategeko n\'amabwiriza akurikira mu Rwanda.' 
              : 'Welcome to Zora Online Shopping. By accessing our platform and placing orders, you agree to comply with and be bound by the following terms and conditions governed by the Republic of Rwanda.'}
          </p>

          <h5 className="fw-bold mb-2 text-primary">
            {lang === 'rw' ? '1. Gukoresha Urubuga' : '1. Website Usage & Account Security'}
          </h5>
          <p className="text-muted small mb-4">
            {lang === 'rw'
              ? 'Ugomba kugira nibura imyaka 18 cyangwa ugakoresha uru rubuga uhagarariwe n\'umubyeyi. Ushinzwe gucunga umutekano w\'ijambo ry\'ibanga n\'amakuru yawe.'
              : 'You must be at least 18 years of age or supervised by a legal guardian. You are responsible for maintaining the confidentiality of your account credentials and passwords.'}
          </p>

          <h5 className="fw-bold mb-2 text-primary">
            {lang === 'rw' ? '2. Ibiciro no Kwishyura' : '2. Pricing, Currencies & Payment'}
          </h5>
          <p className="text-muted small mb-4">
            {lang === 'rw'
              ? 'Ibiciro byose byerekanywe mu mafaranga y\'u Rwanda (RWF) harimo n\'imisoro yose iteganyijwe (TVA). Kwishyura bikorwa binyuze muri MTN MoMo, Airtel Money, cyangwa kwishyura uhawe ibicuruzwa.'
              : 'All prices are displayed in Rwandan Francs (RWF) inclusive of applicable taxes (VAT). Payments can be completed seamlessly via MTN Mobile Money, Airtel Money, or Cash on Delivery where supported.'}
          </p>

          <h5 className="fw-bold mb-2 text-primary">
            {lang === 'rw' ? '3. Gutanga Ibicuruzwa no Kubigeza ku Mukiriya' : '3. Delivery & Fulfillment'}
          </h5>
          <p className="text-muted small mb-4">
            {lang === 'rw'
              ? 'Ibicuruzwa byoherezwa mu bice byose by\'u Rwanda (Intara, Uturere, Imirenge, Utugari n\'Imidugudu). Igihe cyo kugezaho giterwa n\'akarere kawe (amasaha 2-24 i Kigali, iminsi 1-3 mu zindi ntara).'
              : 'We deliver nationwide across all provinces, districts, sectors, cells, and villages of Rwanda. Standard fulfillment time is 2-24 hours in Kigali and 1-3 days in regional provinces.'}
          </p>

          <h5 className="fw-bold mb-2 text-primary">
            {lang === 'rw' ? '4. Gusubiza Ibicuruzwa no Gusubizwa Amafaranga' : '4. Returns & Refund Policy'}
          </h5>
          <p className="text-muted small mb-0">
            {lang === 'rw'
              ? 'Ibicuruzwa bipfuye cyangwa bitajyanye n\'ibyo watumije bishobora gusubizwa mu minsi 7 wabyakiriye, bipfa kuba bitakoreshejwe kandi biri mu bintu byabyo by\'umwimerere.'
              : 'Items that arrive damaged or incorrect are eligible for exchange or full refund within 7 days of delivery, provided they remain unworn, unwashed, and in original packaging.'}
          </p>
        </div>

        <div className="p-4 rounded-3 text-center" style={{ background: 'var(--bg2)', border: '1px solid var(--border)' }}>
          <h5 className="fw-bold mb-2">
            {lang === 'rw' ? 'Ufite ikibazo ku mategeko?' : 'Questions regarding our Terms?'}
          </h5>
          <p className="text-muted small mb-0">
            {lang === 'rw'
              ? 'Twandikire kuri legal@zora.rw cyangwa uhamagare +250 788 123 456.'
              : 'Contact our legal & compliance desk at legal@zora.rw or call +250 788 123 456.'}
          </p>
        </div>
      </div>

      <Footer />
    </>
  );
}
