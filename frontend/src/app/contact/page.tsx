'use client';

import React, { useState } from 'react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useStoreSettings, getWhatsappUrl, getSupportPhoneDisplay, getTelUrl } from '@/hooks/useStoreSettings';

const faqs = [
  {
    question: 'How fast is delivery in Kigali and upcountry?',
    answer: (
      <>
        Orders within Kigali (Nyarugenge, Gasabo, Kicukiro) are dispatched immediately via motorcycle couriers and delivered in <strong>40 to 90 minutes</strong>. For upcountry districts (Musanze, Huye, Rubavu, Rwamagana, Rusizi, etc.), parcels are securely dispatched via registered express coach lines (Volcano, Ritco, Horizon) within <strong>24 hours</strong>.
      </>
    ),
  },
  {
    question: 'What payment methods can I use?',
    answer: (
      <>
        We accept <strong>MTN Mobile Money (MoMo)</strong>, <strong>Airtel Money</strong>, credit/debit cards (Visa and MasterCard), and <strong>Cash on Delivery</strong> across Kigali once you have inspected the items.
      </>
    ),
  },
  {
    question: 'How do I request a sizing exchange or return?',
    answer: (
      <>
        We offer a simple <strong>7-Day Sizing Guarantee</strong>. If a shoe, dress, or jacket does not fit comfortably, message us on <strong>WhatsApp</strong> with your order code, and our courier will bring your replacement size directly to your door.
      </>
    ),
  },
  {
    question: 'How can I track my active package?',
    answer: (
      <>
        Visit our <a href="/order-track" className="text-accent fw-bold text-decoration-none">Order Tracking Page</a> and enter your tracking code (for example, ORD-1048) or recipient phone number to see live updates from packing to dispatch.
      </>
    ),
  },
];

const trustPoints = [
  { title: '100% In-Stock', detail: 'Vetted Kigali Quality' },
  { title: '40-90m Dispatch', detail: 'Kigali Express Delivery' },
  { title: '7-Day Guarantee', detail: 'Easy Sizing Swap' },
  { title: 'WhatsApp Care', detail: 'Real Local Support', icon: 'fab fa-whatsapp text-success' },
];

