'use client';

import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { RWANDA_LOCATIONS } from '@/lib/data/rwandaLocations';

export default function CheckoutPage() {
  const router = useRouter();
  const { cart, subtotal, discount, clearCart } = useCart();
  const { user } = useAuth();

  const [customerName, setCustomerName] = useState(user ? `${user.first_name} ${user.last_name}` : '');
  const [customerEmail, setCustomerEmail] = useState(user ? user.email : '');
  const [customerPhone, setCustomerPhone] = useState(user?.phone || '');

  // Rwanda Address cascading state
  const [selectedProvinceId, setSelectedProvinceId] = useState('kigali');
  const [selectedDistrictId, setSelectedDistrictId] = useState('gasabo');
  const [selectedSector, setSelectedSector] = useState('Kimironko');
  const [streetAddress, setStreetAddress] = useState('');

  // Delivery & Payment
  const [shippingMethod, setShippingMethod] = useState<'Home Delivery' | 'Fast Delivery'>('Home Delivery');
  const [paymentMethod, setPaymentMethod] = useState<'MTN Mobile Money' | 'Cash on Delivery'>('MTN Mobile Money');
  const [orderNotes, setOrderNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  useEffect(() => {
    if (!user) return;
    setCustomerName(current => current || `${user.first_name} ${user.last_name}`);
    setCustomerEmail(current => current || user.email);
    setCustomerPhone(current => current || user.phone || '');
  }, [user]);

  useEffect(() => {
    if (cart.length === 0) {
      router.push('/cart');
    }
  }, [cart, router]);

  const currentProvince = RWANDA_LOCATIONS.find(p => p.id === selectedProvinceId);
  const currentDistricts = currentProvince?.districts || [];
  const currentDistrict = currentDistricts.find(d => d.id === selectedDistrictId);
  const currentSectors = currentDistrict?.sectors || [];

  const handleProvinceChange = (provId: string) => {
    setSelectedProvinceId(provId);
    const p = RWANDA_LOCATIONS.find(item => item.id === provId);
    if (p && p.districts && p.districts.length > 0) {
      setSelectedDistrictId(p.districts[0].id);
      setSelectedSector(p.districts[0].sectors?.[0] || '');
    }
  };

  const handleDistrictChange = (distId: string) => {
    setSelectedDistrictId(distId);
    const d = currentDistricts.find(item => item.id === distId);
    if (d && d.sectors && d.sectors.length > 0) {
      setSelectedSector(d.sectors[0]);
    }
  };

  const shippingCost = shippingMethod === 'Fast Delivery' ? 5000 : 2000;
  const calculatedTotal = subtotal - discount + shippingCost;

  const handleSubmitOrder = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');

    if (!customerName || !customerPhone) {
      setErrorMsg('Please enter your full name and phone number.');
      return;
    }

    if (!streetAddress) {
      setErrorMsg('Please specify your street address or gate number.');
      return;
    }

    setSubmitting(true);

    try {
      const fullAddress = `${currentProvince?.name}, ${currentDistrict?.name} District, ${selectedSector} Sector, ${streetAddress}`;

      const orderData = {
        user_id: user?.id || null,
        customer_name: customerName,
        customer_email: customerEmail || 'guest@zora.rw',
        customer_phone: customerPhone,
        total_amount: calculatedTotal,
        discount_amount: discount,
        shipping_province: currentProvince?.name,
        shipping_district: currentDistrict?.name,
        shipping_sector: selectedSector,
        shipping_address: fullAddress,
        shipping_method: shippingMethod,
        shipping_fee: shippingCost,
        payment_method: paymentMethod,
        payment_status: paymentMethod === 'Cash on Delivery' ? 'Pending' : 'Paid',
        order_notes: orderNotes,
        items: cart.map(item => ({
          id: 0,
          order_id: 0,
          product_id: item.product_id,
          product_name: item.product.name,
          image: item.image,
          color: item.color,
          size: item.size,
          quantity: item.quantity,
          price: item.price
        }))
      };

      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData)
      });

      const data = await res.json();
      if (data.status === 'success' && data.order) {
        clearCart();
        router.push(`/order-success/${data.order.order_number}`);
      } else {
        setErrorMsg(data.message || 'Error processing order. Please try again.');
      }
    } catch {
      setErrorMsg('Network error. Could not place order.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <>
      <Header />

      <div className="container py-4">
        {/* Breadcrumbs */}
        <nav style={{ fontSize: '0.82rem', color: 'var(--text3)', marginBottom: '1.5rem' }}>
          <Link href="/" style={{ color: 'var(--text3)', textDecoration: 'none' }}>Home</Link>
          <span className="mx-2">/</span>
          <Link href="/cart" style={{ color: 'var(--text3)', textDecoration: 'none' }}>Cart</Link>
          <span className="mx-2">/</span>
          <span className="gold" style={{ color: 'var(--accent)', fontWeight: 600 }}>Checkout</span>
        </nav>

        {errorMsg && <div className="alert alert-danger mb-4">{errorMsg}</div>}

        <div className="row g-4">
          {/* Left Column: Checkout Forms */}
          <div className="col-lg-7">
            <form id="checkoutForm" onSubmit={handleSubmitOrder}>
              {/* Shipping Details Card */}
              <div className="admin-card mb-4" style={{ background: 'var(--card)', borderRadius: '16px', border: '1px solid var(--border)' }}>
                <div className="admin-card-header p-3 border-bottom d-flex align-items-center">
                  <span className="admin-card-title fw-bold" style={{ fontSize: '1rem', color: 'var(--text)' }}>
                    <i className="fas fa-map-marker-alt me-2" style={{ color: 'var(--accent)' }}></i> Shipping Details
                  </span>
                </div>
                <div className="p-4">
                  <div className="row g-3">
                    <div className="col-12">
                      <label className="form-label-custom">Full Name</label>
                      <input
                        className="form-control"
                        type="text"
                        value={customerName}
                        onChange={e => setCustomerName(e.target.value)}
                        placeholder="John Doe"
                        required
                        style={{ borderRadius: '8px', background: 'var(--bg3)', border: '1px solid var(--border)' }}
                      />
                    </div>
                    <div className="col-12 col-md-6">
                      <label className="form-label-custom">Phone Number (MoMo Active)</label>
                      <input
                        className="form-control"
                        type="tel"
                        value={customerPhone}
                        onChange={e => setCustomerPhone(e.target.value)}
                        placeholder="078 812 3456"
                        required
                        style={{ borderRadius: '8px', background: 'var(--bg3)', border: '1px solid var(--border)' }}
                      />
                    </div>
                    <div className="col-12 col-md-6">
                      <label className="form-label-custom">Email Address (Optional)</label>
                      <input
                        className="form-control"
                        type="email"
                        value={customerEmail}
                        onChange={e => setCustomerEmail(e.target.value)}
                        placeholder="you@example.com"
                        style={{ borderRadius: '8px', background: 'var(--bg3)', border: '1px solid var(--border)' }}
                      />
                    </div>
                    <div className="col-6 col-md-4">
                      <label className="form-label-custom">Province</label>
                      <select
                        className="form-select"
                        value={selectedProvinceId}
                        onChange={e => handleProvinceChange(e.target.value)}
                        style={{ borderRadius: '8px', background: 'var(--bg3)', border: '1px solid var(--border)' }}
                      >
                        {RWANDA_LOCATIONS.map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-6 col-md-4">
                      <label className="form-label-custom">District</label>
                      <select
                        className="form-select"
                        value={selectedDistrictId}
                        onChange={e => handleDistrictChange(e.target.value)}
                        style={{ borderRadius: '8px', background: 'var(--bg3)', border: '1px solid var(--border)' }}
                      >
                        {currentDistricts.map(d => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-12 col-md-4">
                      <label className="form-label-custom">Sector</label>
                      <select
                        className="form-select"
                        value={selectedSector}
                        onChange={e => setSelectedSector(e.target.value)}
                        style={{ borderRadius: '8px', background: 'var(--bg3)', border: '1px solid var(--border)' }}
                      >
                        {currentSectors.map((s, idx) => (
                          <option key={idx} value={s}>{s}</option>
                        ))}
                      </select>
                    </div>
                    <div className="col-12">
                      <label className="form-label-custom">Street Address / Gate / Landmark</label>
                      <input
                        className="form-control"
                        type="text"
                        value={streetAddress}
                        onChange={e => setStreetAddress(e.target.value)}
                        placeholder="e.g. KG 15 Ave, House 24, Near Prince House"
                        required
                        style={{ borderRadius: '8px', background: 'var(--bg3)', border: '1px solid var(--border)' }}
                      />
                    </div>
                  </div>
                </div>
              </div>

              {/* Delivery Method Card */}
              <div className="admin-card mb-4" style={{ background: 'var(--card)', borderRadius: '16px', border: '1px solid var(--border)' }}>
                <div className="admin-card-header p-3 border-bottom d-flex align-items-center">
                  <span className="admin-card-title fw-bold" style={{ fontSize: '1rem', color: 'var(--text)' }}>
                    <i className="fas fa-truck me-2" style={{ color: 'var(--accent)' }}></i> Delivery Method
                  </span>
                </div>
                <div className="p-4">
                  <div className="row g-3">
                    <div className="col-md-6">
                      <div
                        className={`delivery-option payment-method ${shippingMethod === 'Home Delivery' ? 'selected' : ''}`}
                        onClick={() => setShippingMethod('Home Delivery')}
                      >
                        <i
                          className="fas fa-home fs-5"
                          style={{ color: shippingMethod === 'Home Delivery' ? 'var(--accent)' : 'var(--text3)' }}
                        ></i>
                        <div className="w-100">
                          <div className="fw-bold" style={{ color: 'var(--primary)' }}>Home Delivery</div>
                          <small className="text-muted">2,000 RFW</small>
                        </div>
                      </div>
                    </div>
                    <div className="col-md-6">
                      <div
                        className={`delivery-option payment-method ${shippingMethod === 'Fast Delivery' ? 'selected' : ''}`}
                        onClick={() => setShippingMethod('Fast Delivery')}
                      >
                        <i
                          className="fas fa-shipping-fast fs-5"
                          style={{ color: shippingMethod === 'Fast Delivery' ? 'var(--accent)' : 'var(--text3)' }}
                        ></i>
                        <div className="w-100">
                          <div className="fw-bold" style={{ color: 'var(--primary)' }}>Fast Delivery</div>
                          <small className="text-muted">5,000 RFW</small>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Payment Method Card */}
              <div className="admin-card mb-4" style={{ background: 'var(--card)', borderRadius: '16px', border: '1px solid var(--border)' }}>
                <div className="admin-card-header p-3 border-bottom d-flex align-items-center">
                  <span className="admin-card-title fw-bold" style={{ fontSize: '1rem', color: 'var(--text)' }}>
                    <i className="fas fa-credit-card me-2" style={{ color: 'var(--accent)' }}></i> Payment Method
                  </span>
                </div>
                <div className="p-4">
                  <div className="row g-3">
                    <div className="col-md-6">
                      <div
                        className={`payment-option payment-method ${paymentMethod === 'MTN Mobile Money' ? 'selected' : ''}`}
                        onClick={() => setPaymentMethod('MTN Mobile Money')}
                      >
                        <i
                          className="fas fa-mobile-alt fs-5"
                          style={{ color: paymentMethod === 'MTN Mobile Money' ? 'var(--accent)' : 'var(--text3)' }}
                        ></i>
                        <div className="w-100">
                          <div className="fw-bold mb-1" style={{ color: 'var(--primary)', lineHeight: 1 }}>MTN Mobile Money</div>
                          <small className="text-muted" style={{ fontSize: '0.75rem' }}>*182*1*1#</small>
                        </div>
                      </div>
                    </div>
                    <div className="col-md-6">
                      <div
                        className={`payment-option payment-method ${paymentMethod === 'Cash on Delivery' ? 'selected' : ''}`}
                        onClick={() => setPaymentMethod('Cash on Delivery')}
                      >
                        <i
                          className="fas fa-money-bill-wave fs-5"
                          style={{ color: paymentMethod === 'Cash on Delivery' ? 'var(--accent)' : 'var(--text3)' }}
                        ></i>
                        <div className="w-100">
                          <div className="fw-bold mb-1" style={{ color: 'var(--primary)', lineHeight: 1 }}>Cash on Delivery</div>
                          <small className="text-muted" style={{ fontSize: '0.75rem' }}>Pay at door</small>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Order Notes Card */}
              <div className="admin-card mb-4" style={{ background: 'var(--card)', borderRadius: '16px', border: '1px solid var(--border)' }}>
                <div className="admin-card-header p-3 border-bottom d-flex align-items-center">
                  <span className="admin-card-title fw-bold" style={{ fontSize: '1rem', color: 'var(--text)' }}>
                    <i className="fas fa-clipboard-list me-2" style={{ color: 'var(--accent)' }}></i> Order Notes (Optional)
                  </span>
                </div>
                <div className="p-4">
                  <textarea
                    className="form-control"
                    rows={3}
                    value={orderNotes}
                    onChange={e => setOrderNotes(e.target.value)}
                    placeholder="Notes about your order, e.g. special notes for delivery."
                    style={{ borderRadius: '8px', background: 'var(--bg3)', border: '1px solid var(--border)' }}
                  ></textarea>
                </div>
              </div>
            </form>
          </div>

          {/* Right Column: Sticky Order Summary Card */}
          <div className="col-lg-5">
            <div className="order-summary-card" style={{ position: 'sticky', top: '100px' }}>
              <h4 className="fw-bold mb-4" style={{ fontFamily: "'Playfair Display', serif", color: 'var(--primary)' }}>
                Order Summary
              </h4>

              {/* Item preview rows */}
              <div className="cart-items-summary mb-4" style={{ maxHeight: '280px', overflowY: 'auto' }}>
                {cart.map(item => (
                  <div key={item.cart_key} className="d-flex justify-content-between align-items-center mb-3 pb-3 border-bottom">
                    <div className="d-flex align-items-center gap-3">
                      <div
                        className="bg-light rounded d-flex align-items-center justify-content-center text-muted overflow-hidden"
                        style={{ width: '50px', height: '50px', flexShrink: 0, border: '1px solid var(--border)' }}
                      >
                        <img
                          src={`/uploads/${item.image}`}
                          alt={item.product.name}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          onError={e => {
                            (e.currentTarget as HTMLImageElement).src = '/uploads/default_product.jpg';
                          }}
                        />
                      </div>
                      <div>
                        <div className="fw-bold text-truncate" style={{ fontSize: '0.9rem', color: 'var(--text)', maxWidth: '170px' }}>
                          {item.product.name}
                        </div>
                        <div className="text-muted" style={{ fontSize: '0.8rem' }}>
                          Qty: {item.quantity}
                          {item.color && <span> | Color: {item.color}</span>}
                          {item.size && <span> | Size: {item.size}</span>}
                        </div>
                      </div>
                    </div>
                    <div className="fw-bold" style={{ color: 'var(--accent)', fontSize: '0.92rem' }}>
                      {(item.price * item.quantity).toLocaleString()} RFW
                    </div>
                  </div>
                ))}
              </div>

              {/* Subtotal, Discount, Shipping, Total */}
              <div className="d-flex justify-content-between py-2 border-bottom small">
                <span className="text-muted">Subtotal</span>
                <span className="fw-bold" style={{ color: 'var(--text)' }}>
                  {subtotal.toLocaleString()} RFW
                </span>
              </div>

              {discount > 0 && (
                <div className="d-flex justify-content-between py-2 border-bottom small text-success">
                  <span>Discount (Promo)</span>
                  <span className="fw-bold">-{discount.toLocaleString()} RFW</span>
                </div>
              )}

              <div className="d-flex justify-content-between py-2 border-bottom small">
                <span className="text-muted">Shipping</span>
                <span className="fw-bold" style={{ color: '#3b82f6' }}>
                  {shippingCost.toLocaleString()} RFW
                </span>
              </div>

              <div className="d-flex justify-content-between align-items-center mt-3 pt-3 border-top">
                <span style={{ fontSize: '1.1rem', color: 'var(--text)', fontWeight: 600 }}>Total</span>
                <span
                  className="fs-4 fw-bold"
                  style={{ color: 'var(--accent)', fontFamily: "'Playfair Display', serif" }}
                >
                  {calculatedTotal.toLocaleString()} RFW
                </span>
              </div>

              <button
                type="submit"
                form="checkoutForm"
                disabled={submitting}
                className="btn-hero w-100 mt-4 py-3 fw-bold border-0 d-flex align-items-center justify-content-center gap-2"
                style={{ borderRadius: '50px' }}
              >
                {submitting ? (
                  <>
                    <span className="spinner-border spinner-border-sm"></span> Processing...
                  </>
                ) : (
                  'Place Order'
                )}
              </button>

              <div className="mt-3 text-center text-muted" style={{ fontSize: '0.78rem' }}>
                <i className="fas fa-shield-alt text-success me-1"></i> Safe & Encrypted Checkout
              </div>
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </>
  );
}
