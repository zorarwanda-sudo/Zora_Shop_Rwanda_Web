'use client';

import React from 'react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

export default function DeliveryInfoPage() {
  return (
    <>
      <Header />

      <main className="delivery-info-page">
        <section className="delivery-info-hero">
          <div className="delivery-info-hero-overlay" aria-hidden="true"></div>
          <div className="hero-grid-lines delivery-info-hero-lines" aria-hidden="true"></div>
          <div className="container position-relative delivery-info-hero-content">
            <div className="section-eyebrow">Fast &amp; Reliable</div>
            <h1>Delivery <span>Information &amp; Coverage</span></h1>
            <p>Swift delivery across all Kigali sectors and provincial districts across Rwanda.</p>
          </div>
        </section>

        <section className="delivery-info-content">
          <div className="container py-4">
            <div className="row g-5">
              <div className="col-lg-6">
                <h2 className="delivery-info-section-title">Delivery Fee Methods</h2>

                <article className="delivery-method-card">
                  <div className="delivery-method-heading">
                    <i className="fas fa-motorcycle text-accent" aria-hidden="true"></i>
                    <h3>1. Kigali Doorstep Delivery</h3>
                  </div>
                  <p>Orders placed within Kigali City (Gasabo, Kicukiro, Nyarugenge) are dispatched via our dedicated fleet of motorcycle riders.</p>
                  <ul>
                    <li><strong>Standard Delivery:</strong> Fee: 1,500 RWF (FREE for orders over 60,000 RWF).</li>
                    <li><strong>Express VIP Delivery:</strong> 45–90 minutes priority courier • Fee: 3,000 RWF.</li>
                    <li><strong>Operating Hours:</strong> Every day from 8:00 AM to 9:30 PM.</li>
                  </ul>
                  <div className="delivery-method-time">
                    <span>Estimated Time:</span>
                    <strong>2–4 Hours</strong>
                  </div>
                </article>

                <article className="delivery-method-card">
                  <div className="delivery-method-heading">
                    <i className="fas fa-bus text-primary" aria-hidden="true"></i>
                    <h3>2. Provincial Delivery Across Rwanda</h3>
                  </div>
                  <p>For customers outside Kigali (Musanze, Rubavu, Huye, Rwamagana, Nyagatare, Rusizi, Muhanga, etc.):</p>
                  <ul>
                    <li>Packages are dispatched securely via reputable inter-district bus agencies.</li>
                    <li><strong>Fee:</strong> Standard 4,000 RWF. The bus agency will notify you by phone for parcel collection.</li>
                  </ul>
                  <div className="delivery-method-time">
                    <span>Estimated Time:</span>
                    <strong>24–48 Hours</strong>
                  </div>
                </article>

                <article className="delivery-method-card delivery-method-card-last">
                  <div className="delivery-method-heading">
                    <i className="fas fa-store text-success" aria-hidden="true"></i>
                    <h3>3. Free Store Pickup</h3>
                  </div>
                  <p>Select “Store Pickup” at checkout to collect your items at our central Kigali fulfillment hub (KN 3 Rd), free of charge within 30 minutes of placing your order.</p>
                  <div className="delivery-method-time">
                    <span>Estimated Time:</span>
                    <strong>Ready in 30 Minutes</strong>
                  </div>
                </article>
              </div>

              <div className="col-lg-6">
                <section className="delivery-faq-panel">
                  <h2 className="delivery-info-section-title">Frequently Asked Questions</h2>

                  <article className="delivery-faq-item">
                    <h3><i className="fas fa-box-open text-accent" aria-hidden="true"></i>How can I track my order?</h3>
                    <p>Once your order is dispatched, you will receive an SMS and email with a tracking link. You can also view real-time status in the “Track My Order” section of your account.</p>
                  </article>

                  <article className="delivery-faq-item">
                    <h3><i className="fas fa-money-bill-wave text-accent" aria-hidden="true"></i>Do you offer Cash on Delivery (COD)?</h3>
                    <p>Yes! We offer Pay on Delivery for all orders within Kigali. For upcountry deliveries, advance payment via Mobile Money or Card is required.</p>
                  </article>

                  <article className="delivery-faq-item">
                    <h3><i className="fas fa-undo-alt text-accent" aria-hidden="true"></i>What happens if I’m not home?</h3>
                    <p>Our delivery agent will call you before arriving. If you are unavailable, we can reschedule the delivery for the next working day or leave it with a designated person.</p>
                  </article>

                  <article className="delivery-faq-item delivery-faq-item-last">
                    <h3><i className="fas fa-shield-alt text-accent" aria-hidden="true"></i>What if my item arrives damaged?</h3>
                    <p>We have a strict quality control process. If your item is damaged during transit, please contact our support team immediately for a free replacement.</p>
                  </article>
                </section>
              </div>
            </div>
          </div>
        </section>
      </main>

      <Footer />
    </>
  );
}
