'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { useAuth } from '@/context/AuthContext';
import { AuthModal } from '@/components/auth/AuthModal';

export function Footer() {
  const pathname = usePathname();
  const { itemCount } = useCart();
  const { wishlistCount } = useWishlist();
  const { isAuthenticated } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  return (
    <>
      {/* FOOTER */}
      <footer className="footer d-none d-md-block">
        <div className="container">
          <div className="row g-4">
            <div className="col-lg-4">
              <div className="footer-brand">
                <img
                  src="/uploads/logo.png"
                  alt="Logo"
                  style={{ height: '40px', width: 'auto', objectFit: 'contain' }}
                />
              </div>
              <p className="footer-desc">
                Your premium destination for quality products. We curate the finest items from around the world, delivered to your door.
              </p>
              <div className="social-links mt-3">
                <a
                  href="https://www.instagram.com/zora_shop_rwanda?igsh=amphbDMwNW1vNmdw"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-btn instagram text-decoration-none"
                  aria-label="Instagram"
                >
                  <i className="fab fa-instagram"></i>
                </a>
                <a
                  href="https://www.tiktok.com/@zora_shoprwanda?_r=1&_t=ZS-96MWD6meeLV"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="social-btn tiktok text-decoration-none"
                  aria-label="TikTok"
                >
                  <i className="fab fa-tiktok"></i>
                </a>
              </div>
            </div>

            <div className="col-6 col-lg-2">
              <div className="footer-heading">Shop</div>
              <Link href="/shop" className="footer-link">
                All Products
              </Link>
              <Link href="/shop?sort=newest" className="footer-link">
                New Arrivals
              </Link>
            </div>

            <div className="col-6 col-lg-2">
              <div className="footer-heading">Support</div>
              <Link href="/how-to-order" className="footer-link">
                How to Order
              </Link>
              <Link href="/order-track" className="footer-link">
                Order Tracking
              </Link>
            </div>

            <div className="col-6 col-lg-2">
              <div className="footer-heading">Company</div>
              <Link href="/about" className="footer-link">
                About Us
              </Link>
              <Link href="/contact" className="footer-link">
                Contact Us
              </Link>
            </div>

            <div className="col-6 col-lg-2">
              <div className="footer-heading">Legal</div>
              <Link href="/returns" className="footer-link">
                Returns &amp; Refunds Policy
              </Link>
              <Link href="/privacy" className="footer-link">
                Privacy Policy
              </Link>
              <Link href="/terms" className="footer-link">
                Terms of Service
              </Link>
            </div>
          </div>

          <div className="footer-bottom">
            <span className="footer-copy">© 2026 Zora Online Shopping Rwanda. All rights reserved.</span>
          </div>
        </div>
      </footer>

      {/* ===== MOBILE BOTTOM NAV (PWA STYLE) ===== */}
      <nav className="mobile-bottom-nav">
        <Link href="/" className={`mobile-nav-item ${pathname === '/' ? 'active' : ''}`}>
          <i className="fas fa-home"></i>
          <span>Home</span>
        </Link>
        <Link href="/shop" className={`mobile-nav-item ${pathname.startsWith('/shop') ? 'active' : ''}`}>
          <i className="fas fa-search"></i>
          <span>Products</span>
        </Link>
        <Link href="/favorites" className={`mobile-nav-item ${pathname === '/favorites' ? 'active' : ''}`}>
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <i className="fas fa-heart"></i>
            <span className="cart-badge" style={{ top: '-6px', right: '-10px' }} id="mobileWishlistCount">
              {wishlistCount}
            </span>
          </div>
          <span>Favs</span>
        </Link>
        <Link href="/cart" className={`mobile-nav-item ${pathname === '/cart' ? 'active' : ''}`}>
          <div style={{ position: 'relative', display: 'inline-block' }}>
            <i className="fas fa-shopping-bag"></i>
            <span className="cart-badge" style={{ top: '-6px', right: '-10px' }} id="mobileCartCount">
              {itemCount}
            </span>
          </div>
          <span>Cart</span>
        </Link>
        {isAuthenticated ? (
          <Link href="/user" className={`mobile-nav-item ${pathname.startsWith('/user') ? 'active' : ''}`}>
            <i className="fas fa-user"></i>
            <span>Profile</span>
          </Link>
        ) : (
          <button
            type="button"
            onClick={() => setAuthModalOpen(true)}
            className="mobile-nav-item border-0 bg-transparent p-0"
            style={{ cursor: 'pointer' }}
          >
            <i className="fas fa-user"></i>
            <span>Login</span>
          </button>
        )}
      </nav>

      {/* Auth Modal for mobile login */}
      <AuthModal isOpen={authModalOpen} onClose={() => setAuthModalOpen(false)} />
    </>
  );
}
