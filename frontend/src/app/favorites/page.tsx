'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ProductCard } from '@/components/product/ProductCard';
import { AuthModal } from '@/components/auth/AuthModal';
import { useWishlist } from '@/context/WishlistContext';
import { useAuth } from '@/context/AuthContext';
import type { Product } from '@/types';

export default function FavoritesPage() {
  const { wishlist } = useWishlist();
  const { user, loading: authLoading } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (authLoading || !user) return;
    if (wishlist.length === 0) {
      setProducts([]);
      setLoading(false);
      return;
    }

    const controller = new AbortController();
    setLoading(true);
    setError('');
    fetch('/api/products?availableOnly=true', { signal: controller.signal })
      .then(async response => {
        const data = await response.json();
        if (!response.ok || data.status !== 'success' || !Array.isArray(data.products)) {
          throw new Error(data.message || 'Unable to load your favorites.');
        }
        if (!controller.signal.aborted) {
          const productsById = new Map<number, Product>(
            data.products.map((product: Product) => [product.id, product])
          );
          setProducts(wishlist.flatMap(productId => {
            const product = productsById.get(productId);
            return product ? [product] : [];
          }));
        }
      })
      .catch(requestError => {
        if (controller.signal.aborted) return;
        setError(requestError instanceof Error ? requestError.message : 'Unable to load your favorites.');
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });

    return () => controller.abort();
  }, [authLoading, user?.id, wishlist]);

  return (
    <div className="d-flex flex-column min-vh-100" style={{ background: 'var(--bg)' }}>
      <Header />
      <main className="container py-5 flex-grow-1">
        {!authLoading && !user ? (
          <section className="text-center py-5">
            <i className="fas fa-heart text-muted mb-3" style={{ fontSize: '4rem' }} aria-hidden="true"></i>
            <h1 className="h3 fw-bold">Please Log In</h1>
            <p className="text-muted mb-4">You need to be logged in to view your favorite products.</p>
            <button type="button" onClick={() => setAuthModalOpen(true)} className="btn-hero text-decoration-none border-0">
              Log In Now
            </button>
          </section>
        ) : authLoading ? (
          <div className="text-center py-5" role="status">
            <span className="spinner-border text-primary" aria-hidden="true"></span>
          </div>
        ) : (
          <>
            <div className="d-flex flex-wrap align-items-end justify-content-between gap-3 mb-4">
              <div>
                <div className="section-eyebrow">Your Wishlist</div>
                <h1 className="section-title mb-0">My Favorites</h1>
              </div>
              <Link href="/shop" className="btn-hero-outline text-decoration-none">Continue Shopping</Link>
            </div>

            {error ? (
              <div className="alert alert-danger" role="alert">{error}</div>
            ) : loading ? (
              <div className="text-center py-5" role="status">
                <span className="spinner-border text-primary" aria-hidden="true"></span>
              </div>
            ) : products.length ? (
              <div className="row g-3 g-md-4">
                {products.map(product => (
                  <div key={product.id} className="col-6 col-sm-6 col-md-4 col-lg-3">
                    <ProductCard product={product} showDiscount={false} />
                  </div>
                ))}
              </div>
            ) : (
              <section className="text-center py-5">
                <i className="fas fa-heart text-muted mb-3" style={{ fontSize: '4rem', opacity: 0.3 }} aria-hidden="true"></i>
                <h2 className="h4 fw-bold">Your wishlist is empty</h2>
                <p className="text-muted mb-4">You haven’t favorited any products yet. Go find something you like!</p>
                <Link href="/shop" className="btn-hero text-decoration-none">Explore Products</Link>
              </section>
            )}
          </>
        )}
      </main>
      <Footer />
      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </div>
  );
}
