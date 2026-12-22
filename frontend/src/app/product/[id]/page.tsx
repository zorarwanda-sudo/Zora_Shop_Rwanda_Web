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

export default function ProductDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = React.use(params);
  const router = useRouter();
  const { addToCart } = useCart();
  const { isWishlisted, toggleWishlist } = useWishlist();
  const { t } = useLanguage();
  const { user } = useAuth();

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
    fetch(`/api/products/${id}`)
      .then(res => res.json())
      .then(data => {
        if (data.status === 'success' && data.product) {
          const p: Product = data.product;
          setProduct(p);
          setActiveImage(p.image);
          if (p.colors && p.colors.length > 0) {
            setSelectedColor(p.colors[0]);
            if (p.colors[0].image_path) {
              setActiveImage(p.colors[0].image_path);
            }
          }
          if (p.sizes && p.sizes.length > 0) {
            setSelectedSize(p.sizes[0]);
          }

          // Fetch related
          if (p.category_id) {
            fetch(`/api/products?categoryId=${p.category_id}&limit=4`)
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

    fetch(`/api/products/${id}/reviews`)
      .then(response => response.json())
      .then(data => {
        if (data.status === 'success' && Array.isArray(data.reviews)) setReviews(data.reviews);
      })
      .catch(() => {});
  }, [id]);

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

  const currentPrice = selectedColor?.price ?? (product.discount_price && product.discount_price > 0 ? product.discount_price : product.price);
  const isOutOfStock = product.stock <= 0;
  const isFav = isWishlisted(product.id);

  const allImages = Array.from(new Set([
    product.image,
    ...(product.gallery_images || []),
    ...(product.colors?.map(c => c.image_path) || [])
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
    setSelectedColor(color);
    if (color.image_path) {
      setActiveImage(color.image_path);
    }
  };

  const handleAddToCart = () => {
    if (isOutOfStock) return;
    addToCart(
      product,
      quantity,
      selectedColor?.color_name,
      selectedSize,
      currentPrice,
      activeImage
    );
    setAddedToast(true);
    setTimeout(() => setAddedToast(false), 3000);
  };

  const handleBuyNow = () => {
    if (isOutOfStock) return;
    addToCart(
      product,
      quantity,
      selectedColor?.color_name,
      selectedSize,
      currentPrice,
      activeImage
    );
    router.push('/checkout');
  };

  const whatsappMessage = encodeURIComponent(`Hello Zora! I am interested in ordering: "${product.name}" (Price: ${currentPrice.toLocaleString()} RFW). Could you assist me?`);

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

      <div className="container py-4">
        {/* Breadcrumb Bar (1:1 Live Site Match) */}
        <nav style={{ fontSize: '0.82rem', color: 'var(--text3)', marginBottom: '1.5rem' }}>
          <Link href="/" style={{ color: 'var(--text3)', textDecoration: 'none' }}>Home</Link>
          <span className="mx-2">/</span>
          <Link href="/shop" style={{ color: 'var(--text3)', textDecoration: 'none' }}>Products</Link>
          <span className="mx-2">/</span>
          <span className="gold notranslate" style={{ color: 'var(--accent)', fontWeight: 600 }}>{product.name}</span>
        </nav>

        {/* Product Detail Main Content */}
        <div className="row g-4 g-lg-5">
          {/* Left Column: Image Carousel and Thumbnails */}
          <div className="col-lg-6">
            <div style={{ position: 'relative', maxWidth: '440px', margin: '0 auto' }}>
              <img
                id="mainProductImg"
                src={`/uploads/${activeImage || product.image}`}
                alt={product.name}
                style={{
                  width: '100%',
                  aspectRatio: '1 / 1',
                  objectFit: 'contain',
                  borderRadius: '14px',
                  border: '1px solid #e2e8f0',
                  background: '#ffffff',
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
          <div className="col-lg-6">
            <div
              className="notranslate"
              style={{
                color: '#3b82f6',
                fontWeight: 700,
                fontSize: '0.85rem',
                textTransform: 'uppercase',
                letterSpacing: '1px',
                marginBottom: '0.4rem'
              }}
            >
              {product.cat_name || 'Category'}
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
            <div className="d-flex align-items-center justify-content-between mb-3">
              <div className="d-flex align-items-center gap-1">
                {[1, 2, 3, 4, 5].map(star => (
                  <i
                    key={star}
                    className={`fas fa-star ${star <= Math.round(product.rating || 5) ? 'text-warning' : 'text-muted'}`}
                    style={{ fontSize: '0.85rem' }}
                  ></i>
                ))}
                <span className="ms-2 small fw-bold" style={{ color: 'var(--text)' }}>
                  {(product.rating || 4.9).toFixed(1)} ({product.review_count || 12} reviews)
                </span>
              </div>
              <button
                type="button"
                onClick={() => toggleWishlist(product.id)}
                className="btn btn-sm d-flex align-items-center gap-1"
                style={{
                  borderRadius: '50px',
                  background: isFav ? 'rgba(239,68,68,0.1)' : 'var(--bg3)',
                  color: isFav ? 'var(--danger)' : 'var(--text2)',
                  border: '1px solid var(--border)'
                }}
              >
                <i className={`fas fa-heart ${isFav ? 'text-danger' : ''}`}></i>
                <span className="small">{isFav ? 'Saved' : 'Wishlist'}</span>
              </button>
            </div>

            {/* Price section */}
            <div style={{ fontSize: '1.65rem', fontWeight: 900, color: '#3b82f6', marginBottom: '1rem' }}>
              {currentPrice.toLocaleString()} RFW
              {product.discount_price && product.discount_price > 0 && (
                <span style={{ fontSize: '1.05rem', color: 'var(--text3)', textDecoration: 'line-through', marginLeft: '0.75rem', fontWeight: 500 }}>
                  {product.price.toLocaleString()} RFW
                </span>
              )}
            </div>

            {/* Availability */}
            <div style={{ marginBottom: '1.5rem', fontSize: '0.9rem' }}>
              <span style={{ color: 'var(--text3)' }}>Availability: </span>
              {isOutOfStock ? (
                <span style={{ color: '#ef4444', fontWeight: 700 }}>Out of Stock</span>
              ) : (
                <span style={{ color: '#22c55e', fontWeight: 700 }}>
                  <i className="fas fa-check-circle me-1"></i>In Stock ({product.stock} available)
                </span>
              )}
            </div>

            {/* Color Selector */}
            {product.colors && product.colors.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ fontWeight: 700, fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text2)', marginBottom: '0.6rem' }}>
                  Color: <span style={{ color: '#3b82f6' }}>{selectedColor?.color_name}</span>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {product.colors.map(col => (
                    <button
                      key={col.id}
                      type="button"
                      onClick={() => handleColorChange(col)}
                      className={`color-btn ${selectedColor?.id === col.id ? 'active' : ''}`}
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
                  ))}
                </div>
              </div>
            )}

            {/* Size Selector */}
            {product.sizes && product.sizes.length > 0 && (
              <div style={{ marginBottom: '1.5rem' }}>
                <div style={{ fontWeight: 700, fontSize: '0.85rem', textTransform: 'uppercase', letterSpacing: '0.5px', color: 'var(--text2)', marginBottom: '0.6rem' }}>
                  Size: <span style={{ color: '#3b82f6' }}>{selectedSize}</span>
                </div>
                <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap' }}>
                  {product.sizes.map(s => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => setSelectedSize(s)}
                      className={`size-btn ${selectedSize === s ? 'active' : ''}`}
                    >
                      {s}
                    </button>
                  ))}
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
                  disabled={isOutOfStock}
                  className="btn-product-action btn-cart"
                >
                  <i className="fas fa-shopping-cart me-2"></i> Add to Cart
                </button>

                <button
                  type="button"
                  onClick={handleBuyNow}
                  disabled={isOutOfStock}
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
                <i className="fab fa-whatsapp me-2 fs-5"></i> Order via WhatsApp
              </a>
            </div>

            {/* Perks Box (2x2 Grid) */}
            <div className="product-perks-box">
              <div className="row g-3">
                <div className="col-6">
                  <div className="perk-item">
                    <div className="perk-icon-wrap"><i className="fas fa-shipping-fast"></i></div>
                    <div>
                      <div className="perk-text-title">Fast Delivery</div>
                      <div className="perk-text-sub">40min – 1h (Kigali)</div>
                    </div>
                  </div>
                </div>
                <div className="col-6">
                  <div className="perk-item">
                    <div className="perk-icon-wrap"><i className="fas fa-shield-alt"></i></div>
                    <div>
                      <div className="perk-text-title">Quality Guaranteed</div>
                      <div className="perk-text-sub">100% authentic</div>
                    </div>
                  </div>
                </div>
                <div className="col-6">
                  <div className="perk-item">
                    <div className="perk-icon-wrap"><i className="fas fa-undo"></i></div>
                    <div>
                      <div className="perk-text-title">7-Day Return</div>
                      <div className="perk-text-sub">Hassle free policy</div>
                    </div>
                  </div>
                </div>
                <div className="col-6">
                  <div className="perk-item">
                    <div className="perk-icon-wrap"><i className="fas fa-credit-card"></i></div>
                    <div>
                      <div className="perk-text-title">MoMo & Cash</div>
                      <div className="perk-text-sub">Pay on delivery</div>
                    </div>
                  </div>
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
                <div style={{ whiteSpace: 'pre-line' }}>{product.description}</div>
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
            <div className="row g-3">
              {relatedProducts.map(rp => (
                <div key={rp.id} className="col-6 col-sm-4 col-md-3">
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
