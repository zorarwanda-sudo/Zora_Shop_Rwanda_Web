'use client';

import React from 'react';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';

export default function DeliveryInfoPage() {
  return (
    <>
      <Header />

      <div className="container py-5" style={{ maxWidth: '840px' }}>
        <div className="text-center mb-5">
          <div className="section-eyebrow text-uppercase" style={{ color: 'var(--accent)', fontWeight: 800 }}>Fast & Reliable</div>
          <h1 className="section-title mb-2">Delivery Information & Coverage</h1>
          <p className="text-muted">Swift delivery across all Kigali sectors and provincial districts across Rwanda.</p>
        </div>

        <div className="admin-card p-4 mb-4 shadow-sm" style={{ background: 'var(--card)', borderRadius: '14px', border: '1px solid var(--border)' }}>
          <h4 className="fw-bold mb-3 text-primary"><i className="fas fa-motorcycle me-2 text-accent"></i> 1. Kigali Doorstep Delivery</h4>
          <p className="text-muted small" style={{ lineHeight: 1.7 }}>
            Orders placed within Kigali City (Gasabo, Kicukiro, Nyarugenge) are dispatched via our dedicated fleet of motorcycle riders.
          </p>
          <ul className="small text-muted mb-0">
            <li className="mb-2"><strong>Standard Delivery:</strong> 2–4 hours &bull; Fee: 1,500 RFW (FREE for orders over 60,000 RFW).</li>
            <li className="mb-2"><strong>Express VIP Delivery:</strong> 45–90 minutes priority courier &bull; Fee: 3,000 RFW.</li>
            <li><strong>Operating Hours:</strong> Deliveries run every day from 8:00 AM to 9:30 PM.</li>
          </ul>
        </div>

        <div className="admin-card p-4 mb-4 shadow-sm" style={{ background: 'var(--card)', borderRadius: '14px', border: '1px solid var(--border)' }}>
          <h4 className="fw-bold mb-3 text-primary"><i className="fas fa-bus me-2 text-info"></i> 2. Provincial Delivery Across Rwanda</h4>
          <p className="text-muted small" style={{ lineHeight: 1.7 }}>
            For customers outside Kigali (Musanze, Rubavu, Huye, Rwamagana, Nyagatare, Rusizi, Muhanga, etc.):
          </p>
          <ul className="small text-muted mb-0">
            <li className="mb-2">Packages are dispatched securely via reputable inter-district bus agencies (Volcano, Horizon, Capital, Stella, etc.).</li>
            <li className="mb-2"><strong>Delivery Time:</strong> 24–48 hours to the nearest district bus terminal.</li>
            <li><strong>Fee:</strong> Standard 4,000 RFW. The bus agency will notify you by phone for parcel collection.</li>
          </ul>
        </div>

        <div className="admin-card p-4 shadow-sm" style={{ background: 'var(--card)', borderRadius: '14px', border: '1px solid var(--border)' }}>
          <h4 className="fw-bold mb-3 text-primary"><i className="fas fa-store me-2 text-success"></i> 3. Free Store Pickup</h4>
          <p className="text-muted small mb-0" style={{ lineHeight: 1.7 }}>
            Select &ldquo;Store Pickup&rdquo; at checkout to collect your items directly at our central Kigali fulfillment hub (KN 3 Rd) free of charge within 30 minutes of placing your order.
          </p>
        </div>
      </div>

      <Footer />
    </>
  );
}
