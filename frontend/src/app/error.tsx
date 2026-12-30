'use client';

import React, { useEffect } from 'react';
import Link from 'next/link';

export default function AppError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Unhandled page error:', error);
  }, [error]);

  return (
    <div className="zora-error-shell">
      <main className="zora-error-card" role="alert">
        <div className="zora-error-mark">!</div>
        <p className="zora-error-code">ERROR 500</p>
        <h1 className="zora-error-title">Something went wrong</h1>
        <p className="zora-error-desc">
          We&rsquo;re working to restore this page. Please try again shortly.
        </p>
        <div className="zora-error-actions">
          <button type="button" className="zora-error-btn-primary" onClick={() => reset()}>
            Try again
          </button>
          <Link href="/" className="zora-error-btn-secondary">
            Return home
          </Link>
        </div>
      </main>
    </div>
  );
}
