'use client';

import React, { useEffect } from 'react';

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error('Unhandled global error:', error);
  }, [error]);

  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>We&rsquo;ll be right back | ZORA</title>
        <style>{`
          *{box-sizing:border-box}
          body{margin:0;min-height:100vh;display:grid;place-items:center;padding:24px;font-family:'DM Sans',Arial,sans-serif;background:#f8fafc;color:#1e293b}
          .error-card{width:min(560px,100%);padding:48px 34px;text-align:center;background:#fff;border:1px solid #fed7aa;border-radius:24px;box-shadow:0 20px 55px rgba(15,23,42,.12)}
          .mark{width:72px;height:72px;margin:0 auto 22px;display:grid;place-items:center;border-radius:50%;font-size:31px;font-weight:800;color:#fff;background:#fb7c00}
          .code{margin:0 0 8px;color:#fb7c00;font-size:13px;font-weight:700;letter-spacing:1.5px;text-transform:uppercase}
          h1{margin:0 0 12px;font-size:30px;font-weight:800;color:#0f172a}
          p{margin:0 auto 25px;max-width:410px;line-height:1.65;color:#64748b}
          .actions{display:flex;flex-wrap:wrap;justify-content:center;gap:12px}
          button,a{display:inline-block;padding:12px 22px;border-radius:999px;font-weight:700;font-size:15px;text-decoration:none;cursor:pointer;border:0}
          .primary{background:#fb7c00;color:#fff}
          .primary:hover{background:#ea6c00}
          .secondary{background:#f1f5f9;color:#334155;border:1px solid #cbd5e1}
          .secondary:hover{background:#e2e8f0}
        `}</style>
      </head>
      <body>
        <main className="error-card" role="alert">
          <div className="mark">!</div>
          <p className="code">ERROR 500</p>
          <h1>Something went wrong</h1>
          <p>We&rsquo;re working to restore this page. Please try again shortly.</p>
          <div className="actions">
            <button type="button" className="primary" onClick={() => reset()}>
              Try again
            </button>
            <a href="/" className="secondary">
              Return home
            </a>
          </div>
        </main>
      </body>
    </html>
  );
}
