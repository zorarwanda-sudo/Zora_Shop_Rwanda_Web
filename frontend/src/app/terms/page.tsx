'use client';

import React from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useLanguage } from '@/context/LanguageContext';
import { useStoreSettings } from '@/hooks/useStoreSettings';

export default function TermsPage() {
  const { lang } = useLanguage();
  const settings = useStoreSettings();
  const isRw = lang === 'rw';

  const highlights = isRw
    ? [
      ['Ibiciro mu RWF', 'Ibiciro bigaragazwa mu mafaranga y’u Rwanda.'],
      ['Uburyo bwo Kwishyura', 'MTN MoMo, Airtel Money cyangwa kwishyura uhawe ibicuruzwa.'],
      ['Gutanga mu Rwanda Hose', 'Dugeza ibicuruzwa mu Rwanda hose.'],
      ['Iminsi 7 yo Gusubiza', 'Ku bicuruzwa byujuje ibisabwa.'],
      ]
    : [
      ['Pricing in RWF', 'Prices shown in Rwandan Francs.'],
      ['Local Payment Options', 'MTN MoMo, Airtel Money, or Cash on Delivery.'],
      ['Rwanda-wide Delivery', 'Delivery across Rwanda.'],
      ['7-Day Returns', 'For eligible damaged or incorrect items.'],
      ];

  const sections = isRw
    ? [
        {
          id: 'terms-usage',
          title: 'Gukoresha Urubuga',
          navLabel: '1. Gukoresha Urubuga',
          body: 'Ugomba kugira nibura imyaka 18 cyangwa ugakoresha uru rubuga uhagarariwe n’umubyeyi. Ushinzwe gucunga umutekano w’ijambo ry’ibanga n’amakuru yawe.',
        },
        {
          id: 'terms-pricing',
          title: 'Ibiciro no Kwishyura',
          navLabel: '2. Ibiciro no Kwishyura',
          body: 'Ibiciro byose byerekanwe mu mafaranga y’u Rwanda (RWF) harimo n’imisoro yose iteganyijwe (TVA). Kwishyura bikorwa binyuze muri MTN MoMo, Airtel Money, cyangwa kwishyura uhawe ibicuruzwa.',
        },
        {
          id: 'terms-delivery',
          title: 'Gutanga Ibicuruzwa no Kubigeza ku Mukiriya',
          navLabel: '3. Gutanga Ibicuruzwa no Kubigeza ku Mukiriya',
          body: 'Ibicuruzwa byoherezwa mu bice byose by’u Rwanda (Intara, Uturere, Imirenge, Utugari n’Imidugudu). Igihe cyo kugezaho giterwa n’akarere kawe (amasaha 2-24 i Kigali, iminsi 1-3 mu zindi ntara).',
        },
        {
          id: 'terms-returns',
          title: 'Gusubiza Ibicuruzwa no Gusubizwa Amafaranga',
          navLabel: '4. Gusubiza Ibicuruzwa no Gusubizwa Amafaranga',
          body: 'Ibicuruzwa byangiritse cyangwa bitajyanye n’ibyo watumije bishobora gusubizwa mu minsi 7 wabyakiriye, bipfa kuba bitakoreshejwe kandi biri mu bintu byabyo by’umwimerere.',
        },
      ]
    : [
        {
          id: 'terms-usage',
          title: 'Website Usage & Account Security',
          navLabel: '1. Website Usage & Account Security',
          body: 'You must be at least 18 years of age or supervised by a legal guardian. You are responsible for maintaining the confidentiality of your account credentials and passwords.',
        },
        {
          id: 'terms-pricing',
          title: 'Pricing, Currencies & Payment',
          navLabel: '2. Pricing, Currencies & Payment',
          body: 'All prices are displayed in Rwandan Francs (RWF) inclusive of applicable taxes (VAT). Payments can be completed seamlessly via MTN Mobile Money, Airtel Money, or Cash on Delivery where supported.',
        },
        {
          id: 'terms-delivery',
          title: 'Delivery & Fulfillment',
          navLabel: '3. Delivery & Fulfillment',
          body: 'We deliver nationwide across all provinces, districts, sectors, cells, and villages of Rwanda. Standard fulfillment time is 2-24 hours in Kigali and 1-3 days in regional provinces.',
        },
        {
          id: 'terms-returns',
          title: 'Returns & Refund Policy',
          navLabel: '4. Returns & Refund Policy',
          body: 'Items that arrive damaged or incorrect are eligible for exchange or full refund within 7 days of delivery, provided they remain unworn, unwashed, and in original packaging.',
        },
      ];

  const navHeading = isRw ? 'Ibice by’Amategeko' : 'Terms Sections';
  const intro = isRw
    ? 'Muri ikaze kuri Zora Online Shopping. Mukoresheje uru rubuga no kugura ibicuruzwa byacu, mwemeye gukurikiza amategeko n’amabwiriza akurikira mu Rwanda.'
    : 'Welcome to Zora Online Shopping. By accessing our platform and placing orders, you agree to comply with and be bound by the following terms and conditions governed by the Republic of Rwanda.';

  return (
    <>
      <Header />

      <main className="legal-policy-page terms-page-wrap">
        <section className="page-hero-index-bg">
          <div className="hero-grid-lines" aria-hidden="true"></div>
          <div className="container position-relative legal-hero-content">
            <div className="row align-items-center">
              <div className="col-lg-9">
                <span className="hero-eyebrow">{isRw ? 'Amategeko n’Amabwiriza' : 'Legal & Customer Charter'}</span>
                <h1 className="hero-main-title">
                  {settings.page_terms_title || (isRw ? (
                    'Amategeko n’Amabwiriza'
                  ) : (
                    <>Terms of Service &amp; <span className="brand-highlight">Customer Charter</span></>
                  ))}
                </h1>
                <p className="hero-main-desc">{intro}</p>
                <p className="legal-update-note">
                  {isRw ? 'Bikurikizwa mu Rwanda hose • Ivugururwa muri Nzeri 2026' : 'Valid Across Kigali & Rwanda Provinces • Last updated September 2026'}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="legal-highlights-section">
          <div className="container">
            <div className="row g-3">
              {highlights.map(([title, description]) => (
                <div className="col-6 col-lg-3" key={title}>
                  <div className="legal-highlight-card">
                    <div className="legal-highlight-title">{title}</div>
                    <div className="legal-highlight-description">{description}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="legal-content-section">
          <div className="container">
            <div className="row g-3 g-lg-4">
              <aside className="col-lg-4 d-none d-lg-block">
                <div className="policy-sidebar-card">
                  <h2>{navHeading}</h2>
                  <nav aria-label={navHeading}>
                    {sections.map((section, index) => (
                      <a className="policy-nav-link" href={`#${section.id}`} key={section.id}>
                        {section.navLabel}
                      </a>
                    ))}
                  </nav>
                  <div className="policy-sidebar-contact">
                    <div>{isRw ? 'Ufite ikibazo ku mategeko?' : 'Questions about these terms?'}</div>
                    <p>{isRw ? 'Twandikire kuri email cyangwa kuri telefoni.' : 'Speak directly with our local support team anytime.'}</p>
                    <a href="mailto:legal@zora.rw">legal@zora.rw</a>
                    <div className="terms-support-phone">+250 788 123 456</div>
                  </div>
                </div>
              </aside>

              <div className="col-lg-8">
                {settings.page_terms_content ? (
                  <div
                    className="admin-card p-3 p-md-4"
                    style={{ borderRadius: 14, lineHeight: 1.7, fontSize: '0.9rem', color: 'var(--text)' }}
                    dangerouslySetInnerHTML={{ __html: settings.page_terms_content }}
                  />
                ) : (
                  sections.map((section, index) => (
                    <article
                      className={`policy-card${index === sections.length - 1 ? ' policy-card-last' : ''}`}
                      id={section.id}
                      key={section.id}
                    >
                      <div className="policy-header">
                        <span className="policy-section-num">{String(index + 1).padStart(2, '0')}</span>
                        <h2>{section.title}</h2>
                      </div>
                      <div className="policy-body">
                        <p className="mb-0">{section.body}</p>
                      </div>
                    </article>
                  ))
                )}
              </div>
            </div>
          </div>
        </section>

        <section className="terms-cta-section">
          <div className="container">
            <h2>{isRw ? 'Gura wizeye' : 'Shop with Complete Confidence'}</h2>
            <p>{isRw ? 'Tegura guhitamo ibicuruzwa ukunda.' : 'Ready to explore fashion, shoes, and accessories with confidence?'}</p>
            <div className="d-flex gap-2 justify-content-center flex-wrap">
              <Link href="/shop" className="btn btn-sm btn-primary px-4 py-2 fw-bold terms-cta-primary">
                <i className="fas fa-shopping-bag me-1" aria-hidden="true"></i>{isRw ? 'Reba Ibicuruzwa' : 'Explore Collection'}
              </Link>
              <Link href="/contact" className="btn btn-sm btn-outline-secondary px-4 py-2 fw-bold terms-cta-secondary">
                <i className="fas fa-envelope me-1" aria-hidden="true"></i>{isRw ? 'Twandikire' : 'Contact Our Team'}
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
