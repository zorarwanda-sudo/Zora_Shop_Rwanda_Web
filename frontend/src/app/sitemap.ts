import type { MetadataRoute } from 'next';
import { productUrl } from '@/lib/productUrl';

const BASE_URL = process.env.NEXT_PUBLIC_SITE_URL || 'https://zorashoprw.com';
const BACKEND_URL = (process.env.BACKEND_URL || 'https://zora-shop-rwanda-web-backend.vercel.app').replace(/\/+$/, '');

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const staticRoutes = [
    '',
    '/shop',
    '/about',
    '/contact',
    '/how-to-order',
    '/delivery-info',
    '/order-track',
    '/returns',
    '/privacy',
    '/terms',
  ].map(route => ({
    url: `${BASE_URL}${route}`,
    lastModified: new Date(),
    changeFrequency: 'weekly' as const,
    priority: route === '' ? 1 : route === '/shop' ? 0.9 : 0.6,
  }));

  let productRoutes: MetadataRoute.Sitemap = [];
  try {
    const res = await fetch(`${BACKEND_URL}/api/products?limit=500`, { next: { revalidate: 3600 } });
    if (res.ok) {
      const data = await res.json();
      const products = Array.isArray(data.products) ? data.products : [];
      productRoutes = products.map((p: any) => ({
        url: `${BASE_URL}${productUrl(p.id)}`,
        lastModified: p.created_at ? new Date(p.created_at) : new Date(),
        changeFrequency: 'daily' as const,
        priority: 0.8,
      }));
    }
  } catch {
    // Backend may be offline during static build.
  }

  return [...staticRoutes, ...productRoutes];
}
