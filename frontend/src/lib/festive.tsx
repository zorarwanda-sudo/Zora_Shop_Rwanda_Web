'use client';

import React from 'react';

export interface FestiveState {
  hatOn: boolean;
  headerOn: boolean;
  heroOn: boolean;
  footerOn: boolean;
  style: string;
  expiryMs: number | null;
  expired: boolean;
}

const isFlagOn = (val: unknown) => val === '1' || val === 'true' || val === true || val === 1;

export function parseKigaliExpiryMs(raw: unknown): number | null {
  const s = String(raw || '').trim();
  if (!s || s === '0000-00-00 00:00:00') return null;
  // Treat naive "YYYY-MM-DD HH:mm" or "YYYY-MM-DDTHH:mm" as Africa/Kigali (+02:00)
  const iso = /[Z+\-]\d{2}:?\d{2}$/i.test(s) ? s.replace(' ', 'T') : `${s.replace(' ', 'T')}+02:00`;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : null;
}

export function getFestiveState(settings: Record<string, any> | null | undefined, nowMs = Date.now()): FestiveState {
  if (!settings) {
    return { hatOn: false, headerOn: false, heroOn: false, footerOn: false, style: 'christmas', expiryMs: null, expired: false };
  }
  const expiryMs = parseKigaliExpiryMs(settings.logo_christmas_hat_expiry);
  const expired = expiryMs !== null && expiryMs <= nowMs;
  const style = String(settings.footer_holiday_style || 'christmas');

  return {
    hatOn: !expired && isFlagOn(settings.logo_christmas_hat),
    headerOn: !expired && isFlagOn(settings.header_holiday_enabled),
    heroOn: !expired && isFlagOn(settings.hero_holiday_enabled),
    footerOn: !expired && isFlagOn(settings.footer_holiday_enabled),
    style,
    expiryMs,
    expired,
  };
}

export function SantaHat({
  size = 'md',
}: {
  size?: 'sm' | 'md';
}) {
  const style: React.CSSProperties =
    size === 'sm'
      ? {
          position: 'absolute',
          top: '-8px',
          left: '-6px',
          width: '22px',
          height: '19px',
          transform: 'rotate(-16deg)',
          pointerEvents: 'none',
          filter: 'drop-shadow(0 1px 2px rgba(0,0,0,0.22))',
          zIndex: 2,
        }
      : {
          position: 'absolute',
          top: '-10px',
          left: '-8px',
          width: '28px',
          height: '24px',
          transform: 'rotate(-16deg)',
          pointerEvents: 'none',
          filter: 'drop-shadow(0 2px 3px rgba(0,0,0,0.28))',
          zIndex: 2,
        };

  return (
    <svg viewBox="0 0 64 54" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true" style={style}>
      <path d="M12 36C14 17 28 7 45 10C52 11 57 16 58 22C50 18 43 22 41 34L12 36Z" fill="#DC2626" />
      <path d="M22 14C30 9 40 9 48 12C40 12 31 15 24 22L22 14Z" fill="#EF4444" opacity="0.7" />
      <circle cx="57" cy="24" r="6" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
      <rect x="7" y="33" width="38" height="11" rx="5.5" fill="#FFFFFF" stroke="#E2E8F0" strokeWidth="1.5" />
    </svg>
  );
}
