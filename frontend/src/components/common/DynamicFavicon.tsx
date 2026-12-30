'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { getFestiveState } from '@/lib/festive';

interface IconSpec {
  rel: string;
  href: string;
  sizes?: string;
  type: string;
}

function getIconSpecs(hatOn: boolean): IconSpec[] {
  const version = hatOn ? 'hat-on' : 'hat-off';
  return hatOn
    ? [
        { rel: 'icon', href: `/favicon-hat.ico?v=${version}`, type: 'image/x-icon' },
        { rel: 'shortcut icon', href: `/favicon-hat.ico?v=${version}`, type: 'image/x-icon' },
        { rel: 'icon', href: `/uploads/favicon-hat-48.png?v=${version}`, sizes: '48x48', type: 'image/png' },
        { rel: 'icon', href: `/uploads/favicon-hat-96.png?v=${version}`, sizes: '96x96', type: 'image/png' },
        { rel: 'apple-touch-icon', href: `/uploads/apple-touch-icon-hat.png?v=${version}`, sizes: '180x180', type: 'image/png' },
      ]
    : [
        { rel: 'icon', href: `/favicon.ico?v=${version}`, type: 'image/x-icon' },
        { rel: 'shortcut icon', href: `/favicon.ico?v=${version}`, type: 'image/x-icon' },
        { rel: 'icon', href: `/uploads/favicon-48.png?v=${version}`, sizes: '48x48', type: 'image/png' },
        { rel: 'icon', href: `/uploads/favicon-96.png?v=${version}`, sizes: '96x96', type: 'image/png' },
        { rel: 'apple-touch-icon', href: `/uploads/apple-touch-icon.png?v=${version}`, sizes: '180x180', type: 'image/png' },
      ];
}

/**
 * Updates favicon URLs in place without ever removing React-managed <link> nodes
 * from <head> (removing Next.js metadata nodes causes `removeChild` crashes).
 */
function applyHeadIcons(hatOn: boolean) {
  const specs = getIconSpecs(hatOn);
  const existing = Array.from(
    document.head.querySelectorAll<HTMLLinkElement>(
      'link[rel="icon"], link[rel="shortcut icon"], link[rel="apple-touch-icon"]'
    )
  );

  // Update any existing React/Next-managed icon links in place
  for (const el of existing) {
    const rel = el.getAttribute('rel') || '';
    const sizes = el.getAttribute('sizes') || '';
    const type = el.getAttribute('type') || '';

    let target: IconSpec;
    if (rel === 'apple-touch-icon') {
      target = specs.find(s => s.rel === 'apple-touch-icon')!;
    } else if (rel === 'shortcut icon') {
      target = specs.find(s => s.rel === 'shortcut icon')!;
    } else if (sizes === '48x48') {
      target = specs.find(s => s.sizes === '48x48')!;
    } else if (sizes === '96x96') {
      target = specs.find(s => s.sizes === '96x96')!;
    } else if (type === 'image/png') {
      target = specs.find(s => s.sizes === '96x96')!;
    } else {
      target = specs[0];
    }

    if (el.getAttribute('href') !== target.href) {
      el.setAttribute('href', target.href);
    }
    if (el.getAttribute('type') !== target.type) {
      el.setAttribute('type', target.type);
    }
  }

  // Ensure a dynamic override link exists for browsers that ignore in-place edits on metadata icons
  const versionTag = hatOn ? 'hat-on' : 'hat-off';
  const primarySpec = specs[0];
  let dynamicLink = document.head.querySelector<HTMLLinkElement>('link[data-zora-dynamic-icon="primary"]');
  if (!dynamicLink) {
    dynamicLink = document.createElement('link');
    dynamicLink.setAttribute('data-zora-dynamic-icon', 'primary');
    dynamicLink.rel = 'icon';
    dynamicLink.type = primarySpec.type;
    dynamicLink.href = primarySpec.href;
    document.head.appendChild(dynamicLink);
  } else if (dynamicLink.getAttribute('href') !== primarySpec.href) {
    dynamicLink.setAttribute('href', primarySpec.href);
    dynamicLink.setAttribute('type', primarySpec.type);
  }
  dynamicLink.setAttribute('data-zora-favicon-state', versionTag);
}

export function DynamicFavicon() {
  const pathname = usePathname();

  useEffect(() => {
    let active = true;
    let expiryTimer: number | null = null;

    const syncFavicon = () => {
      fetch('/api/settings', { cache: 'no-store' })
        .then(r => r.json())
        .then(d => {
          if (!active) return;
          const festive = getFestiveState(d?.settings);
          applyHeadIcons(festive.hatOn);
          if (expiryTimer !== null) window.clearTimeout(expiryTimer);
          if (festive.hatOn && festive.expiryMs !== null) {
            const wait = festive.expiryMs - Date.now();
            if (wait > 0 && wait < 2147483000) {
              expiryTimer = window.setTimeout(() => {
                if (active) applyHeadIcons(false);
              }, wait + 250);
            }
          }
        })
        .catch(() => {});
    };

    syncFavicon();
    window.addEventListener('zora:settings-updated', syncFavicon);

    return () => {
      active = false;
      if (expiryTimer !== null) window.clearTimeout(expiryTimer);
      window.removeEventListener('zora:settings-updated', syncFavicon);
    };
  }, [pathname]);

  return null;
}
