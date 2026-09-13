'use client';

import React from 'react';
import Link from 'next/link';
import { Product } from '@/types';
import { useWishlist } from '@/context/WishlistContext';
import { useCart } from '@/context/CartContext';
import { useLanguage } from '@/context/LanguageContext';

interface ProductCardProps {
  product: Product;
  storeOrderStatus?: 'enable' | 'disable';
  storeOrderMessage?: string;
}

export function ProductCard({
  product,
  storeOrderStatus = 'enable',
  storeOrderMessage = 'Orders Disabled'
}: ProductCardProps) {
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { addToCart } = useCart();
  const { t } = useLanguage();

  const isFav = isWishlisted(product.id);
  const isOutOfStock = product.stock <= 0;
  const isOrderingDisabled = storeOrderStatus === 'disable';
  const isBtnDisabled = isOutOfStock || isOrderingDisabled;

  const btnText = isOrderingDisabled
    ? storeOrderMessage
    : isOutOfStock
    ? t('out_of_stock')
    : t('add_to_cart');

  const handleQuickAdd = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    if (isBtnDisabled) return;
    addToCart(product, 1);
  };

  const handleWishlistClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    toggleWishlist(product.id);
  };

  const imageSrc = product.image ? `/uploads/${product.image}` : '/uploads/default_product.jpg';

  return (
    <div className="product-card h-100 shadow-sm d-flex flex-column" style={{ borderRadius: '14px', overflow: 'hidden', background: 'var(--card)', border: '1px solid var(--border)' }}>
      {/* Product Image Area */}
      <Link href={`/product/${product.id}`} className="text-decoration-none">
        <div
          className="product-image position-relative"
          style={{
            aspectRatio: '1 / 1',
            width: '100%',
            height: 'auto',
            overflow: 'hidden',
            background: 'var(--bg3)'
          }}
        >
          <img
            src={imageSrc}
            alt={product.name}
            loading="lazy"
            style={{ width: '100%', height: '100%', objectFit: 'cover' }}
            onError={e => {
              (e.currentTarget as HTMLImageElement).src = '/uploads/default_product.jpg';
            }}
          />

          {/* Badges */}
          {isOutOfStock && (
            <div className="product-badge sale bg-danger text-white position-absolute" style={{ top: '10px', left: '10px', zIndex: 2 }}>
              {t('out_of_stock')}
            </div>
          )}
          {!isOutOfStock && product.is_new && (
            <div className="product-badge bg-success text-white position-absolute" style={{ top: '10px', left: '10px', zIndex: 2 }}>
              NEW
            </div>
          )}

          {/* Wishlist Heart */}
          <button
            type="button"
            className={`product-wishlist ${isFav ? 'active' : ''}`}
            onClick={handleWishlistClick}
            aria-label="Add to Wishlist"
            style={{ zIndex: 3 }}
          >
            <i className="fas fa-heart"></i>
          </button>
        </div>
      </Link>

      {/* Product Body Area */}
      <div className="product-body d-flex flex-column justify-content-between flex-grow-1" style={{ padding: '0.75rem 0.85rem' }}>
        <div>
          <div
            className="product-category"
            style={{
              fontSize: '0.68rem',
              color: 'var(--accent)',
              fontWeight: 700,
              textTransform: 'uppercase',
              lineHeight: 1.1,
              marginBottom: '2px'
            }}
          >
            {product.cat_name || 'Uncategorized'}
          </div>

          <Link href={`/product/${product.id}`} className="text-decoration-none">
            <div
              className="product-name notranslate text-truncate"
              style={{
                fontSize: '0.88rem',
                fontWeight: 700,
                color: 'var(--text)',
                marginBottom: '4px'
              }}
              title={product.name}
            >
              {product.name}
            </div>
          </Link>
        </div>

        <div className="mt-auto pt-1">
          {/* Pricing */}
          <div className="mb-2">
            {product.discount_price && product.discount_price > 0 ? (
              <div className="product-price" style={{ lineHeight: 1.1 }}>
                <span className="text-danger fw-bold" style={{ fontSize: '0.92rem' }}>
                  {product.discount_price.toLocaleString()} RFW
                </span>
                <del className="text-muted ms-1" style={{ fontSize: '0.7rem' }}>
                  {product.price.toLocaleString()} RFW
                </del>
              </div>
            ) : (
              <div className="product-price" style={{ fontSize: '0.92rem', fontWeight: 800, color: '#3b82f6' }}>
                {product.price.toLocaleString()} RFW
              </div>
            )}
          </div>

          {/* Action Button */}
          {isBtnDisabled ? (
            <button
              className="btn-add-cart w-100 d-flex align-items-center justify-content-center gap-1"
              style={{
                background: '#cbd5e1',
                border: 'none',
                borderRadius: '8px',
                color: 'white',
                fontWeight: 700,
                fontSize: '0.78rem',
                padding: '8px 10px',
                textTransform: 'uppercase'
              }}
              disabled
            >
              <i className="fas fa-shopping-cart"></i> {btnText}
            </button>
          ) : (
            <button
              type="button"
              onClick={handleQuickAdd}
              className="btn-add-cart w-100 text-decoration-none text-center d-flex align-items-center justify-content-center gap-2 border-0"
              style={{
                background: '#3b82f6',
                borderRadius: '8px',
                color: 'white',
                fontWeight: 700,
                fontSize: '0.78rem',
                padding: '8px 10px',
                textTransform: 'uppercase',
                transition: 'all 0.2s ease',
                boxShadow: '0 3px 10px rgba(59,130,246,0.25)',
                cursor: 'pointer'
              }}
            >
              <i className="fas fa-shopping-cart" style={{ fontSize: '0.75rem' }}></i> {btnText}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
