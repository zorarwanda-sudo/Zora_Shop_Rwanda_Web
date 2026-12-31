'use client';

import React, { Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useSearchParams } from 'next/navigation';

const QUIET_API_PATTERNS = [
  /\/api\/health\b/i,
  /\/api\/notifications\b/i,
  /\/api\/support\/.*poll/i,
  /\/api\/products\/suggestions\b/i,
];

function isQuietRequest(input: RequestInfo | URL): boolean {
  const url =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.href
        : input?.url || '';
  if (!url.includes('/api/')) return true;
  return QUIET_API_PATTERNS.some(re => re.test(url));
}

function TopProgressBarInner() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [visible, setVisible] = useState(false);
  const [progress, setProgress] = useState(0);

  const activeFetchesRef = useRef(0);
  const navigatingRef = useRef(false);
  const trickleTimerRef = useRef<number | null>(null);
  const finishTimerRef = useRef<number | null>(null);
  const safetyTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (trickleTimerRef.current !== null) {
      window.clearInterval(trickleTimerRef.current);
      trickleTimerRef.current = null;
    }
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
  }, []);

  const done = useCallback((force = false) => {
    if (!force && (activeFetchesRef.current > 0 || navigatingRef.current)) return;
    if (trickleTimerRef.current !== null) {
      window.clearInterval(trickleTimerRef.current);
      trickleTimerRef.current = null;
    }
    if (safetyTimerRef.current !== null) {
      window.clearTimeout(safetyTimerRef.current);
      safetyTimerRef.current = null;
    }
    setProgress(100);
    if (finishTimerRef.current !== null) window.clearTimeout(finishTimerRef.current);
    finishTimerRef.current = window.setTimeout(() => {
      setVisible(false);
      setProgress(0);
      finishTimerRef.current = null;
    }, 240);
  }, []);

  const start = useCallback(() => {
    if (finishTimerRef.current !== null) {
      window.clearTimeout(finishTimerRef.current);
      finishTimerRef.current = null;
    }
    setVisible(true);
    setProgress(prev => (prev > 8 && prev < 92 ? prev : 16));

    if (trickleTimerRef.current === null) {
      trickleTimerRef.current = window.setInterval(() => {
        setProgress(prev => {
          if (prev >= 90) return 90;
          const step = prev < 45 ? 10 : prev < 70 ? 5 : 2;
          return Math.min(90, prev + step);
        });
      }, 220);
    }

    if (safetyTimerRef.current !== null) window.clearTimeout(safetyTimerRef.current);
    safetyTimerRef.current = window.setTimeout(() => {
      navigatingRef.current = false;
      activeFetchesRef.current = 0;
      done(true);
    }, 10000);
  }, [done]);

  // Complete navigation indicator once Next.js updates pathname or query params
  const routeKey = `${pathname}?${searchParams?.toString() || ''}`;
  useEffect(() => {
    if (navigatingRef.current) {
      navigatingRef.current = false;
      done();
    }
  }, [routeKey, done]);

  // Listen for internal link clicks & fetch calls globally
  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      const anchor = target?.closest('a[href]') as HTMLAnchorElement | null;
      if (!anchor) return;
      if (anchor.hasAttribute('download') || anchor.getAttribute('target') === '_blank') return;

      const rawHref = anchor.getAttribute('href') || '';
      if (!rawHref || rawHref.startsWith('#') || /^(mailto:|tel:|javascript:)/i.test(rawHref)) return;

      try {
        const dest = new URL(anchor.href, window.location.href);
        if (dest.origin !== window.location.origin) return;
        const currentUrl = new URL(window.location.href);
        if (dest.pathname === currentUrl.pathname && dest.search === currentUrl.search) return;
        navigatingRef.current = true;
        start();
      } catch {
        // Ignore malformed URLs
      }
    };

    const originalFetch = window.fetch.bind(window);
    window.fetch = async (...args: Parameters<typeof fetch>) => {
      const quiet = isQuietRequest(args[0]);
      if (!quiet) {
        activeFetchesRef.current += 1;
        start();
      }
      try {
        return await originalFetch(...args);
      } finally {
        if (!quiet) {
          activeFetchesRef.current = Math.max(0, activeFetchesRef.current - 1);
          done();
        }
      }
    };

    const originalPushState = window.history.pushState.bind(window.history);
    window.history.pushState = (...args: Parameters<typeof window.history.pushState>) => {
      const result = originalPushState(...args);
      if (navigatingRef.current) {
        navigatingRef.current = false;
        window.setTimeout(() => done(), 120);
      }
      return result;
    };

    document.addEventListener('click', onClick, true);
    return () => {
      document.removeEventListener('click', onClick, true);
      window.fetch = originalFetch;
      window.history.pushState = originalPushState;
      clearTimers();
    };
  }, [start, done, clearTimers]);

  return (
    <div
      className={`zora-top-progress${visible ? ' is-visible' : ''}`}
      aria-hidden="true"
    >
      <div
        className="zora-top-progress-bar"
        style={{
          width: `${progress}%`,
          opacity: visible ? 1 : 0,
        }}
      />
    </div>
  );
}

export function TopProgressBar() {
  return (
    <Suspense fallback={null}>
      <TopProgressBarInner />
    </Suspense>
  );
}
