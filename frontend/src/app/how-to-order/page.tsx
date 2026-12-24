'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useStoreSettings } from '@/hooks/useStoreSettings';

const steps = [
  {
    number: '01',
    label: 'Select',
    title: '1. Pick Your Items',
    description: <>Browse our live stock. Choose your exact size, color, or variation, then click <strong>Add to Cart</strong> or <strong>Buy Now</strong>.</>,
    note: <>Unsure on size? Message us on <i className="fab fa-whatsapp text-success" aria-hidden="true"></i> WhatsApp for exact measurements.</>,
  },
  {
    number: '02',
    label: 'Review',
    title: '2. Review Your Bag',
    description: 'Open your cart to check item quantities and enter any discount coupon codes. What you see is exactly what you pay—no hidden fees.',
    note: 'Transparent itemized breakdown in Rwandan Francs (RWF).',
  },
  {
    number: '03',
    label: 'Deliver',
    title: '3. Set Destination',
    description: 'Enter your active phone number and select your location (Kigali sector or upcountry district). Our riders call before arriving at your gate.',
    note: 'No account needed—guest checkout in 45 seconds.',
  },
  {
    number: '04',
    label: 'Pay',
    title: '4. Inspect & Pay',
    description: 'Choose MTN MoMo prompt, Airtel Money, card, or pay cash on delivery. Inspect the package with the rider, try on the fit, and enjoy!',
    note: '7-day hassle-free sizing exchange guarantee.',
  },
];

const paymentMethods = [
  {
    icon: 'fas fa-mobile-alt text-warning',
    title: 'MTN Mobile Money & Airtel Money',
    description: 'Direct push notification prompt on your phone or quick merchant transfer.',
  },
  {
    icon: 'fas fa-money-bill-wave text-success',
    title: 'Cash on Delivery (Kigali Orders)',
    description: 'Inspect the item when the rider arrives, check quality, and hand over cash.',
  },
  {
    icon: 'fas fa-credit-card text-primary',
    title: 'Visa & MasterCard',
    description: 'Encrypted debit/credit card gateway with instant confirmation and receipt.',
  },
];

const deliveryOptions = [
  {
    title: 'Kigali Express Motorcycle',
    time: '40 – 90 Minutes',
    description: 'Immediate motorcycle dispatch across Nyarugenge, Gasabo, and Kicukiro.',
  },
  {
    title: 'Scheduled Kigali Drop-off',
    time: 'Same-Day Choice',
    description: 'Tell us when you will be at home or work, and our courier drops it off at your scheduled hour.',
  },
  {
    title: 'All Rwanda Provinces (Upcountry)',
    time: 'Within 24 Hours',
    description: 'Secure delivery via express regional bus lines (Volcano, Ritco, Horizon) to your nearest agency.',
  },
];

const faqs = [
  {
    question: 'Do I need to create an account to order?',
    answer: <>No! You can complete your order as a guest in under 60 seconds with just your phone number and delivery location. An account is optional if you want to track past orders or save favorite addresses.</>,
  },
  {
    question: 'What if the size or shoe fit isn’t right?',
    answer: <>We provide a simple <strong>7-Day Sizing Guarantee</strong>. Send our team a WhatsApp message and our courier will swap it for your desired size.</>,
  },
  {
    question: 'Can I pay with MoMo after the rider arrives?',
    answer: 'Yes. For deliveries within Kigali, choose Cash on Delivery or MoMo on Delivery. Inspect the package and send the MoMo payment while the rider is with you.',
  },
  {
    question: 'How does the rider find my location in Kigali?',
    answer: 'Name your sector and a familiar landmark when entering your address. The courier will call 10 to 15 minutes before arrival to confirm the exact gate or office reception.',
  },
];

