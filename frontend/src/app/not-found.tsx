import React from 'react';
import Link from 'next/link';

export default function NotFound() {
  return (
    <div className="zora-error-shell">
      <main className="zora-error-card">
        <div className="zora-error-mark">!</div>
        <p className="zora-error-code">ERROR 404</p>
        <h1 className="zora-error-title">Page not found</h1>
        <p className="zora-error-desc">
          The page you&rsquo;re looking for may have been moved, removed, or the link may be incorrect.
        </p>
        <div className="zora-error-actions">
          <Link href="/" className="zora-error-btn-primary">
            Return home
          </Link>
          <Link href="/shop" className="zora-error-btn-secondary">
            Browse shop
          </Link>
        </div>
      </main>
    </div>
  );
}
