'use client';

import { useEffect, useState } from 'react';
import { StoreSettings } from '@/types';

export const DEFAULT_WHATSAPP_NUMBER = '+250 791 746 046';

export function normalizeWhatsappDigits(raw?: string | null): string {
  const digits = String(raw || DEFAULT_WHATSAPP_NUMBER).replace(/\D/g, '');
  if (!digits) return '250791746046';
  if (digits.startsWith('0') && digits.length === 10) return `250${digits.slice(1)}`;
  if (digits.length === 9 && (digits.startsWith('78') || digits.startsWith('79') || digits.startsWith('72') || digits.startsWith('73'))) {
    return `250${digits}`;
  }
  return digits;
}

export function getWhatsappUrl(settings?: Partial<StoreSettings> | null, message?: string): string {
  const raw = settings?.whatsapp_number || settings?.support_phone || DEFAULT_WHATSAPP_NUMBER;
  const digits = normalizeWhatsappDigits(raw);
  const base = `https://wa.me/${digits}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

export function getSupportPhoneDisplay(settings?: Partial<StoreSettings> | null): string {
  return String(settings?.support_phone || settings?.whatsapp_number || DEFAULT_WHATSAPP_NUMBER).trim() || DEFAULT_WHATSAPP_NUMBER;
}

export function getWhatsappDisplay(settings?: Partial<StoreSettings> | null): string {
  return String(settings?.whatsapp_number || settings?.support_phone || DEFAULT_WHATSAPP_NUMBER).trim() || DEFAULT_WHATSAPP_NUMBER;
}

export function getTelUrl(raw?: string | null): string {
  const digits = normalizeWhatsappDigits(raw);
  return `tel:+${digits}`;
}

export function useStoreSettings(): Partial<StoreSettings> {
  const [settings, setSettings] = useState<Partial<StoreSettings>>({});

  useEffect(() => {
    let active = true;

    const load = () => {
      fetch('/api/settings', { cache: 'no-store' })
        .then(response => response.json())
        .then(data => {
          if (active && data.status === 'success' && data.settings) {
            setSettings(data.settings);
          }
        })
        .catch(() => {});
    };

    load();
    window.addEventListener('zora:settings-updated', load);
    return () => {
      active = false;
      window.removeEventListener('zora:settings-updated', load);
    };
  }, []);

  return settings;
}
