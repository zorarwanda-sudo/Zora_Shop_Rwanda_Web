'use client';

import { useEffect, useState } from 'react';
import { StoreSettings } from '@/types';

export function useStoreSettings(): Partial<StoreSettings> {
  const [settings, setSettings] = useState<Partial<StoreSettings>>({});

  useEffect(() => {
    let active = true;

    fetch('/api/admin/settings')
      .then(response => response.json())
      .then(data => {
        if (active && data.status === 'success' && data.settings) {
          setSettings(data.settings);
        }
      })
      .catch(() => {});

    return () => {
      active = false;
    };
  }, []);

  return settings;
}
