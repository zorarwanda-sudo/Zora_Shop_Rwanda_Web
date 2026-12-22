'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ProductCard } from '@/components/product/ProductCard';
import { useWishlist } from '@/context/WishlistContext';
import type { Product } from '@/types';

export default function FavoritesPage() {
  const { wishlist } = useWishlist();
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    setLoading(true);
    fetch('/api/products?limit=200')
      .then(r => r.json())
      .then(d => {
        if (!active) return;
        const list: Product[] = Array.isArray(d.products) ? d.products : [];
        setProducts(list.filter(p => wishlist.includes(p.id)));
      })
      .catch(() => {
        if (active) setProducts([]);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [wishlist]);

  return (
    <div style={{ minHeight: '100vh', display: 'flex', flexDirection: 'column', background: 'var(--bg)' }}>
      <Header />
      <main className="container py-5 flex-grow-1" style={{ marginTop: '20px' }}>
        <div className="d-flex flex-wrap align-items-center justify-content-between gap-3 mb-4">
          <div>
            <h1 className="h3 fw-bold mb-1" style={{ color: 'var(--text)' }}>
              <i className="fas fa-heart text-danger me-2"></i>My Favorites
            </h1>
            <p className="text-muted mb-0 small">
              {wishlist.length} saved {wishlist.length === 1 ? 'item' : 'items'}
            </p>
          </div>
          <Link href="/shop" className="btn btn-outline-primary btn-sm rounded-pill px-3">
            <i className="fas fa-store me-1"></i> Continue Shopping
          </Link>
        </div>

        {loading ? (
          <div className="text-center py-5">
            <div className="spinner-border text-primary" role="status" />
          </div>
        ) : products.length === 0 ? (
          <div
            className="text-center py-5 px-3 rounded-4 border"
            style={{ background: 'var(--card)', borderColor: 'var(--border)' }}
          >
            <i className="far fa-heart fa-3x text-muted mb-3"></i>
            <h2 className="h5 fw-bold mb-2">Your favorites list is empty</h2>
            <p className="text-muted mb-4">Tap the heart icon on any product to save it here for later.</p>
            <Link href="/shop" className="btn btn-primary rounded-pill px-4 fw-semibold">
              Explore Products
            </Link>
          </div>
        ) : (
          <div className="row g-3 g-md-4">
            {products.map(product => (
              <div key={product.id} className="col-6 col-md-4 col-lg-3">
                <ProductCard product={product} />
              </div>
            ))}
          </div>
        )}
      </main>
      <Footer />
    </div>
  );
}
