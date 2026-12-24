'use client';

import React, { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ProductCard } from '@/components/product/ProductCard';
import { Product, ProductColor, ProductReview } from '@/types';
import { useCart } from '@/context/CartContext';
import { useWishlist } from '@/context/WishlistContext';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { useStoreSettings } from '@/hooks/useStoreSettings';
import Swal from 'sweetalert2';
import { decodeProductId } from '@/lib/productUrl';

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = React.use(params);
  const numericId = decodeProductId(id);
  const router = useRouter();
  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const settings = useStoreSettings();

  const [product, setProduct] = useState<Product | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [activeImage, setActiveImage] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'desc' | 'reviews'>('desc');
  const [loading, setLoading] = useState(true);
  const [addedToast, setAddedToast] = useState(false);
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  useEffect(() => {
    setLoading(true);
    if (!numericId) {
      setLoading(false);
      return;
    }
    fetch(`/api/products/${numericId}`)
      .then(res => res.json())
      .then(data => {
        if (data.status === 'success' && data.product) {
          const p: Product = data.product;
          setProduct(p);
          setActiveImage(p.image);
          const colors = (p.colors || []).filter(color =>
            !color.is_gallery && !['gallery', 'default', 'base'].includes(color.color_name.trim().toLowerCase())
          );
          const sizes = Array.from(new Set([
            ...(p.sizes || []),
            ...colors.flatMap(color => color.sizes || []),
          ].map(size => size.trim()).filter(Boolean)));
          const firstAvailableSize = sizes.find(size =>
            colors.some(color =>
              color.sizes?.some(option => option.toLowerCase() === size.toLowerCase()) &&
              (color.stock == null || Number(color.stock) > 0)
            )
          );

          // Fetch related
          if (p.category_id) {
            fetch(`/api/products?categoryId=${p.category_id}&limit=4&sort=id_asc&availableOnly=true`)
              .then(r => r.json())
              .then(relData => {
                if (relData.status === 'success') {
                  setRelatedProducts(relData.products.filter((item: Product) => item.id !== p.id));
                }
              })
              .catch(() => {});
          }
        }
      })
      .catch(() => {})
      .finally(() => setLoading(false));

    fetch(`/api/products/${numericId}/reviews`)
      .then(response => response.json())
      .then(data => {
        if (data.status === 'success' && Array.isArray(data.reviews)) setReviews(data.reviews);
      })
      .catch(() => {});
  }, [id, numericId]);

  const submitReview = async (event: React.FormEvent) => {
    event.preventDefault();
    setReviewError('');
    if (!user) {
      setReviewError('Please sign in to leave a review.');
      return;
    }
    setReviewSubmitting(true);
    try {
      const response = await fetch(`/api/products/${id}/reviews`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rating: reviewRating, comment: reviewComment }),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') throw new Error(data.message || 'Unable to submit your review.');
      setReviews(current => [data.review, ...current]);
      setProduct(current => current ? { ...current, rating: data.rating, review_count: (current.review_count || 0) + 1 } : current);
      setReviewComment('');
    } catch (error) {
      setReviewError(error instanceof Error ? error.message : 'Unable to submit your review.');
    } finally {
      setReviewSubmitting(false);
    }
  };

  if (loading) {
    return (
      <>
        <Header />
        <div className="container py-5 text-center">
          <div className="spinner-border text-primary" role="status">
            <span className="visually-hidden">Loading...</span>
          </div>
        </div>
        <Footer />
      </>
    );
  }

  if (!product) {
    return (
      <>
        <Header />
        <div className="container py-5 text-center">
          <i className="fas fa-box-open fa-3x text-muted mb-3"></i>
          <h2>{t('product_not_found')}</h2>
          <Link href="/shop" className="btn-hero btn-sm mt-3">
            {t('back_to_shop')}
          </Link>
        </div>
        <Footer />
      </>
    );
  }

  const validColors = (product.colors || []).filter(color =>
    !color.is_gallery && !['gallery', 'default', 'base'].includes(color.color_name.trim().toLowerCase())
  );
  const availableColors = validColors.filter(color => {
    const variants = validColors.filter(option => option.color_name.trim().toLowerCase() === color.color_name.trim().toLowerCase());
    return variants.some(option => option.stock == null || Number(option.stock) > 0);
  });
  const colorOptions = availableColors.filter((color, index, colors) =>
    colors.findIndex(option => option.color_name.trim().toLowerCase() === color.color_name.trim().toLowerCase()) === index
  );
  const allSizes = [
    ...(product.sizes || []),
    ...(product.colors || []).filter(color => !color.is_gallery).flatMap(color => color.sizes || []),
  ].map(size => size.trim()).filter(Boolean);
  const sizeOptions = allSizes.filter((size, index) =>
    (product.colors || []).some(color =>
      color.sizes?.some(option => option.toLowerCase() === size.toLowerCase()) &&
      (color.stock == null || Number(color.stock) > 0)
    ) &&
    allSizes.findIndex(option => option.toLowerCase() === size.toLowerCase()) === index
  );
  const colorVariations = (product.colors || []).filter(color =>
    selectedColor && color.color_name.trim().toLowerCase() === selectedColor.color_name.trim().toLowerCase()
  );
  const selectedVariation = colorVariations.find(color =>
    color.sizes?.some(size => size.toLowerCase() === selectedSize.toLowerCase())
  ) || colorVariations[0] || selectedColor;
  const discountExpiry = product.discount_expiry ? Date.parse(product.discount_expiry) : Number.NaN;
  const hasActiveDiscount = Boolean(
    product.discount_price &&
    product.discount_price > 0 &&
    (!product.discount_expiry || product.discount_expiry.startsWith('0000-00-00') || Number.isNaN(discountExpiry) || discountExpiry > Date.now())
  );
  const currentPrice = selectedVariation?.price ?? (hasActiveDiscount ? product.discount_price! : product.price);
  const showDiscountPrice = hasActiveDiscount && currentPrice < product.price;
  const selectedStock = selectedVariation?.stock ?? selectedColor?.stock ?? product.stock;
  // Keep variation products clickable so missing selections show the proper popup.
  // Only mark them out of stock after a variation has actually been selected.
  const hasRequiredVariation = colorOptions.length > 0 || sizeOptions.length > 0;
  const variationSelected = Boolean(selectedColor || selectedSize);
  const isOutOfStock = hasRequiredVariation && !variationSelected
    ? false
    : Number(selectedStock) <= 0;
  const isFav = isWishlisted(product.id);
  const rawCategory = (language === 'rw' ? product.cat_name_rw : product.cat_name_en) || product.cat_name || 'Category';
  const categoryName = ['ibindi', 'other'].includes(rawCategory.trim().toLowerCase()) ? t('other') : rawCategory;
  const trustBadges = [
    {
      id: 1,
      icon: settings.trust_badge_1_icon || 'fas fa-truck',
      title: language === 'rw'
        ? settings.trust_badge_1_title_rw || 'Kugezwaho Vuba'
        : settings.trust_badge_1_title || 'Fast Delivery',
      subtitle: language === 'rw'
        ? settings.trust_badge_1_subtitle_rw || 'Iminota 40 – 1h (Kigali)'
        : settings.trust_badge_1_subtitle || '40min – 1h (Kigali)',
    },
    {
      id: 2,
      icon: settings.trust_badge_2_icon || 'fas fa-shield-alt',
      title: language === 'rw'
        ? settings.trust_badge_2_title_rw || 'Ibicuruzwa Byizewe'
        : settings.trust_badge_2_title || 'Quality Guaranteed',
      subtitle: language === 'rw'
        ? settings.trust_badge_2_subtitle_rw || '100% Umwimerere'
        : settings.trust_badge_2_subtitle || '100% authentic',
    },
    {
      id: 3,
      icon: settings.trust_badge_3_icon || 'fas fa-undo',
      title: language === 'rw'
        ? settings.trust_badge_3_title_rw || 'Guhindura mu Minsi 7'
        : settings.trust_badge_3_title || '7-Day Return',
      subtitle: language === 'rw'
        ? settings.trust_badge_3_subtitle_rw || 'Bikorewe ku buntu'
        : settings.trust_badge_3_subtitle || 'Hassle free policy',
    },
    {
      id: 4,
      icon: settings.trust_badge_4_icon || 'fas fa-credit-card',
      title: language === 'rw'
        ? settings.trust_badge_4_title_rw || 'Kwishyura kuri MoMo & Cash'
        : settings.trust_badge_4_title || 'MoMo & Cash',
      subtitle: language === 'rw'
        ? settings.trust_badge_4_subtitle_rw || 'Wishyura ubonye ibyo watumije'
        : settings.trust_badge_4_subtitle || 'Pay on delivery',
    },
  ];

  const allImages = Array.from(new Set([
    product.image,
    ...(product.gallery_images || []),
    ...(availableColors.map(c => c.image_path) || [])
  ].filter(Boolean) as string[]));

  const currentImgIdx = allImages.indexOf(activeImage);

  const handlePrevImage = () => {
    if (allImages.length <= 1) return;
    const newIdx = (currentImgIdx - 1 + allImages.length) % allImages.length;
    setActiveImage(allImages[newIdx]);
  };

  const handleNextImage = () => {
    if (allImages.length <= 1) return;
    const newIdx = (currentImgIdx + 1) % allImages.length;
    setActiveImage(allImages[newIdx]);
  };

  const handleColorChange = (color: ProductColor) => {
    if (selectedColor?.color_name.trim().toLowerCase() === color.color_name.trim().toLowerCase()) {
      setSelectedColor(null);
      setSelectedSize('');
      setActiveImage(product.image);
      return;
    }
    setSelectedColor(color);
    const matching = (product.colors || []).filter(option =>
      option.color_name.trim().toLowerCase() === color.color_name.trim().toLowerCase()
    );
    const availableSizes = matching.flatMap(option =>
      option.stock == null || Number(option.stock) > 0 ? option.sizes || [] : []
    );
    const nextSize = availableSizes.find(size => size.toLowerCase() === selectedSize.toLowerCase()) || availableSizes[0];
    setSelectedSize('');
    const variation = matching.find(option => option.sizes?.some(size => size.toLowerCase() === (nextSize || selectedSize).toLowerCase())) || matching[0];
    if (variation?.image_path) setActiveImage(variation.image_path);
  };

  const handleSizeChange = (size: string) => {
    if (selectedSize.toLowerCase() === size.toLowerCase()) {
      setSelectedSize('');
      setActiveImage(selectedColor?.image_path || product.image);
      return;
    }
    setSelectedSize(size);
    const variations = colorVariations.length > 0 ? colorVariations : product.colors || [];
    const variation = variations.find(option => option.sizes?.some(value => value.toLowerCase() === size.toLowerCase()));
    if (variation?.image_path) setActiveImage(variation.image_path);
  };

  const handleAddToCart = () => {
    if (colorOptions.length > 0 && !selectedColor) {
      void Swal.fire({ icon: 'warning', title: 'Choose a color', text: 'Please select a color before adding this product to your cart.', confirmButtonText: 'Choose color' });
      return;
    }
    if (sizeOptions.length > 0 && !selectedSize) {
      void Swal.fire({ icon: 'warning', title: 'Choose a size', text: 'Please select a size before adding this product to your cart.', confirmButtonText: 'Choose size' });
      return;
    }
    if (isOutOfStock) {
      void Swal.fire({ icon: 'warning', title: 'Out of stock', text: 'This selected variation is currently unavailable.', confirmButtonText: 'Okay' });
      return;
    }
    addToCart(
      product,
      quantity,
      selectedColor?.color_name,
      selectedSize,
      currentPrice,
      activeImage,
      selectedColor?.variant_name || undefined
    );
    router.push('/cart');
  };

  const handleBuyNow = () => {
    if (colorOptions.length > 0 && !selectedColor) {
      void Swal.fire({ icon: 'warning', title: 'Choose a color', text: 'Please select a color before continuing.', confirmButtonText: 'Choose color' });
      return;
    }
    if (sizeOptions.length > 0 && !selectedSize) {
      void Swal.fire({ icon: 'warning', title: 'Choose a size', text: 'Please select a size before continuing.', confirmButtonText: 'Choose size' });
      return;
    }
    if (isOutOfStock) {
      void Swal.fire({ icon: 'warning', title: 'Out of stock', text: 'This selected variation is currently unavailable.', confirmButtonText: 'Okay' });
      return;
    }
    addToCart(
      product,
      quantity,
      selectedColor?.color_name,
      selectedSize,
      currentPrice,
      activeImage,
      selectedColor?.variant_name || undefined
    );
    router.push('/checkout');
  };

  const whatsappDetails = [
    selectedColor?.color_name ? `Color: ${selectedColor.color_name}` : '',
    selectedSize ? `Size: ${selectedSize}` : '',
  ].filter(Boolean);
  const whatsappMessage = encodeURIComponent(
    `Hello, I am interested in buying ${product.name} (ID: ${product.id}${whatsappDetails.length ? `, ${whatsappDetails.join(', ')}` : ''}, Price: ${currentPrice.toLocaleString()} RWF)`
  );

  return (
    <>
      <Header />

      {/* Floating Toast Notification */}
      {addedToast && (
        <div
          className="position-fixed top-0 start-50 translate-middle-x mt-4 p-3 rounded-pill shadow-lg d-flex align-items-center gap-2"
          style={{
            zIndex: 9999,
            background: 'var(--primary)',
            color: '#fff',
            border: '2px solid var(--accent)',
            animation: 'fadeInDown 0.3s ease'
          }}
        >
          <i className="fas fa-check-circle text-success fs-5"></i>
          <span className="fw-bold small">Product added to your cart!</span>
          <Link href="/cart" className="btn btn-sm btn-light rounded-pill ms-2 px-3 fw-bold" style={{ color: 'var(--primary)' }}>
            View Cart
          </Link>
        </div>
      )}

      <div className="container py-5">
        {/* Breadcrumb Bar (1:1 Live Site Match) */}
        <nav style={{ fontSize: '0.82rem', color: 'var(--text3)', marginBottom: '1.5rem' }}>
          <Link href="/" style={{ color: 'var(--text3)', textDecoration: 'none' }}>Home</Link>
          <span className="mx-2">/</span>
          <Link href="/shop" style={{ color: 'var(--text3)', textDecoration: 'none' }}>Products</Link>
          <span className="mx-2">/</span>
          <span className="gold notranslate" style={{ color: 'var(--accent)', fontWeight: 600 }}>{product.name}</span>
        </nav>

        {/* Product Detail Main Content */}
        <div className="row g-4 product-detail-layout">
          {/* Left Column: Image Carousel and Thumbnails */}
          <div className="col-md-6 product-detail-gallery-column">
            <div className="product-detail-img">
              {allImages.length > 1 && (
                <div className="slide-badge-counter" aria-live="polite">
                  <i className="fas fa-images me-1 opacity-75" aria-hidden="true"></i>
                  {Math.max(currentImgIdx + 1, 1)} / {allImages.length}
                </div>
              )}
              <img
                id="mainProductImg"
                src={`/uploads/${activeImage || product.image}`}
                alt={product.name}
                style={{
                  width: '100%',
                  height: '100%',
                  aspectRatio: '1 / 1',
                  objectFit: 'contain',
                  display: 'block'
                }}
                onError={e => {
                  (e.currentTarget as HTMLImageElement).src = '/uploads/default_product.jpg';
                }}
              />

              {allImages.length > 1 && (
                <>
                  <button
                    id="prevImageBtn"
                    type="button"
                    className="img-nav-btn"
                    style={{ left: '10px' }}
                    onClick={handlePrevImage}
                    aria-label="Previous Image"
                  >
                    <i className="fas fa-chevron-left"></i>
                  </button>
                  <button
                    id="nextImageBtn"
                    type="button"
                    className="img-nav-btn"
                    style={{ right: '10px' }}
                    onClick={handleNextImage}
                    aria-label="Next Image"
                  >
                    <i className="fas fa-chevron-right"></i>
                  </button>
                </>
              )}
            </div>

            {/* Thumbnails strip */}
            {allImages.length > 1 && (
              <div
                id="productThumbnails"
                style={{
                  display: 'flex',
                  gap: '8px',
                  overflowX: 'auto',
                  padding: '12px 0 4px',
                  maxWidth: '440px',
                  margin: '0 auto'
                }}
              >
                {allImages.map((img, i) => (
                  <img
                    key={i}
                    src={`/uploads/${img}`}
                    alt=""
                    onClick={() => setActiveImage(img)}
                    style={{
                      width: '70px',
                      height: '70px',
                      objectFit: 'contain',
                      borderRadius: '8px',
                      border: activeImage === img ? '2px solid #3b82f6' : '1px solid #e2e8f0',
                      background: '#ffffff',
                      cursor: 'pointer',
                      flexShrink: 0,
                      padding: '2px'
                    }}
                  />
                ))}
              </div>
            )}
          </div>

          {/* Right Column: Details, Selectors, Actions, Perks */}
          <div className="col-md-6 product-detail-info-column">
            <div className="product-detail-info notranslate">
            <div
              className=""
              style={{
                color: '#3b82f6',
                fontWeight: 700,
                fontSize: '0.85rem',
                textTransform: 'uppercase',
                letterSpacing: '1px',
                marginBottom: '0.4rem'
              }}
            >
              {categoryName}
            </div>

            <h1
              className="notranslate"
              style={{
                fontSize: '1.85rem',
                fontWeight: 800,
                color: 'var(--text)',
                lineHeight: 1.25,
                marginBottom: '0.8rem'
              }}
            >
              {product.name}
            </h1>

            {/* Rating Stars & Wishlist button */}
            <div className="d-flex align-items-center justify-content-between mb-3 product-rating-row">
              <div className="d-flex align-items-center gap-1">
                {[1, 2, 3, 4, 5].map(star => (
                  <i
                    key={star}
                    className={`${star <= Math.round(product.review_count ? product.rating : 0) ? 'fas text-warning' : 'far text-warning'} fa-star`}
                    style={{ fontSize: '0.85rem' }}
                  ></i>
                ))}
                <span className="ms-2 small fw-bold" style={{ color: 'var(--text)' }}>
                {(product.review_count ? product.rating : 0).toFixed(1)} ({product.review_count || 0} {t('reviews')})
                </span>
              </div>
            </div>

            {/* Price section */}
            <div style={{ fontSize: '1.65rem', fontWeight: 900, color: '#3b82f6', marginBottom: '1rem' }}>
              {currentPrice.toLocaleString()} RWF
              {showDiscountPrice && (
                <span style={{ fontSize: '1.05rem', color: 'var(--text3)', textDecoration: 'line-through', marginLeft: '0.75rem', fontWeight: 500 }}>
                  {product.price.toLocaleString()} RWF
                </span>
              )}
            </div>

            {/* Color Selector */}
            {colorOptions.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ fontWeight: 700, fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text2)', marginBottom: '0.6rem' }}>
                  Color: <span style={{ color: '#3b82f6' }}>{selectedColor?.color_name}</span>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {colorOptions.map(col => (
                    (() => {
                      const colorUnavailable = (product.colors || [])
                        .filter(option => option.color_name.trim().toLowerCase() === col.color_name.trim().toLowerCase())
                        .every(option => option.stock != null && Number(option.stock) <= 0);
                      return (
                    <button
                      key={col.color_name.toLowerCase()}
                      type="button"
                      onClick={() => handleColorChange(col)}
                      disabled={colorUnavailable}
                      className={`color-btn ${selectedColor?.color_name.toLowerCase() === col.color_name.toLowerCase() ? 'active' : ''}`}
                    >
                      {col.color_hex && (
                        <span
                          style={{
                            width: '14px',
                            height: '14px',
                            borderRadius: '50%',
                            background: col.color_hex,
                            marginRight: '8px',
                            border: '1px solid rgba(0,0,0,0.1)'
                          }}
                        ></span>
                      )}
                      {col.color_name}
                    </button>
                      );
                    })()
                  ))}
                </div>
              </div>
            )}

            {/* Size Selector */}
            {sizeOptions.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ fontWeight: 700, fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text2)', marginBottom: '0.6rem' }}>
                  Size: <span style={{ color: '#3b82f6' }}>{selectedSize}</span>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {sizeOptions.map(s => {
                    const variants = (product.colors || []).filter(color =>
                      color.sizes?.some(size => size.toLowerCase() === s.toLowerCase())
                    );
                    const unavailable = variants.length > 0 && variants.every(color => color.stock != null && Number(color.stock) <= 0);
                    return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => handleSizeChange(s)}
                      disabled={unavailable}
                      className={`size-btn ${selectedSize === s ? 'active' : ''}`}
                    >
                      {s}
                    </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Action Buttons Grid (Quantity Stepper, Add to Cart, Buy Now, WhatsApp) */}
            <div className="product-actions-grid">
              <div className="product-actions-top-row">
                <div className="qty-input-group">
                  <button type="button" className="qty-btn" onClick={() => setQuantity(Math.max(1, quantity - 1))}>
                    -
                  </button>
                  <div className="qty-display">{quantity}</div>
                  <button type="button" className="qty-btn" onClick={() => setQuantity(quantity + 1)}>
                    +
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={Boolean(selectedColor || selectedSize) && isOutOfStock}
                  className="btn-product-action btn-cart"
                >
                  <i className="fas fa-shopping-cart me-2"></i> Add to Cart
                </button>

                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={Boolean(selectedColor || selectedSize) && isOutOfStock}
                  className="btn-product-action btn-buy"
                >
                  <i className="fas fa-bolt me-2"></i> Buy Now
                </button>
              </div>

              <a
                href={`https://wa.me/250785242513?text=${whatsappMessage}`}
                target="_blank"
                rel="noopener noreferrer"
                className="btn-product-action btn-whatsapp"
              >
                <i className="fab fa-whatsapp me-2 fs-5"></i> {t('ask_whatsapp')}
              </a>
            </div>

            {/* Perks Box (2x2 Grid) */}
            <div className="product-perks-box">
              <div className="row g-3">
                {trustBadges.map(badge => (
                  <div className="col-6" key={badge.id}>
                    <div className="perk-item">
                      <div className="perk-icon-wrap">
                        <i className={badge.icon} aria-hidden="true"></i>
                      </div>
                      <div>
                        <div className="perk-text-title">{badge.title}</div>
                        <div className="perk-text-sub">{badge.subtitle}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            </div>
          </div>
        </div>

        {/* Tabs: Description & Reviews */}
        <div className="mt-5 pt-4 border-top">
          <div className="nav-tabs-clean">
            <button
              type="button"
              className={`nav-tab-clean-btn ${activeTab === 'desc' ? 'active' : ''}`}
              onClick={() => setActiveTab('desc')}
            >
              Description
            </button>
            <button
              type="button"
              className={`nav-tab-clean-btn ${activeTab === 'reviews' ? 'active' : ''}`}
              onClick={() => setActiveTab('reviews')}
            >
              Reviews ({product.review_count || 0})
            </button>
          </div>

          <div className="tab-content">
            {activeTab === 'desc' && (
              <div
                className="p-4 rounded-3"
                style={{
                  background: 'var(--card)',
                  border: '1px solid var(--border)',
                  lineHeight: 1.8,
                  fontSize: '0.95rem',
                  color: 'var(--text)'
                }}
              >
                <div
                  className="product-description-content"
                  dangerouslySetInnerHTML={{ __html: product.description || '<p>No description available.</p>' }}
                />
              </div>
            )}

            {activeTab === 'reviews' && (
              <div className="p-4 rounded-3" style={{ background: 'var(--card)', border: '1px solid var(--border)', lineHeight: 1.8, fontSize: '0.95rem', color: 'var(--text)' }}>
                <form onSubmit={submitReview} className="mb-4 pb-4 border-bottom">
                  <h6 className="fw-bold">Leave a review</h6>
                  <div className="mb-2" aria-label="Your rating">
                    {[1, 2, 3, 4, 5].map(star => (
                      <button key={star} type="button" onClick={() => setReviewRating(star)} className="btn btn-sm p-1 border-0 bg-transparent" aria-label={`${star} star${star === 1 ? '' : 's'}`}>
                        <i className={`fas fa-star ${star <= reviewRating ? 'text-warning' : 'text-muted'}`}></i>
                      </button>
                    ))}
                  </div>
                  <textarea className="form-control mb-2" rows={3} maxLength={2000} value={reviewComment} onChange={event => setReviewComment(event.target.value)} placeholder={user ? 'Share your experience (optional)' : 'Sign in to leave a review'} disabled={!user || reviewSubmitting} />
                  {reviewError && <p className="small text-danger mb-2" role="alert">{reviewError}</p>}
                  <button type="submit" className="btn btn-primary btn-sm" disabled={!user || reviewSubmitting}>{reviewSubmitting ? 'Submitting...' : 'Submit review'}</button>
                </form>
                {reviews.length === 0 ? <p className="text-muted mb-0">No reviews yet for this product.</p> : (
                  <div className="d-grid gap-3">
                    {reviews.map(review => <article key={review.id}>
                      <div className="d-flex justify-content-between gap-3"><strong>{review.user_name}</strong><small className="text-muted">{new Date(review.created_at).toLocaleDateString()}</small></div>
                      <div>{[1, 2, 3, 4, 5].map(star => <i key={star} className={`fas fa-star small ${star <= review.rating ? 'text-warning' : 'text-muted'}`}></i>)}</div>
                      {review.comment && <p className="mb-0">{review.comment}</p>}
                    </article>)}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* Related Products */}
        {relatedProducts.length > 0 && (
          <div className="mt-5 pt-4 border-top">
            <h3 className="section-title mb-4" style={{ fontSize: '1.4rem' }}>
              Related Products
            </h3>
            <div className="row g-3 related-products-grid">
              {relatedProducts.map(rp => (
                <div key={rp.id} className="col-6 col-sm-4 col-md-3 related-product-item">
                  <ProductCard product={rp} />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      <Footer />
    </>
  );
}