export default function ContactPage() {
  const settings = useStoreSettings();
  const [submitted, setSubmitted] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [form, setForm] = useState({ name: '', email: '', subject: '', message: '' });

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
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

      <main className="contact-page-wrap">
        <section
          className="contact-hero-section"
          style={{
            backgroundImage:
              "linear-gradient(90deg, rgba(8, 12, 22, 0.93) 0%, rgba(15, 23, 42, 0.72) 55%, rgba(15, 23, 42, 0.35) 100%), url('/uploads/hero_background_image.png')",
          }}
        >
          <div className="container position-relative contact-hero-content">
            <div className="row align-items-center">
              <div className="col-lg-9">
                <span className="contact-hero-eyebrow">Customer Care - Kigali, Rwanda</span>
                <h1 className="contact-hero-title">
                  {settings.page_contact_hero_title || (
                    <>Talk to Us. <span className="contact-brand-highlight">We&apos;re Right Here in Kigali.</span></>
                  )}
                </h1>
                <p className="contact-hero-desc" style={{ whiteSpace: 'pre-line' }}>
                  {settings.page_contact_hero_desc || 'Got a question about a shoe size, want extra photos of an item in stock, or need quick help with an active order? Reach out directly. We speak Kinyarwanda, English, and French.'}
                </p>
              </div>
            </div>
          </div>
        </section>

        <section className="pb-3 contact-quick-section">
          <div className="container">
            <div className="row g-3">
              <div className="col-md-4">
                <a
                  href={getWhatsappUrl(settings, 'Hello Zora Shop Rwanda, I have an inquiry')}
                  target="_blank"
                  rel="noreferrer"
                  className="contact-quick-card"
                >
                  <div>
                    <div className="contact-quick-kicker">Instant Messaging</div>
                    <div className="fw-bold mb-1 contact-quick-title">
                      <i className="fab fa-whatsapp text-success me-1" aria-hidden="true"></i>
                      WhatsApp Live Chat
                    </div>
                  </div>
                  <div className="text-xs text-muted-custom mt-1">
                    <span className="pulse-online"></span>Real Person - Responds in mins
                  </div>
                </a>
              </div>
              <div className="col-md-4">
                <a href={getTelUrl(getSupportPhoneDisplay(settings))} className="contact-quick-card">
                  <div>
                    <div className="contact-quick-kicker">Direct Call Line</div>
                    <div className="fw-bold mb-1 contact-quick-title">
                      <i className="fas fa-phone-alt text-primary me-1" aria-hidden="true"></i>
                      {getSupportPhoneDisplay(settings)}
                    </div>
                  </div>
                  <div className="text-xs text-muted-custom mt-1">Daily 8:00 AM - 10:00 PM</div>
                </a>
              </div>
              <div className="col-md-4">
                <a href="mailto:zorarwanda@gmail.com" className="contact-quick-card">
                  <div>
                    <div className="contact-quick-kicker">Email Desk</div>
                    <div className="fw-bold mb-1 contact-quick-title">
                      <i className="fas fa-envelope text-warning me-1" aria-hidden="true"></i>
                      zorarwanda@gmail.com
                    </div>
                  </div>
                  <div className="text-xs text-muted-custom mt-1">Official ticket response within 24h</div>
                </a>
              </div>
            </div>
          </div>
        </section>

        {settings.page_contact_content && (
          <div className="container mb-3">
            <div
              className="admin-card p-3 p-md-4 text-center"
              style={{ borderRadius: 14, lineHeight: 1.7, fontSize: '0.9rem', color: 'var(--text)' }}
              dangerouslySetInnerHTML={{ __html: settings.page_contact_content }}
            />
          </div>
        )}

        <section className="py-3 pb-4">
          <div className="container">
            <div className="row g-3 g-lg-4">
              <div className="col-lg-5">
                <div className="contact-info-card">
                  <span className="text-uppercase fw-bold text-muted-custom d-block mb-1 contact-section-eyebrow">
                    Local Operations
                  </span>
                  <h2 className="contact-card-title">Our Kigali Hub</h2>
                  <p className="contact-intro">
                    Connect with our team for immediate sizing advice, order tracking, pickup coordination, or sizing exchanges.
                  </p>

                  <div className="contact-detail-block">
                    <h3>Kigali Dispatch Hub</h3>
                    <p>Kigali City Center, KN 3 Rd, Kigali, Rwanda</p>
                    <div className="contact-detail-caption">Central Kigali Inventory Facility</div>
                  </div>
                  <div className="contact-detail-block">
                    <h3>Operating Hours</h3>
                    <p>Monday - Sunday: 8:00 AM - 10:00 PM</p>
                    <div className="contact-detail-caption">
                      <span className="pulse-online"></span>Riders Active Across Kigali
                    </div>
                  </div>
                  <div className="contact-detail-block mb-0">
                    <h3>Verified Channels</h3>
                    <div className="d-flex gap-2 flex-wrap">
                      <a href="https://www.instagram.com/zora_shop_rwanda?igsh=amphbDMwNW1vNmdw" target="_blank" rel="noreferrer" className="btn btn-sm btn-outline-secondary contact-social-link">
                        <i className="fab fa-instagram text-danger me-1" aria-hidden="true"></i>Instagram
                      </a>
                      <a href="https://www.tiktok.com/@zora_shoprwanda?_r=1&_t=ZS-96MWD6meeLV" target="_blank" rel="noreferrer" className="btn btn-sm btn-outline-secondary contact-social-link">
                        <i className="fab fa-tiktok me-1" aria-hidden="true"></i>TikTok
                      </a>
                      <a href={getWhatsappUrl(settings)} target="_blank" rel="noreferrer" className="btn btn-sm btn-outline-success contact-social-link">
                        <i className="fab fa-whatsapp me-1" aria-hidden="true"></i>WhatsApp
                      </a>
                    </div>
                  </div>

                  <div className="contact-track-card">
                    <div>
                      <div className="fw-bold text-xs contact-track-title">Waiting for a Package?</div>
                      <div className="text-muted-custom contact-track-description">Check live courier delivery status.</div>
                    </div>
                    <a href="/order-track" className="btn btn-sm btn-primary px-3 py-1 fw-semibold contact-track-link">
                      Track Order
                    </a>
                  </div>
                </div>
              </div>

              <div className="col-lg-7">
                <div className="contact-form-card">
                  <span className="text-uppercase fw-bold text-muted-custom d-block mb-1 contact-section-eyebrow">
                    Direct Message
                  </span>
                  <h2 className="contact-card-title">How Can We Help You Today?</h2>

                  {submitted ? (
                    <div className="alert alert-success p-3 mb-3 contact-status" role="status">
                      <div className="fw-bold">Message Sent Successfully</div>
                      <div>Thank you. We received your message and our team will get back to you shortly.</div>
                    </div>
                  ) : (
                    <form onSubmit={handleSubmit}>
                      <div className="row g-2 g-md-3">
                        <div className="col-md-6">
                          <label className="form-label-custom contact-form-label" htmlFor="contact-name">
                            Your Name <span className="text-danger">*</span>
                          </label>
                          <input
                            id="contact-name"
                            type="text"
                            className="form-input-styled"
                            placeholder="e.g. Eric Mugisha"
                            minLength={2}
                            maxLength={80}
                            required
                            value={form.name}
                            onChange={event => setForm(current => ({ ...current, name: event.target.value }))}
                          />
                        </div>
                        <div className="col-md-6">
                          <label className="form-label-custom contact-form-label" htmlFor="contact-email">
                            Email Address <span className="text-danger">*</span>
                          </label>
                          <input
                            id="contact-email"
                            type="email"
                            className="form-input-styled"
                            placeholder="name@example.com"
                            maxLength={120}
                            required
                            value={form.email}
                            onChange={event => setForm(current => ({ ...current, email: event.target.value }))}
                          />
                        </div>
                        <div className="col-12">
                          <label className="form-label-custom contact-form-label" htmlFor="contact-subject">
                            Topic / Subject <span className="text-danger">*</span>
                          </label>
                          <input
                            id="contact-subject"
                            type="text"
                            className="form-input-styled"
                            placeholder="Order inquiry, sizing help, delivery status, exchange..."
                            minLength={3}
                            maxLength={120}
                            required
                            value={form.subject}
                            onChange={event => setForm(current => ({ ...current, subject: event.target.value }))}
                          />
                        </div>
                        <div className="col-12">
                          <label className="form-label-custom contact-form-label" htmlFor="contact-message">
                            Your Message <span className="text-danger">*</span>
                          </label>
                          <textarea
                            id="contact-message"
                            className="form-input-styled"
                            rows={4}
                            placeholder="Please write your questions or order number in detail..."
                            minLength={10}
                            maxLength={2000}
                            required
                            value={form.message}
                            onChange={event => setForm(current => ({ ...current, message: event.target.value }))}
                          />
                        </div>
                        {error && (
                          <div className="col-12">
                            <div className="zora-validation-msg" role="alert">
                              <i className="fas fa-exclamation-circle" aria-hidden="true"></i>
                              <span>{error}</span>
                            </div>
                          </div>
                        )}
                        <div className="col-12 mt-3">
                          <button type="submit" className="btn btn-primary fw-bold w-100 shadow-sm contact-submit-button" disabled={submitting}>
                            <i className="fas fa-paper-plane me-2" aria-hidden="true"></i>
                            {submitting ? 'Sending...' : 'Send Message'}
                          </button>
                        </div>
                      </div>
                    </form>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="contact-faq-section py-4">
          <div className="container py-2">
            <div className="text-center mb-4">
              <span className="text-uppercase fw-bold text-muted-custom contact-faq-eyebrow">Instant Answers</span>
              <h2 className="contact-faq-title">Frequently Asked Questions</h2>
            </div>
            <div className="row justify-content-center">
              <div className="col-lg-8">
                {faqs.map(faq => (
                  <details className="faq-box-item" key={faq.question}>
                    <summary className="faq-box-header">
                      <span>{faq.question}</span>
                      <span className="faq-toggle-sign" aria-hidden="true"></span>
                    </summary>
                    <div className="faq-box-body">{faq.answer}</div>
                  </details>
                ))}
              </div>
            </div>
          </div>
        </section>

        <section className="contact-trust-section py-3 border-top">
          <div className="container">
            <div className="row g-2 g-md-3 text-center text-md-start">
              {trustPoints.map(point => (
                <div className="col-6 col-md-3" key={point.title}>
                  <div className="trust-strip-item">
                    <div className="fw-bold text-xs contact-trust-title">
                      {point.icon && <i className={`${point.icon} me-1`} aria-hidden="true"></i>}
                      {point.title}
                    </div>
                    <div className="text-muted-custom contact-trust-detail">{point.detail}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
