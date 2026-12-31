'use client';

import React from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useStoreSettings, getWhatsappUrl, getWhatsappDisplay, getSupportPhoneDisplay } from '@/hooks/useStoreSettings';

export default function ReturnsPage() {
  const settings = useStoreSettings();
  const highlights = [
    { title: '7-Day Window', description: 'From courier drop-off date' },
    { title: 'Zero-Hassle Sizing', description: 'Quick shoe/clothing swap' },
    { title: 'Fast MoMo Refunds', description: 'Sent directly to your phone', icon: 'fas fa-mobile-alt text-warning' },
    { title: 'Doorstep Courier', description: 'Direct Kigali pickup & swap' },
  ];

  const steps = [
    {
      number: '01',
      title: '1. Message Us on WhatsApp',
      description: <>Within <strong>7 days</strong> of delivery, send a quick message with your order code (e.g. <code>ORD-1048</code>) and the replacement size or color you would like.</>,
      note: <> <i className="fab fa-whatsapp text-success me-1" aria-hidden="true"></i>WhatsApp: <strong>{getWhatsappDisplay(settings)}</strong></>,
    },
    {
      number: '02',
      title: '2. Keep It Clean & Unworn',
      description: 'Place the item back into its original box or bag with the tags attached. Ensure it is clean, unwashed, and in the same condition as when it arrived.',
      note: 'Original packaging helps expedite the exchange.',
    },
    {
      number: '03',
      title: '3. Courier Swap or Refund',
      description: 'For Kigali orders, our rider brings the new size directly to your location. If you prefer a refund or the size is out of stock, we transfer 100% of the item cost via MoMo.',
      note: 'MoMo refund sent within 2 to 24 hours.',
    },
  ];

  const eligibleItems = [
    { label: 'Shoes & Sneakers:', description: 'Must be tried on indoors, clean soles, with zero street dirt or creases.' },
    { label: 'Clothing & Apparel:', description: 'Unworn, unwashed, free of perfume/stains, with original brand tags attached.' },
    { label: 'Electronics & Accessories:', description: 'Complete in original box with all charging cables, manuals, and accessories.' },
  ];

  return (
    <>
      <Header />

      <main className="returns-page-wrap">
        <section className="page-hero-index-bg">
          <div className="hero-grid-lines" aria-hidden="true"></div>
          <div className="container position-relative returns-hero-content">
            <div className="row align-items-center">
              <div className="col-lg-9">
                <span className="hero-eyebrow">Legal &amp; Customer Protection</span>
                <h1 className="hero-main-title">
                  {settings.page_returns_title || (
                    <>7-Day Sizing Guarantee &amp; <span className="brand-highlight">Returns Policy</span></>
                  )}
                </h1>
                <p className="hero-main-desc">
                  We understand that buying fashion online can be nerve-wracking when it comes to sizing. You shouldn’t have to worry about getting stuck with shoes or clothes that don’t fit. If the size isn’t right, our courier will swap it for you swiftly.
                </p>
                <div className="d-flex gap-2 flex-wrap">
                  <a
                    href={getWhatsappUrl(settings, 'Hello Zora Shop, I would like to request a sizing exchange')}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn btn-sm btn-success px-3 py-2 fw-bold returns-primary-link"
                  >
                    <i className="fab fa-whatsapp me-1" aria-hidden="true"></i> Request Sizing Swap on WhatsApp
                  </a>
                  <Link href="/shop" className="btn btn-sm btn-outline-light px-3 py-2 fw-semibold returns-secondary-link">
                    Explore Current Stock
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="returns-highlights-section">
          <div className="container">
            <div className="row g-3">
              {highlights.map((item) => (
                <div key={item.title} className="col-6 col-lg-3">
                  <div className="return-highlight-card">
                    <div className="return-highlight-title">
                      {item.icon && <i className={`${item.icon} me-1`} aria-hidden="true"></i>}
                      {item.title}
                    </div>
                    <div className="return-highlight-description">{item.description}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="returns-steps-section">
          <div className="container">
            <div className="text-center mb-4">
              <span className="returns-section-eyebrow">Easy Process</span>
              <h2 className="returns-section-title">How Sizing Swaps &amp; Returns Work</h2>
            </div>
            <div className="row g-3">
              {steps.map((step) => (
                <div key={step.number} className="col-md-4">
                  <article className="return-step-card">
                    <span className="return-step-num">{step.number}</span>
                    <h3 className="return-step-title">{step.title}</h3>
                    <p className="return-step-description">{step.description}</p>
                    <div className="return-step-note">{step.note}</div>
                  </article>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="returns-policy-section">
          <div className="container">
            {settings.page_returns_content ? (
              <div
                className="admin-card p-3 p-md-4"
                style={{ borderRadius: 14, lineHeight: 1.7, fontSize: '0.9rem', color: 'var(--text)' }}
                dangerouslySetInnerHTML={{ __html: settings.page_returns_content }}
              />
            ) : (
              <div className="row g-3 align-items-stretch">
                <div className="col-lg-6">
                  <section className="policy-block-card">
                    <span className="returns-section-eyebrow">Eligible for Swap / Return</span>
                    <h2 className="policy-block-title">What Qualifies for Exchange</h2>
                    <p className="returns-copy">To protect both our customers and stock quality, returned items must satisfy these simple requirements:</p>
                    {eligibleItems.map((item) => (
                      <div className="eligibility-check-item" key={item.label}>
                        <strong>{item.label}</strong> {item.description}
                      </div>
                    ))}
                  </section>
                </div>
                <div className="col-lg-6">
                  <section className="policy-block-card">
                    <span className="returns-section-eyebrow">Hygiene &amp; Protection</span>
                    <h2 className="policy-block-title">Exceptions &amp; Refund Timelines</h2>
                    <p className="returns-copy">For health, personal hygiene, and safety guidelines, the following items cannot be returned once opened:</p>
                    <div className="eligibility-check-item">Intimate apparel, underwear, body suits, and swimsuits.</div>
                    <div className="eligibility-check-item">Unsealed perfumes, cosmetics, or personal beauty care items.</div>
                    <div className="returns-refund-callout">
                      <h3>Fast MoMo Refund Payouts</h3>
                      <p>Approved refunds are sent to your MTN Mobile Money or Airtel Money phone number within <strong>2 to 24 hours</strong> of the item returning to our Kigali hub. Zero administrative deductions.</p>
                    </div>
                  </section>
                </div>
              </div>
            )}
          </div>
        </section>

        <section className="returns-cta-section">
          <div className="container text-center">
            <h2>Need a Sizing Swap Right Now?</h2>
            <p>Our local Kigali support team is ready on WhatsApp to coordinate an exchange or answer any order questions. Email {settings.support_email || 'zorarwanda@gmail.com'} or call {getSupportPhoneDisplay(settings)}.</p>
            <div className="d-flex gap-2 justify-content-center flex-wrap">
              <a
                href={getWhatsappUrl(settings, 'Hello Zora Shop, I have a question about a return')}
                target="_blank"
                rel="noopener noreferrer"
                className="btn btn-sm btn-success px-4 py-2 fw-bold returns-primary-link"
              >
                <i className="fab fa-whatsapp me-1" aria-hidden="true"></i> WhatsApp Direct Message
              </a>
              <Link href="/contact" className="btn btn-sm btn-outline-secondary px-4 py-2 fw-bold returns-contact-link">
                <i className="fas fa-envelope me-1" aria-hidden="true"></i> Contact Customer Support
              </Link>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