export default function HowToOrderPage() {
  const settings = useStoreSettings();
  const [openFaq, setOpenFaq] = useState<number | null>(null);

  return (
    <>
      <Header />

      <main className="how-to-order-page">
        <section className="page-hero-index-bg">
          <div className="hero-grid-lines" aria-hidden="true"></div>
          <div className="container position-relative how-order-hero-container">
            <div className="row align-items-center">
              <div className="col-lg-9 how-order-hero-content">
                <span className="hero-eyebrow">Shopping Guide • Zora Shop Rwanda</span>
                <h1 className="hero-main-title">
                  {settings.page_how_to_order_title || (
                    <>Ordering Made <span className="brand-highlight">Fast, Simple &amp; Honest</span></>
                  )}
                </h1>
                <p className="hero-main-desc" style={{ whiteSpace: 'pre-line' }}>
                  {settings.page_how_to_order_desc || 'No complicated account sign-ups, no confusing steps, and no surprises at checkout. Here is the straightforward guide on how to order and get your items delivered within 40 to 90 minutes in Kigali.'}
                </p>
                <div className="d-flex gap-2 flex-wrap">
                  <Link href="/shop" className="btn btn-sm btn-primary px-3 py-2 fw-bold how-order-primary">
                    <i className="fas fa-shopping-bag me-1" aria-hidden="true"></i> Start Shopping
                  </Link>
                  <Link href="/order-track" className="btn btn-sm btn-outline-light px-3 py-2 fw-semibold how-order-outline">
                    Track Active Order
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="how-order-steps-section">
          <div className="container">
            <div className="text-center mb-4">
              <span className="how-order-eyebrow">Step by Step</span>
              <h2 className="how-order-section-title">How Your Order Gets to Your Doorstep</h2>
            </div>

            {settings.page_how_to_order_content ? (
              <div
                className="admin-card p-3 p-md-4 mb-4"
                style={{ borderRadius: 14, lineHeight: 1.7, fontSize: '0.9rem', color: 'var(--text)' }}
                dangerouslySetInnerHTML={{ __html: settings.page_how_to_order_content }}
              />
            ) : (
              <div className="row g-3">
                {steps.map((step) => (
                  <div key={step.number} className="col-md-6 col-lg-3">
                    <article className="step-order-card">
                      <div className="step-header-row">
                        <span className="step-badge-number">{step.number}</span>
                        <span className="step-kicker-label">{step.label}</span>
                      </div>
                      <h3 className="step-order-title">{step.title}</h3>
                      <p className="step-order-description">{step.description}</p>
                      <div className="step-order-note">{step.note}</div>
                    </article>
                  </div>
                ))}
              </div>
            )}

            <aside className="pro-tip-box">
              <span className="how-order-eyebrow">Shopper Pro-Tip from the Zora Team</span>
              <p className="order-muted mb-0">
                Between two shoe sizes or dress cuts? After placing your order, send us a quick <i className="fab fa-whatsapp text-success" aria-hidden="true"></i> WhatsApp message with your order number. If both sizes are in our Kigali stock, our courier can bring both so you can try them on and keep the exact fit.
              </p>
            </aside>
          </div>
        </section>

        <section className="how-order-info-section">
          <div className="container">
            <div className="row g-3 align-items-stretch">
              <div className="col-lg-6">
                <section className="info-section-card">
                  <span className="how-order-eyebrow">Local &amp; Safe</span>
                  <h2 className="info-section-title">How You Can Pay</h2>
                  <p className="order-muted">We believe you should only pay when you feel completely comfortable. Choose whatever method suits you best:</p>
                  <div className="d-flex flex-column gap-2">
                    {paymentMethods.map((method) => (
                      <div className="mini-feature-box" key={method.title}>
                        <h3 className="mini-feature-title">
                          <i className={`${method.icon} me-1`} aria-hidden="true"></i> {method.title}
                        </h3>
                        <p className="mini-feature-description">{method.description}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>

              <div className="col-lg-6">
                <section className="info-section-card">
                  <span className="how-order-eyebrow">Real Timelines</span>
                  <h2 className="info-section-title">Delivery Across Rwanda</h2>
                  <p className="order-muted">Because products are already physically in Kigali, we dispatch fast without international waiting times:</p>
                  <div className="d-flex flex-column gap-2">
                    {deliveryOptions.map((option) => (
                      <div className="mini-feature-box" key={option.title}>
                        <div className="delivery-option-heading">
                          <h3 className="mini-feature-title">{option.title}</h3>
                          <span className="delivery-option-time">{option.time}</span>
                        </div>
                        <p className="mini-feature-description">{option.description}</p>
                      </div>
                    ))}
                  </div>
                </section>
              </div>
            </div>
          </div>
        </section>

        <section className="how-order-faq-section">
          <div className="container">
            <div className="text-center mb-3">
              <span className="how-order-eyebrow">Got Questions?</span>
              <h2 className="how-order-section-title">Real Answers to Common Questions</h2>
            </div>
            <div className="row justify-content-center">
              <div className="col-lg-8">
                {faqs.map((faq, index) => {
                  const isOpen = openFaq === index;
                  const answerId = `how-order-faq-${index}`;
                  return (
                    <article className="order-faq-card" key={faq.question}>
                      <button
                        type="button"
                        className="order-faq-btn"
                        aria-expanded={isOpen}
                        aria-controls={answerId}
                        onClick={() => setOpenFaq(isOpen ? null : index)}
                      >
                        <span>{faq.question}</span>
                        <span className="order-faq-sign" aria-hidden="true">{isOpen ? '−' : '+'}</span>
                      </button>
                      <div id={answerId} className="order-faq-body" hidden={!isOpen}>
                        {faq.answer}
                      </div>
                    </article>
                  );
                })}
              </div>
            </div>
          </div>
        </section>

        <section className="how-order-cta-section">
          <div className="container text-center">
            <h2 className="how-order-cta-title">Ready to Experience Faster Shopping?</h2>
            <p className="how-order-cta-copy">Browse hundreds of hand-picked fashion pieces, sneakers, and lifestyle essentials ready for express dispatch today.</p>
            <Link href="/shop" className="btn btn-sm btn-primary px-4 py-2 fw-bold shadow-sm how-order-primary">
              <i className="fas fa-shopping-bag me-1" aria-hidden="true"></i> Browse In-Stock Collection
            </Link>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
