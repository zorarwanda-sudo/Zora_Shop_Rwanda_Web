'use client';

import React from 'react';
import Link from 'next/link';

interface ContentPage {
  title: string;
  slug: string;
  description: string;
  link: string;
}

const PAGES: ContentPage[] = [
  {
    title: 'About Us',
    slug: 'about',
    description: 'Store story, mission, Rwanda delivery coverage, and customer pledge.',
    link: '/about'
  },
  {
    title: 'How to Order',
    slug: 'how_to_order',
    description: 'Step-by-step instructions for placing orders, payment, and delivery options.',
    link: '/how-to-order'
  },
  {
    title: 'Returns & Refunds',
    slug: 'returns',
    description: '7-day product return policy, replacement guarantee, and refund process.',
    link: '/returns'
  },
  {
    title: 'Privacy Policy',
    slug: 'privacy',
    description: 'Data privacy handling, customer security, and personal information protection.',
    link: '/privacy'
  },
  {
    title: 'Terms of Service',
    slug: 'terms',
    description: 'Legal terms governing store transactions, user rights, and purchases.',
    link: '/terms'
  }
];

export default function AdminContentPage() {
  return (
    <div className="admin-page-container">
      <div className="d-flex justify-content-between align-items-center mb-4 flex-wrap gap-2">
        <div>
          <h2 className="admin-page-title m-0" style={{ fontFamily: "'Playfair Display', serif", color: 'var(--primary)', fontWeight: 700 }}>
            <i className="fas fa-file-alt me-2 text-accent"></i> Website Content & Pages
          </h2>
          <small className="text-muted">Manage policy documents, institutional pages, and store customer information.</small>
        </div>
      </div>

      <div className="row g-4">
        {PAGES.map((page, idx) => (
          <div key={idx} className="col-md-6 col-lg-4">
            <div className="dashboard-card d-flex flex-column justify-content-between h-100">
              <div>
                <div className="d-flex align-items-center justify-content-between mb-3">
                  <span className="badge bg-primary bg-opacity-10 text-primary px-2 py-1 font-monospace" style={{ fontSize: '0.75rem' }}>
                    /{page.slug}
                  </span>
                  <i className="fas fa-check-circle text-success"></i>
                </div>
                <h5 className="fw-bold mb-2" style={{ color: 'var(--primary)', fontFamily: "'Playfair Display', serif" }}>
                  {page.title}
                </h5>
                <p className="text-muted small mb-4">{page.description}</p>
              </div>
              <div className="d-flex justify-content-between align-items-center pt-3 border-top" style={{ borderColor: 'var(--border)' }}>
                <span className="text-success small fw-semibold">Published</span>
                <Link href={page.link} target="_blank" className="btn btn-sm btn-outline-primary" style={{ fontSize: '0.75rem', borderRadius: '6px' }}>
                  <i className="fas fa-external-link-alt me-1"></i> Preview Page
                </Link>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
