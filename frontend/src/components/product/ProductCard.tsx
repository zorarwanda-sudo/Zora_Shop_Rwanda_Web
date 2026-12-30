'use client';

import React from 'react';
import Link from 'next/link';
import { Product } from '@/types';
import { useWishlist } from '@/context/WishlistContext';
import { useLanguage } from '@/context/LanguageContext';
import { productUrl } from '@/lib/productUrl';

interface ProductCardProps {
  product: Product;
  storeOrderStatus?: 'enable' | 'disable';
  storeOrderMessage?: string;
  showDiscount?: boolean;
}

function uploadUrl(image?: string | null) {
  if (!image) return '/uploads/default_product.jpg';
  const value = image.trim();
  if (!value) return '/uploads/default_product.jpg';
  if (/^(https?:)?\/\//i.test(value)) return value;
  return `/uploads/${value.replace(/^\/?uploads\//i, '').replace(/^\/+/, '')}`;
}

export function ProductCard({
  product,
  storeOrderStatus = 'enable',
  storeOrderMessage = 'Orders Disabled',
  showDiscount = true
}: ProductCardProps) {
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { t } = useLanguage();
  const [imageLoaded, setImageLoaded] = React.useState(false);
  const [nowMs, setNowMs] = React.useState(() => Date.now());

  const isFav = isWishlisted(product.id);
  const isOutOfStock = product.stock <= 0;
  const isOrderingDisabled = storeOrderStatus === 'disable';
  const isBtnDisabled = isOutOfStock || isOrderingDisabled;
  const discountExpiry = product.discount_expiry ? Date.parse(product.discount_expiry) : Number.NaN;
  const isDiscountActive = Boolean(
    product.discount_price
    && product.discount_price > 0
    && (!product.discount_expiry || product.discount_expiry.startsWith('0000-00-00') || Number.isNaN(discountExpiry) || discountExpiry > nowMs)
  );

  React.useEffect(() => {
    if (!product.discount_expiry || product.discount_expiry.startsWith('0000-00-00') || Number.isNaN(discountExpiry)) return;
    const remaining = discountExpiry - Date.now();
    if (remaining <= 0) return;
    const timer = window.setTimeout(() => setNowMs(Date.now()), Math.min(remaining + 250, 2147483000));
    return () => window.clearTimeout(timer);
  }, [product.discount_expiry, discountExpiry]);

  const btnText = isOrderingDisabled
    ? storeOrderMessage
    : isOutOfStock
    ? t('out_of_stock')
    : t('add_to_cart');

  const handleWishlistClick = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    void toggleWishlist(product.id);
  };

  const imageSrc = uploadUrl(product.image);

  return (
    <article className="product-card h-100 shadow-sm">
      {/* Product Image Area */}
      <Link href={productUrl(product.id)} className="product-card-image-link text-decoration-none">
        <div className="product-image position-relative">
          <img
            src={imageSrc}
            alt={product.name}
            loading="lazy"
            className={imageLoaded ? 'product-image-loaded' : 'product-image-loading'}
            onLoad={() => setImageLoaded(true)}
            onError={e => {
              setImageLoaded(true);
              if (e.currentTarget.src.endsWith('/uploads/default_product.jpg')) return;
              e.currentTarget.src = '/uploads/default_product.jpg';
            }}
          />
          {!imageLoaded && (
            <div className="product-image-loader" aria-label="Loading product image">
              <span className="product-image-spinner"></span>
            </div>
          )}

          {/* Out of Stock Badge */}
          {isOutOfStock && (
            <div className="product-badge sale bg-danger text-white position-absolute" style={{ top: '10px', left: '10px', zIndex: 2 }}>
              {t('out_of_stock')}
            </div>
          )}

          {/* Wishlist Heart */}
          <button
            type="button"
            className={`product-wishlist ${isFav ? 'active' : ''}`}
            onClick={handleWishlistClick}
            aria-label={isFav ? `Remove ${product.name} from wishlist` : `Add ${product.name} to wishlist`}
            aria-pressed={isFav}
            style={{ zIndex: 3 }}
          >
            <i className="fas fa-heart"></i>
          </button>
        </div>
      </Link>

      {/* Product Body Area */}
      <div className="product-body">
        <div className="product-card-info">
          <Link href={productUrl(product.id)} className="text-decoration-none">
            <div className="product-name notranslate" title={product.name}>
              {product.name}
            </div>
          </Link>
        </div>

        <div className="product-card-purchase">
          {/* Pricing */}
          <div className="product-card-price">
            {showDiscount && isDiscountActive ? (
              <div className="product-price product-card-discount">
                <span className="text-danger fw-bold" style={{ fontSize: '0.92rem' }}>
                  {product.discount_price!.toLocaleString()} RFW
                </span>
                <del className="product-price-old">
                  {product.price.toLocaleString()} RFW
                </del>
              </div>
            ) : (
              <div className="product-price">
                {product.price.toLocaleString()} RFW
              </div>
            )}
          </div>

          {/* Action Button */}
          {isBtnDisabled ? (
            <button
              type="button"
              className="btn-add-cart product-card-action"
              disabled
            >
              <i className="fas fa-shopping-cart"></i> {btnText}
            </button>
          ) : (
            <Link href={productUrl(product.id)} className="btn-add-cart product-card-action text-decoration-none">
              <i className="fas fa-shopping-cart" aria-hidden="true"></i> {btnText}
            </Link>
          )}
        </div>
      </div>
    </article>
  );
}
