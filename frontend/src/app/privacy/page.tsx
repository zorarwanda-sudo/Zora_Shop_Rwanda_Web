'use client';

import React from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

export default function PrivacyPage() {
  return (
    <>
      <Header />

      <main className="legal-policy-page">
        <section className="page-hero-index-bg">
          <div className="hero-grid-lines" aria-hidden="true"></div>
          <div className="container position-relative legal-hero-content">
            <div className="row align-items-center">
              <div className="col-lg-9">
                <span className="hero-eyebrow">Legal &amp; Data Protection</span>
                <h1 className="hero-main-title">
                  Privacy &amp; <span className="brand-highlight">Data Protection Policy</span>
                </h1>
                <p className="hero-main-desc">
                  As developers and store owners, we respect your personal data. This document outlines transparently what information we collect, why we need it to deliver your packages, and how we protect your security.
                </p>
                <p className="legal-update-note">Encrypted with SSL/TLS • Strictly Zero Data Selling • Last updated September 2026</p>
              </div>
            </div>
          </div>
        </section>

        <section className="legal-highlights-section">
          <div className="container">
            <div className="row g-3">
              <div className="col-md-4">
                <div className="legal-highlight-card">
                  <div className="legal-highlight-title">256-Bit SSL/TLS Encryption</div>
                  <div className="legal-highlight-description">All checkout data is encrypted end-to-end.</div>
                </div>
              </div>
              <div className="col-md-4">
                <div className="legal-highlight-card">
                  <div className="legal-highlight-title">Zero Third-Party Data Selling</div>
                  <div className="legal-highlight-description">We never sell, rent, or lease your phone number or data.</div>
                </div>
              </div>
              <div className="col-md-4">
                <div className="legal-highlight-card">
                  <div className="legal-highlight-title"><i className="fas fa-mobile-alt text-warning me-1" aria-hidden="true"></i>Safe Payment Isolation</div>
                  <div className="legal-highlight-description">MoMo PINs and card details are never stored on our servers.</div>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section className="legal-content-section">
          <div className="container">
            <div className="row g-3 g-lg-4">
              <aside className="col-lg-4 d-none d-lg-block">
                <div className="policy-sidebar-card">
                  <h2>Policy Sections</h2>
                  <nav aria-label="Privacy policy sections">
                    <a className="policy-nav-link" href="#sec-collect">1. What We Collect &amp; Why</a>
                    <a className="policy-nav-link" href="#sec-financial">2. Payments &amp; Financial Safety</a>
                    <a className="policy-nav-link" href="#sec-dispatch">3. Courier Data Protection</a>
                    <a className="policy-nav-link" href="#sec-protection">4. Technical Security Measures</a>
                    <a className="policy-nav-link" href="#sec-rights">5. Your Rights &amp; Data Deletion</a>
                  </nav>
                  <div className="policy-sidebar-contact">
                    <div>Data Inquiries or Deletion?</div>
                    <p>You can request full data export or deletion anytime.</p>
                    <a href="mailto:privacy@zora.rw"><i className="fas fa-envelope me-1" aria-hidden="true"></i>privacy@zora.rw</a>
                  </div>
                </div>
              </aside>

              <div className="col-lg-8">
                <article className="policy-card" id="sec-collect">
                  <div className="policy-header">
                    <span className="policy-section-num">01</span>
                    <h2>What Information We Collect &amp; Why</h2>
                  </div>
                  <div className="policy-body">
                    <p>We only collect the minimum data needed to fulfill your purchases and ensure smooth delivery across Rwanda:</p>
                    <div className="policy-check-row"><strong>Contact Information:</strong> Your name and active phone number, so our system can send order confirmations and our courier can call before arriving.</div>
                    <div className="policy-check-row"><strong>Delivery Location:</strong> Your Kigali sector, neighborhood, or upcountry coach agency so our logistics team can navigate accurately.</div>
                    <div className="policy-check-row mb-0"><strong>Order Records:</strong> Past purchases, sizes selected, and tracking numbers so you can monitor packages and request sizing swaps.</div>
                  </div>
                </article>

                <article className="policy-card" id="sec-financial">
                  <div className="policy-header">
                    <span className="policy-section-num">02</span>
                    <h2>Payments &amp; Financial Data Safety</h2>
                  </div>
                  <div className="policy-body">
                    <p><strong>We never store, see, or handle your Mobile Money PIN or credit card security codes.</strong></p>
                    <p>When you initiate a Mobile Money payment, the transaction request is forwarded securely to MTN or Airtel’s official payment APIs, which send a USSD prompt directly to your phone. Card payments are processed through certified payment gateways.</p>
                    <div className="policy-security-note">Zora staff and dispatch couriers will never ask you for your MoMo PIN, bank password, or OTP. Never disclose your PIN to anyone.</div>
                  </div>
                </article>

                <article className="policy-card" id="sec-dispatch">
                  <div className="policy-header">
                    <span className="policy-section-num">03</span>
                    <h2>Courier Data Protection</h2>
                  </div>
                  <div className="policy-body">
                    <p>Motorcycle couriers are provided <strong>only</strong> the delivery recipient’s name, phone number, and physical drop-off destination for the specific active delivery route.</p>
                    <p className="mb-0">Couriers do not have access to your payment history, account passwords, or other personal details. Dispatch information is limited to fulfilling the active delivery.</p>
                  </div>
                </article>

                <article className="policy-card" id="sec-protection">
                  <div className="policy-header">
                    <span className="policy-section-num">04</span>
                    <h2>Technical Security Measures</h2>
                  </div>
                  <div className="policy-body">
                    <p>Our engineering infrastructure follows security best practices:</p>
                    <div className="policy-check-row"><strong>Encrypted in Transit:</strong> Web traffic is protected with HTTPS and TLS encryption.</div>
                    <div className="policy-check-row"><strong>Password Protection:</strong> Account passwords are stored using salted one-way hashing.</div>
                    <div className="policy-check-row mb-0"><strong>Advertising Trackers:</strong> We do not use cross-site advertising trackers to sell customer profiles.</div>
                  </div>
                </article>

                <article className="policy-card policy-card-last" id="sec-rights">
                  <div className="policy-header">
                    <span className="policy-section-num">05</span>
                    <h2>Your Rights &amp; Account Deletion</h2>
                  </div>
                  <div className="policy-body">
                    <p>You retain ownership of your personal information and may request a copy of your data or ask us to delete your account and contact history.</p>
                    <div className="d-flex flex-wrap gap-2 mt-2">
                      <a href="mailto:privacy@zora.rw" className="btn btn-sm btn-primary px-3 py-2 fw-semibold privacy-contact-button">
                        <i className="fas fa-envelope me-1" aria-hidden="true"></i>Email: privacy@zora.rw
                      </a>
                      <Link href="/contact" className="btn btn-sm btn-outline-secondary px-3 py-2 fw-semibold privacy-contact-link">Contact Support</Link>
                    </div>
                  </div>
                </article>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
