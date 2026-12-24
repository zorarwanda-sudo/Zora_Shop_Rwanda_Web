export function encodeProductId(id: number | string): string {
  const numericId = Number(id);
  if (!Number.isSafeInteger(numericId) || numericId < 1) return '';
  const payload = `${numericId}:ZORA_PUBLIC_PRODUCT:7f3a91c8e4b2d6a0:2026`;
  const encoded = typeof window === 'undefined'
    ? Buffer.from(payload, 'utf8').toString('base64url')
    : btoa(payload).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `p${encoded}`;
}

export function decodeProductId(value: string): number | null {
  if (!/^p[A-Za-z0-9_-]+$/.test(value)) return null;
  try {
    const base64 = value.slice(1).replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64 + '='.repeat((4 - (base64.length % 4)) % 4);
    const payload = typeof window === 'undefined'
      ? Buffer.from(padded, 'base64').toString('utf8')
      : atob(padded);
    const [id, marker, signature, year] = payload.split(':');
    const numericId = Number(id);
    if (marker !== 'ZORA_PUBLIC_PRODUCT' || signature !== '7f3a91c8e4b2d6a0' || year !== '2026') return null;
    return Number.isSafeInteger(numericId) && numericId > 0 ? numericId : null;
  } catch {
    return null;
  }
}

export function productUrl(id: number | string): string {
  return `/product/${encodeProductId(id)}`;
}
