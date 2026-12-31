'use client';

import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { ProductCard } from '@/components/product/ProductCard';
import { Product, ProductColor, ProductReview } from '@/types';
import { useCart } from '@/context/CartContext';
import { useLanguage } from '@/context/LanguageContext';
import { useAuth } from '@/context/AuthContext';
import { useStoreSettings, getWhatsappUrl } from '@/hooks/useStoreSettings';
import Swal from 'sweetalert2';
import { decodeProductId } from '@/lib/productUrl';

function uploadUrl(image?: string | null) {
  if (!image) return '/uploads/default_product.jpg';
  const value = image.trim();
  if (!value) return '/uploads/default_product.jpg';
  if (/^(https?:)?\/\//i.test(value)) return value;
  return `/uploads/${value.replace(/^\/?uploads\//i, '').replace(/^\/+/, '')}`;
}

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = React.use(params);
  const numericId = decodeProductId(id);
  const router = useRouter();
  const { addToCart } = useCart();
  const { t, language } = useLanguage();
  const { user } = useAuth();
  const settings = useStoreSettings();

  const [product, setProduct] = useState<(Product & { short_description?: string }) | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<Product[]>([]);
  const [activeImage, setActiveImage] = useState<string>('');
  const [selectedColor, setSelectedColor] = useState<ProductColor | null>(null);
  const [selectedSize, setSelectedSize] = useState<string>('');
  const [quantity, setQuantity] = useState<number>(1);
  const [activeTab, setActiveTab] = useState<'description' | 'reviews'>('description');
  const [loading, setLoading] = useState(true);
  const [viewerOpen, setViewerOpen] = useState(false);
  const [highlightSection, setHighlightSection] = useState<'color' | 'size' | null>(null);
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [reviews, setReviews] = useState<ProductReview[]>([]);
  const [reviewRating, setReviewRating] = useState(5);
  const [hoverRating, setHoverRating] = useState(0);
  const [reviewComment, setReviewComment] = useState('');
  const [reviewError, setReviewError] = useState('');
  const [reviewSubmitting, setReviewSubmitting] = useState(false);

  const colorSectionRef = useRef<HTMLDivElement>(null);
  const sizeSectionRef = useRef<HTMLDivElement>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);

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
          const p = data.product as Product & { short_description?: string };
          setProduct(p);
          setActiveImage(p.image);

          if (p.category_id) {
            fetch(`/api/products?categoryId=${p.category_id}&limit=6&sort=id_asc&availableOnly=true`)
              .then(r => r.json())
              .then(async relData => {
                const sameCat: Product[] = relData.status === 'success' && Array.isArray(relData.products)
                  ? relData.products.filter((item: Product) => item.id !== p.id)
                  : [];
                if (sameCat.length >= 5) {
                  setRelatedProducts(sameCat.slice(0, 5));
                  return;
                }
                const fallbackRes = await fetch('/api/products?limit=10&availableOnly=true').then(r => r.json()).catch(() => null);
                const extras: Product[] = fallbackRes?.status === 'success' && Array.isArray(fallbackRes.products)
                  ? fallbackRes.products.filter((item: Product) => item.id !== p.id && !sameCat.some(sc => sc.id === item.id))
                  : [];
                setRelatedProducts([...sameCat, ...extras].slice(0, 5));
              })
              .catch(() => {});
          } else {
            fetch('/api/products?limit=6&availableOnly=true')
              .then(r => r.json())
              .then(relData => {
                if (relData.status === 'success' && Array.isArray(relData.products)) {
                  setRelatedProducts(relData.products.filter((item: Product) => item.id !== p.id).slice(0, 5));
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

    if (typeof window !== 'undefined' && (window.location.hash === '#reviews-section' || window.location.hash === '#reviews')) {
      setActiveTab('reviews');
    }
  }, [id, numericId]);

  // Live 1-second discount countdown
  useEffect(() => {
    if (!product?.discount_expiry || product.discount_expiry.startsWith('0000-00-00')) return;
    const expiry = Date.parse(product.discount_expiry);
    if (Number.isNaN(expiry) || expiry <= Date.now()) return;
    const timer = window.setInterval(() => setNowMs(Date.now()), 1000);
    return () => window.clearInterval(timer);
  }, [product?.discount_expiry]);

  // Lock body scroll & enable keyboard nav while fullscreen image viewer is open
  useEffect(() => {
    if (!viewerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      document.body.style.overflow = prevOverflow;
    };
  }, [viewerOpen]);

  const submitReview = async (event: React.FormEvent) => {
    event.preventDefault();
    setReviewError('');
    if (!user) {
      setReviewError('Please sign in to leave a review.');
      return;
    }
    setReviewSubmitting(true);
    try {
      const response = await fetch(`/api/products/${numericId}/reviews`, {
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

  const validColors = (product?.colors || []).filter(color =>
    !color.is_gallery && !['gallery', 'default', 'base'].includes(color.color_name.trim().toLowerCase())
  );
  const availableColors = validColors.filter(color => {
    const variants = validColors.filter(option => option.color_name.trim().toLowerCase() === color.color_name.trim().toLowerCase());
    return variants.some(option => option.stock == null || Number(option.stock) > 0);
  });
  const colorOptions = availableColors.filter((color, index, colors) =>
    colors.findIndex(option => option.color_name.trim().toLowerCase() === color.color_name.trim().toLowerCase()) === index
  );
  const allSizes = product
    ? [
        ...(product.sizes || []),
        ...(product.colors || []).filter(color => !color.is_gallery).flatMap(color => color.sizes || []),
      ].map(size => size.trim()).filter(Boolean)
    : [];
  const sizeOptions = product
    ? allSizes.filter((size, index) => {
        const hasMatchInColors = (product.colors || []).some(color =>
          color.sizes?.some(option => option.toLowerCase() === size.toLowerCase())
        );
        const available = !hasMatchInColors || (product.colors || []).some(color =>
          color.sizes?.some(option => option.toLowerCase() === size.toLowerCase()) &&
          (color.stock == null || Number(color.stock) > 0)
        );
        return available && allSizes.findIndex(option => option.toLowerCase() === size.toLowerCase()) === index;
      })
    : [];

  const allImages = product
    ? Array.from(new Set([
        product.image,
        ...(product.gallery_images || []),
        ...(validColors.map(c => c.image_path) || []),
      ].filter(Boolean) as string[]))
    : [];

  const currentImgIdx = Math.max(allImages.indexOf(activeImage), 0);

  const navigateImage = (dir: number) => {
    if (allImages.length <= 1) return;
    const nextIdx = (currentImgIdx + dir + allImages.length) % allImages.length;
    setActiveImage(allImages[nextIdx]);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA')) return;
      if (e.key === 'Escape' && viewerOpen) {
        setViewerOpen(false);
      } else if (e.key === 'ArrowLeft') {
        navigateImage(-1);
      } else if (e.key === 'ArrowRight') {
        navigateImage(1);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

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
        <main className="container py-5 text-center">
          <h1>{t('product_not_found')}</h1>
          <p className="text-muted-custom">The product link is invalid or this product is no longer available.</p>
          <Link href="/shop" className="btn-hero text-decoration-none d-inline-block mt-2">
            {t('back_to_shop')}
          </Link>
        </main>
        <Footer />
      </>
    );
  }

  const colorVariations = (product.colors || []).filter(color =>
    selectedColor && color.color_name.trim().toLowerCase() === selectedColor.color_name.trim().toLowerCase()
  );
  const selectedVariation = colorVariations.find(color =>
    color.sizes?.some(size => size.toLowerCase() === selectedSize.toLowerCase())
  ) || colorVariations[0] || selectedColor;

  const activeSlideVariation = validColors.find(c => c.image_path && c.image_path === activeImage && c.variant_name?.trim());
  const displayTitle = selectedVariation?.variant_name?.trim() || activeSlideVariation?.variant_name?.trim() || product.name;

  const discountExpiryMs = product.discount_expiry && !product.discount_expiry.startsWith('0000-00-00')
    ? Date.parse(product.discount_expiry)
    : Number.NaN;
  const hasActiveDiscount = Boolean(
    product.discount_price &&
    product.discount_price > 0 &&
    (Number.isNaN(discountExpiryMs) || discountExpiryMs > nowMs)
  );
  const remainingSec = !Number.isNaN(discountExpiryMs) && discountExpiryMs > nowMs
    ? Math.floor((discountExpiryMs - nowMs) / 1000)
    : 0;
  const countdownParts: string[] = [];
  if (remainingSec > 0) {
    const d = Math.floor(remainingSec / 86400);
    const h = Math.floor((remainingSec % 86400) / 3600);
    const m = Math.floor((remainingSec % 3600) / 60);
    const s = remainingSec % 60;
    if (d > 0) countdownParts.push(`${d}d`);
    if (h > 0 || d > 0) countdownParts.push(`${h}h`);
    countdownParts.push(`${String(m).padStart(2, '0')}m`);
    countdownParts.push(`${String(s).padStart(2, '0')}s`);
  }

  const variationHasCustomPrice = Boolean(
    selectedVariation?.price &&
    Number(selectedVariation.price) > 0 &&
    Number(selectedVariation.price) !== Number(product.price)
  );
  const currentPrice = variationHasCustomPrice
    ? Number(selectedVariation!.price)
    : (hasActiveDiscount ? Number(product.discount_price!) : Number(product.price));
  const showDiscountPrice = hasActiveDiscount && !variationHasCustomPrice && currentPrice < Number(product.price);
  const selectedStock = selectedVariation?.stock ?? product.stock;
  const maxStock = Math.max(Number(selectedStock) || 0, 1);
  const isOrderingDisabled = settings.store_order_status === 'disable';
  const hasRequiredVariation = colorOptions.length > 0 || sizeOptions.length > 0;
  const variationSelected = Boolean(selectedColor || selectedSize);
  const isOutOfStock = hasRequiredVariation && !variationSelected ? false : Number(selectedStock) <= 0;
  const isBtnDisabled = isOrderingDisabled || (variationSelected && isOutOfStock) || (!hasRequiredVariation && Number(product.stock) <= 0);

  const rating = product.review_count ? Number(product.rating || 0) : 0;
  const fullStars = Math.min(5, Math.floor(rating));
  const halfStar = fullStars < 5 && rating - fullStars >= 0.5;
  const emptyStars = Math.max(0, 5 - fullStars - (halfStar ? 1 : 0));

  const rawCategory = (language === 'rw' ? product.cat_name_rw : product.cat_name_en) || product.cat_name || 'Uncategorized';
  const categoryName = ['ibindi', 'other'].includes(rawCategory.trim().toLowerCase()) ? t('other') : rawCategory;

  const trustBadges = [
    {
      id: 1,
      icon: settings.trust_badge_1_icon || 'fas fa-truck',
      title: language === 'rw' ? settings.trust_badge_1_title_rw || 'Kugezwaho Vuba' : settings.trust_badge_1_title || 'Fast Delivery',
      subtitle: language === 'rw' ? settings.trust_badge_1_subtitle_rw || 'Iminota 40 – 1h (Kigali)' : settings.trust_badge_1_subtitle || '40min – 1h (Kigali)',
    },
    {
      id: 2,
      icon: settings.trust_badge_2_icon || 'fas fa-shield-alt',
      title: language === 'rw' ? settings.trust_badge_2_title_rw || 'Ibicuruzwa Byizewe' : settings.trust_badge_2_title || 'Quality Guaranteed',
      subtitle: language === 'rw' ? settings.trust_badge_2_subtitle_rw || '100% Umwimerere' : settings.trust_badge_2_subtitle || '100% authentic',
    },
    {
      id: 3,
      icon: settings.trust_badge_3_icon || 'fas fa-undo',
      title: language === 'rw' ? settings.trust_badge_3_title_rw || 'Guhindura mu Minsi 7' : settings.trust_badge_3_title || '7-Day Return',
      subtitle: language === 'rw' ? settings.trust_badge_3_subtitle_rw || 'Bikorewe ku buntu' : settings.trust_badge_3_subtitle || 'Hassle free policy',
    },
    {
      id: 4,
      icon: settings.trust_badge_4_icon || 'fas fa-credit-card',
      title: language === 'rw' ? settings.trust_badge_4_title_rw || 'Kwishyura kuri MoMo & Cash' : settings.trust_badge_4_title || 'MoMo & Cash',
      subtitle: language === 'rw' ? settings.trust_badge_4_subtitle_rw || 'Wishyura ubonye ibyo watumije' : settings.trust_badge_4_subtitle || 'Pay on delivery',
    },
  ];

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
    const variation = matching.find(option => option.sizes?.some(size => size.toLowerCase() === selectedSize.toLowerCase())) || matching[0];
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

  const validateSelection = () => {
    if (colorOptions.length > 0 && !selectedColor) {
      void Swal.fire({
        icon: 'warning',
        title: 'Select a Color',
        text: 'Please choose a color before adding to cart or buying.',
      });
      colorSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightSection('color');
      window.setTimeout(() => setHighlightSection(null), 1500);
      return false;
    }
    if (sizeOptions.length > 0 && !selectedSize) {
      void Swal.fire({
        icon: 'warning',
        title: 'Select a Size',
        text: 'Please choose a size before adding to cart or buying.',
      });
      sizeSectionRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setHighlightSection('size');
      window.setTimeout(() => setHighlightSection(null), 1500);
      return false;
    }
    if (isOutOfStock || Number(selectedStock) <= 0) {
      void Swal.fire({
        icon: 'warning',
        title: 'Out of Stock',
        text: 'This selected variation is currently unavailable.',
      });
      return false;
    }
    return true;
  };

  const handleAddToCart = () => {
    if (!validateSelection()) return;
    addToCart(
      product,
      quantity,
      selectedColor?.color_name,
      selectedSize,
      currentPrice,
      activeImage || product.image,
      selectedVariation?.variant_name || undefined
    );
    router.push('/cart');
  };

  const handleBuyNow = () => {
    if (!validateSelection()) return;
    addToCart(
      product,
      quantity,
      selectedColor?.color_name,
      selectedSize,
      currentPrice,
      activeImage || product.image,
      selectedVariation?.variant_name || undefined
    );
    router.push('/checkout');
  };

  const whatsappDetails = [
    selectedColor?.color_name ? `Color: ${selectedColor.color_name}` : '',
    selectedSize ? `Size: ${selectedSize}` : '',
  ].filter(Boolean);
  const whatsappMessage = encodeURIComponent(
    `Hello, I am interested in buying ${displayTitle} (ID: ${product.id}${whatsappDetails.length ? `, ${whatsappDetails.join(', ')}` : ''}, Price: ${currentPrice.toLocaleString()} RWF)`
  );

  return (
    <>
      <Header />

      <div className="container py-5">
        {/* Breadcrumb (1:1 from legacy-php-new/product.php) */}
        <nav style={{ fontSize: '0.8rem', color: 'var(--text3)', marginBottom: '1.5rem' }}>
          <Link href="/" className="text-decoration-none text-muted-custom">{t('home')}</Link>
          <span className="mx-2">/</span>
          <Link href="/shop" className="text-decoration-none text-muted-custom">{t('shop') || 'Shop'}</Link>
          <span className="mx-2">/</span>
          <span className="gold notranslate" style={{ color: 'var(--accent)', fontWeight: 600 }}>{product.name}</span>
        </nav>

        <div className="row g-4">
          {/* ===== LEFT COLUMN: IMAGE GALLERY & THUMBNAILS ===== */}
          <div className="col-md-6">
            <div
              className="product-detail-img"
              style={{
                aspectRatio: '1 / 1',
                width: '100%',
                maxWidth: '440px',
                maxHeight: '440px',
                margin: '0 auto',
                position: 'relative',
                borderRadius: '16px',
                overflow: 'hidden',
                background: 'var(--bg3)',
                border: '1px solid var(--border)',
                boxShadow: '0 4px 20px rgba(0,0,0,0.05)',
                userSelect: 'none',
              }}
              onTouchStart={e => {
                if (e.changedTouches?.[0]) {
                  touchStartRef.current = { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
                }
              }}
              onTouchEnd={e => {
                if (!touchStartRef.current || !e.changedTouches?.[0]) return;
                const dx = e.changedTouches[0].clientX - touchStartRef.current.x;
                const dy = e.changedTouches[0].clientY - touchStartRef.current.y;
                if (Math.abs(dx) > Math.abs(dy) && Math.abs(dx) > 35) {
                  navigateImage(dx < 0 ? 1 : -1);
                }
                touchStartRef.current = null;
              }}
            >
              {/* Slide Counter Badge (Top-Left) */}
              {allImages.length > 1 && (
                <div className="slide-badge-counter">
                  <i className="fas fa-images me-1 opacity-75"></i>
                  <span>{currentImgIdx + 1}</span>
                  <span className="mx-1">/</span>
                  <span>{allImages.length}</span>
                </div>
              )}

              {/* Variation Badge (Top-Right) */}
              {activeSlideVariation?.variant_name && (
                <div
                  style={{
                    position: 'absolute',
                    top: '14px',
                    right: '14px',
                    zIndex: 15,
                    background: 'var(--accent)',
                    color: '#fff',
                    fontSize: '0.75rem',
                    fontWeight: 600,
                    padding: '4px 12px',
                    borderRadius: '20px',
                    boxShadow: '0 2px 8px rgba(0,0,0,0.25)',
                    pointerEvents: 'none',
                  }}
                >
                  {activeSlideVariation.variant_name}
                </div>
              )}

              <img
                src={uploadUrl(activeImage || product.image)}
                alt={displayTitle}
                role="button"
                tabIndex={0}
                aria-label="View product image fullscreen"
                onClick={() => setViewerOpen(true)}
                onKeyDown={e => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setViewerOpen(true);
                  }
                }}
                draggable={false}
                style={{
                  width: '100%',
                  height: '100%',
                  aspectRatio: '1 / 1',
                  objectFit: 'cover',
                  padding: 0,
                  margin: 0,
                  display: 'block',
                  transition: 'opacity 0.2s ease-in-out',
                  cursor: 'zoom-in',
                }}
                onError={e => {
                  (e.currentTarget as HTMLImageElement).src = '/uploads/default_product.jpg';
                }}
              />

              {allImages.length > 1 && (
                <>
                  <button
                    type="button"
                    className="img-nav-btn img-nav-prev"
                    onClick={() => navigateImage(-1)}
                    aria-label="Previous Image"
                    title="Previous Image"
                  >
                    <i className="fas fa-chevron-left"></i>
                  </button>
                  <button
                    type="button"
                    className="img-nav-btn img-nav-next"
                    onClick={() => navigateImage(1)}
                    aria-label="Next Image"
                    title="Next Image"
                  >
                    <i className="fas fa-chevron-right"></i>
                  </button>
                </>
              )}
            </div>

            {/* Thumbnails Strip (1:1 PHP sizing & cover crop) */}
            {allImages.length > 1 && (
              <div
                className="d-flex gap-2 mt-3 overflow-auto pb-2"
                style={{ whiteSpace: 'nowrap', maxWidth: '440px', margin: '0 auto' }}
              >
                {allImages.map((img, i) => (
                  <button
                    key={img + i}
                    type="button"
                    className={`thumb-card-wrapper${activeImage === img ? ' active' : ''}`}
                    onClick={() => setActiveImage(img)}
                    aria-label={`View image ${i + 1}`}
                  >
                    <img
                      src={uploadUrl(img)}
                      className="thumbnail-img"
                      alt=""
                      style={{
                        width: '68px',
                        height: '68px',
                        aspectRatio: '1 / 1',
                        objectFit: 'cover',
                        borderRadius: '8px',
                        display: 'block',
                      }}
                      onError={e => {
                        (e.currentTarget as HTMLImageElement).src = '/uploads/default_product.jpg';
                      }}
                    />
                  </button>
                ))}
              </div>
            )}
          </div>

          {/* ===== RIGHT COLUMN: PRODUCT DETAILS, OPTIONS, ACTIONS, TRUST BADGES ===== */}
          <div className="col-md-6">
            <div className="product-category mb-2">{categoryName}</div>
            <h1 className="detail-title mb-2 notranslate">{displayTitle}</h1>

            {product.short_description && (
              <p className="text-muted mb-3" style={{ lineHeight: 1.55 }}>
                {product.short_description}
              </p>
            )}

            {/* Price */}
            <div className="detail-price mb-2">
              {showDiscountPrice ? (
                <>
                  <span className="text-danger fw-bold">{currentPrice.toLocaleString()} RWF</span>
                  <del className="text-muted ms-3" style={{ fontSize: '1.2rem' }}>
                    {product.price.toLocaleString()} RWF
                  </del>
                </>
              ) : (
                <span className="fw-bold">{currentPrice.toLocaleString()} RWF</span>
              )}
            </div>

            {/* Live Discount Countdown Alert */}
            {showDiscountPrice && countdownParts.length > 0 && (
              <div
                className="d-inline-flex flex-wrap align-items-center gap-2 py-1 px-2 mb-2"
                style={{
                  borderRadius: '8px',
                  fontSize: '0.82rem',
                  background: 'rgba(239, 68, 68, 0.08)',
                  color: '#b91c1c',
                  border: '1px solid rgba(239, 68, 68, 0.22)',
                }}
              >
                <span>
                  <i className="far fa-clock me-1"></i> Discount ends{' '}
                  <strong>
                    {new Date(discountExpiryMs).toLocaleString('en-US', {
                      timeZone: 'Africa/Kigali',
                      month: 'short',
                      day: '2-digit',
                      year: 'numeric',
                      hour: '2-digit',
                      minute: '2-digit',
                      hour12: false,
                    })}
                  </strong>
                </span>
                <span className="fw-bold">({countdownParts.join(' ')} left)</span>
              </div>
            )}

            {/* Rating Summary */}
            <div className="d-flex align-items-center mb-3 text-warning" style={{ fontSize: '0.9rem' }}>
              {Array.from({ length: fullStars }).map((_, i) => <i key={`f-${i}`} className="fas fa-star"></i>)}
              {halfStar && <i className="fas fa-star-half-alt"></i>}
              {Array.from({ length: emptyStars }).map((_, i) => <i key={`e-${i}`} className="far fa-star"></i>)}
              <span className="ms-2 text-muted">
                {rating.toFixed(1)} ({product.review_count || 0} {t('reviews')})
              </span>
            </div>

            {/* Active Attributes Badges */}
            {(selectedColor || selectedSize) && (
              <div className="d-flex gap-2 align-items-center mb-3 flex-wrap">
                {selectedColor && (
                  <span
                    className="badge py-2 px-3 rounded-pill"
                    style={{ background: 'var(--bg3)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '0.82rem' }}
                  >
                    <i className="fas fa-palette text-accent me-1"></i>
                    <span className="text-muted me-1">{t('color') || 'Color'}:</span>
                    <strong>{selectedColor.color_name}</strong>
                  </span>
                )}
                {selectedSize && (
                  <span
                    className="badge py-2 px-3 rounded-pill"
                    style={{ background: 'var(--bg3)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '0.82rem' }}
                  >
                    <i className="fas fa-ruler text-accent me-1"></i>
                    <span className="text-muted me-1">{t('size') || 'Size'}:</span>
                    <strong>{selectedSize}</strong>
                  </span>
                )}
              </div>
            )}

            {/* Color Selector */}
            {colorOptions.length > 0 && (
              <div
                ref={colorSectionRef}
                className={`mb-4${highlightSection === 'color' ? ' option-highlight-pulse' : ''}`}
              >
                <label className="form-label-custom mb-2">
                  <span className="fw-bold">{t('color') || 'Color'}:</span>{' '}
                  <span className="text-danger" title="Required">*</span>
                  {selectedColor && <span className="text-accent fw-bold ms-1">{selectedColor.color_name}</span>}
                </label>
                <div className="d-flex gap-2 flex-wrap">
                  {colorOptions.map(col => {
                    const colorUnavailable = (product.colors || [])
                      .filter(option => option.color_name.trim().toLowerCase() === col.color_name.trim().toLowerCase())
                      .every(option => option.stock != null && Number(option.stock) <= 0);
                    return (
                      <button
                        key={col.color_name.toLowerCase()}
                        type="button"
                        onClick={() => handleColorChange(col)}
                        disabled={colorUnavailable}
                        className={`color-btn${selectedColor?.color_name.toLowerCase() === col.color_name.toLowerCase() ? ' active' : ''}`}
                      >
                        {col.color_hex && (
                          <span
                            style={{
                              width: '14px',
                              height: '14px',
                              borderRadius: '50%',
                              background: col.color_hex,
                              marginRight: '8px',
                              border: '1px solid rgba(0,0,0,0.1)',
                            }}
                          />
                        )}
                        {col.color_name}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Size Selector */}
            {sizeOptions.length > 0 && (
              <div
                ref={sizeSectionRef}
                className={`mb-4${highlightSection === 'size' ? ' option-highlight-pulse' : ''}`}
              >
                <label className="form-label-custom mb-2">
                  <span className="fw-bold">{t('size') || 'Size'}:</span>{' '}
                  <span className="text-danger" title="Required">*</span>
                  {selectedSize && <span className="text-accent fw-bold ms-1">{selectedSize}</span>}
                </label>
                <div className="d-flex gap-2 flex-wrap">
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
                        className={`size-btn${selectedSize === s ? ' active' : ''}`}
                      >
                        {s}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Quantity + Add to Cart + Buy Now + WhatsApp (matching reference pill layout) */}
            <div className="product-detail-actions">
              <div className="product-detail-actions-row">
                <div className="product-detail-qty-pill">
                  <button
                    type="button"
                    onClick={() => setQuantity(q => Math.max(1, q - 1))}
                    aria-label="Decrease quantity"
                  >
                    −
                  </button>
                  <span>{isOutOfStock && variationSelected ? 0 : quantity}</span>
                  <button
                    type="button"
                    onClick={() => setQuantity(q => Math.min(maxStock, q + 1))}
                    aria-label="Increase quantity"
                  >
                    +
                  </button>
                </div>

                <button
                  type="button"
                  onClick={handleAddToCart}
                  disabled={isBtnDisabled}
                  className="product-detail-pill-btn is-cart notranslate"
                >
                  <i className="fas fa-shopping-cart" aria-hidden="true"></i>
                  <span>{isOrderingDisabled ? (settings.store_order_message || 'Disabled') : t('add_to_cart')}</span>
                </button>

                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={isBtnDisabled}
                  className="product-detail-pill-btn is-buy"
                >
                  <i className="fas fa-bolt" aria-hidden="true"></i>
                  <span>{isOrderingDisabled ? (t('disabled') || 'Disabled') : (t('buy_now') || 'Buy Now')}</span>
                </button>
              </div>

              <a
                href={getWhatsappUrl(settings, decodeURIComponent(whatsappMessage))}
                target="_blank"
                rel="noopener noreferrer"
                className="product-detail-pill-btn is-whatsapp"
              >
                <i className="fab fa-whatsapp fs-6" aria-hidden="true"></i>
                <span>{t('ask_whatsapp')}</span>
              </a>
            </div>

            {/* Trust & Delivery Badges Card (1:1 PHP 2x2 grid) */}
            <div className="product-trust-badges">
              <div className="row g-3">
                {trustBadges.map(badge => (
                  <div className="col-6" key={badge.id}>
                    <div className="trust-badge-item">
                      <div className="trust-badge-icon">
                        <i className={badge.icon} aria-hidden="true"></i>
                      </div>
                      <div className="trust-badge-content">
                        <div className="trust-badge-title">{badge.title}</div>
                        <div className="trust-badge-subtitle">{badge.subtitle}</div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>

        {/* ===== TABS SECTION (1:1 from legacy-php-new/product.php) ===== */}
        <div className="mt-5" id="reviews-section">
          <div className="d-inline-flex p-1 rounded mb-3" style={{ background: 'var(--bg3)', border: '1px solid var(--border)' }}>
            <button
              type="button"
              onClick={() => setActiveTab('description')}
              className={`btn product-tab-btn px-4 py-2 border-0${activeTab === 'description' ? ' active' : ''}`}
              style={{
                fontWeight: 500,
                fontSize: '0.95rem',
                color: activeTab === 'description' ? 'var(--text)' : 'var(--text3)',
                background: 'transparent',
                borderRadius: '8px',
              }}
            >
              {t('description') || 'Description'}
            </button>
            <button
              type="button"
              onClick={() => setActiveTab('reviews')}
              className={`btn product-tab-btn px-4 py-2 border-0${activeTab === 'reviews' ? ' active' : ''}`}
              style={{
                fontWeight: 500,
                fontSize: '0.95rem',
                color: activeTab === 'reviews' ? 'var(--text)' : 'var(--text3)',
                background: 'transparent',
                borderRadius: '8px',
              }}
            >
              {t('reviews')} ({product.review_count || 0})
            </button>
          </div>

          <div
            className="product-tab-content border p-4"
            style={{ background: 'var(--card)', borderColor: 'var(--border)', borderRadius: '12px' }}
          >
            {activeTab === 'description' ? (
              <div>
                <div
                  className="product-description-content mb-4"
                  style={{ color: 'var(--text2)', lineHeight: 1.8, fontSize: '1rem' }}
                  dangerouslySetInnerHTML={{ __html: product.description || '<p>No description available.</p>' }}
                />
                {product.image && (
                  <div className="mb-2 text-center">
                    <img
                      src={uploadUrl(product.image)}
                      alt={`${product.name} description`}
                      className="img-fluid rounded"
                      style={{ maxHeight: '400px', objectFit: 'contain' }}
                      onError={e => {
                        (e.currentTarget as HTMLImageElement).style.display = 'none';
                      }}
                    />
                  </div>
                )}
              </div>
            ) : (
              <div className="row g-4">
                <div className="col-md-7">
                  {reviews.length === 0 ? (
                    <p className="text-muted mb-0">{t('no_reviews_yet') || 'No reviews yet for this product.'}</p>
                  ) : (
                    reviews.map(review => (
                      <div key={review.id} className="review-item mb-4 pb-4 border-bottom" style={{ borderColor: 'var(--border)' }}>
                        <div className="d-flex align-items-center mb-2 flex-wrap">
                          <div className="text-warning me-2">
                            {[1, 2, 3, 4, 5].map(star => (
                              <i key={star} className={`${star <= review.rating ? 'fas' : 'far'} fa-star`}></i>
                            ))}
                          </div>
                          <span className="fw-bold">{review.user_name}</span>
                          <span className="text-muted ms-2" style={{ fontSize: '0.85rem' }}>
                            {new Date(review.created_at).toLocaleDateString('en-US', {
                              month: 'short',
                              day: 'numeric',
                              year: 'numeric',
                            })}
                          </span>
                        </div>
                        {review.comment && <p className="mb-0 text-muted-custom">{review.comment}</p>}
                      </div>
                    ))
                  )}
                </div>
                <div className="col-md-5">
                  <div className="p-4" style={{ background: 'var(--bg2)', borderRadius: '12px' }}>
                    <h4 className="mb-3" style={{ fontSize: '1.2rem' }}>{t('leave_review') || 'Leave a Review'}</h4>
                    {user ? (
                      <form onSubmit={submitReview}>
                        <div className="mb-3">
                          <label className="form-label text-muted-custom">{t('rating') || 'Rating'}</label>
                          <div
                            className="d-flex align-items-center mb-2"
                            style={{ fontSize: '1.5rem', cursor: 'pointer' }}
                            onMouseLeave={() => setHoverRating(0)}
                          >
                            {[1, 2, 3, 4, 5].map(star => {
                              const lit = star <= (hoverRating || reviewRating);
                              return (
                                <button
                                  key={star}
                                  type="button"
                                  className="btn p-0 me-1 border-0 bg-transparent"
                                  onClick={() => setReviewRating(star)}
                                  onMouseEnter={() => setHoverRating(star)}
                                  aria-label={`${star} star${star === 1 ? '' : 's'}`}
                                >
                                  <i className={`${lit ? 'fas text-warning' : 'far text-muted'} fa-star`}></i>
                                </button>
                              );
                            })}
                          </div>
                        </div>
                        <div className="mb-3">
                          <label className="form-label text-muted-custom">{t('comment_optional') || 'Comment (optional)'}</label>
                          <textarea
                            rows={3}
                            maxLength={2000}
                            className="form-control"
                            style={{ background: 'var(--bg3)', border: '1px solid var(--border)', color: 'var(--text)' }}
                            value={reviewComment}
                            onChange={e => setReviewComment(e.target.value)}
                            disabled={reviewSubmitting}
                          />
                        </div>
                        {reviewError && <p className="small text-danger mb-2" role="alert">{reviewError}</p>}
                        <button
                          type="submit"
                          className="btn btn-primary w-100"
                          style={{ background: 'var(--accent)', border: 'none' }}
                          disabled={reviewSubmitting}
                        >
                          {reviewSubmitting ? 'Submitting...' : (t('submit_review') || 'Submit Review')}
                        </button>
                      </form>
                    ) : (
                      <p className="text-muted-custom mb-0">
                        Please <Link href={`/login?redirect=${encodeURIComponent(`/product/${id}`)}`}>sign in</Link> to leave a review.
                      </p>
                    )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* ===== RELATED PRODUCTS (1:1 from legacy-php-new/product.php) ===== */}
        {relatedProducts.length > 0 && (
          <div className="mt-5 pt-5 border-top" style={{ borderColor: 'var(--border)' }}>
            <div className="d-flex justify-content-between align-items-end mb-4">
              <div>
                <div className="section-eyebrow">{t('discover_more') || 'DISCOVER MORE'}</div>
                <h2 className="section-title mb-0">{t('related_products') || 'Related Products'}</h2>
              </div>
            </div>
            <div className="row g-3 g-md-4">
              {relatedProducts.map(rp => (
                <div key={rp.id} className="col-6 col-sm-6 col-md-4 col-5th">
                  <ProductCard
                    product={rp}
                    storeOrderStatus={settings.store_order_status}
                    storeOrderMessage={settings.store_order_message}
                  />
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Fullscreen Image Lightbox Viewer (1:1 from legacy-php-new/product.php) */}
      {viewerOpen && (
        <div
          className="product-image-viewer"
          role="dialog"
          aria-modal="true"
          aria-label="Product image viewer"
          onClick={e => {
            if (e.target === e.currentTarget) setViewerOpen(false);
          }}
        >
          <button
            type="button"
            className="product-image-viewer-close"
            onClick={() => setViewerOpen(false)}
            aria-label="Close image viewer"
            title="Close"
          >
            <i className="fas fa-times" aria-hidden="true"></i>
          </button>
          {allImages.length > 1 && (
            <button
              type="button"
              className="product-image-viewer-nav product-image-viewer-prev"
              onClick={() => navigateImage(-1)}
              aria-label="Previous image"
              title="Previous image"
            >
              <i className="fas fa-chevron-left" aria-hidden="true"></i>
            </button>
          )}
          <img
            src={uploadUrl(activeImage || product.image)}
            className="product-image-viewer-image"
            alt={displayTitle}
          />
          {allImages.length > 1 && (
            <>
              <button
                type="button"
                className="product-image-viewer-nav product-image-viewer-next"
                onClick={() => navigateImage(1)}
                aria-label="Next image"
                title="Next image"
              >
                <i className="fas fa-chevron-right" aria-hidden="true"></i>
              </button>
              <div className="product-image-viewer-counter" aria-live="polite">
                {currentImgIdx + 1} / {allImages.length}
              </div>
            </>
          )}
        </div>
      )}

      <Footer />
    </>
  );
}
