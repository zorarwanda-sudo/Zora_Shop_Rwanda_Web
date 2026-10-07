'use client';

import React from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useLanguage } from '@/context/LanguageContext';

export default function HowToOrderPage() {
  const { t } = useLanguage();

  const STEPS = [
    {
      num: '01',
      title: 'Find Your Products',
      desc: 'Browse our extensive catalog of fashion, footwear, luxury accessories, and tech. Use the search bar or category filters to find exactly what you need.',
      icon: 'fas fa-search'
    },
    {
      num: '02',
      title: 'Select Color & Size',
      desc: 'Click on the product to view detailed photos. Select your desired color variant and size option, then click "Add to Cart" or "Buy Now".',
      icon: 'fas fa-palette'
    },
    {
      num: '03',
      title: 'Provide Delivery Address',
      desc: 'Proceed to Checkout. Select your Rwanda province, district, sector, and enter your street code or gate number for direct doorstep delivery.',
      icon: 'fas fa-map-marker-alt'
    },
    {
      num: '04',
      title: 'Choose Payment & Confirm',
      desc: 'Select your preferred payment method: MTN Mobile Money (MoMo), Airtel Money, or Cash on Delivery. Confirm order and track it live!',
      icon: 'fas fa-check-circle'
    }
  ];

  return (
    <>
      <Header />

      <div className="container py-5" style={{ maxWidth: '860px' }}>
        <div className="text-center mb-5">
          <div className="section-eyebrow text-uppercase" style={{ color: 'var(--accent)', fontWeight: 800 }}>Simple 4-Step Process</div>
          <h1 className="section-title mb-2">{t('how_to_order')}</h1>
          <p className="text-muted">Ordering online in Rwanda has never been faster and easier.</p>
        </div>

        <div className="row g-4 mb-5">
          {STEPS.map((s, idx) => (
            <div key={idx} className="col-md-6">
              <div className="p-4 rounded-4 shadow-sm h-100 position-relative overflow-hidden" style={{ background: 'var(--card)', border: '1px solid var(--border)' }}>
                <span className="position-absolute end-0 top-0 p-3 fw-bold fs-1" style={{ color: 'var(--border)', opacity: 0.5, lineHeight: 1 }}>
                  {s.num}
                </span>
                <div className="rounded-circle d-flex align-items-center justify-content-center mb-3" style={{ width: '48px', height: '48px', background: 'rgba(59,130,246,0.1)', color: '#3b82f6', fontSize: '1.2rem' }}>
                  <i className={s.icon}></i>
                </div>
                <h5 className="fw-bold mb-2">{s.title}</h5>
                <p className="text-muted small mb-0" style={{ lineHeight: 1.6 }}>{s.desc}</p>
              </div>
            </div>
          ))}
        </div>

        <div className="text-center p-4 rounded-4 shadow-sm" style={{ background: 'var(--bg2)', border: '1px solid var(--border)' }}>
          <h4 className="fw-bold mb-2">Need Assistance Placing an Order?</h4>
          <p className="text-muted small mb-3">Our support team is active on WhatsApp to take your order manually.</p>
          <a
            href="https://wa.me/250785242513?text=Hello%20Zora,%20I%20would%20like%20assistance%20ordering."
            target="_blank"
            rel="noopener noreferrer"
            className="btn btn-success px-4 py-2 rounded-pill fw-bold text-decoration-none"
          >
            <i className="fab fa-whatsapp me-2"></i> Chat with Sales on WhatsApp
          </a>
        </div>
      </div>

      <Footer />
    </>
  );
}
