'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';

type LocationType = 'province' | 'district' | 'sector' | 'cell' | 'village';

interface DeliveryLocation {
  id: number;
  name: string;
  delivery_fee: number;
  parent_id: number | null;
}

interface DeliveryMethod {
  id: number;
  name: string;
  price: number;
  estimated_time: string;
  description?: string;
  is_active: boolean;
}

interface StoreSettings {
  store_order_status?: string;
  store_order_message?: string;
}

const LOCATION_LEVELS: LocationType[] = ['province', 'district', 'sector', 'cell', 'village'];
const LOCATION_LABELS: Record<LocationType, string> = {
  province: 'Province',
  district: 'District',
  sector: 'Sector',
  cell: 'Cell',
  village: 'Village',
};

const EMPTY_SELECTED_LOCATIONS: Record<LocationType, string> = {
  province: '',
  district: '',
  sector: '',
  cell: '',
  village: '',
};

const EMPTY_LOCATIONS: Record<LocationType, DeliveryLocation[]> = {
  province: [],
  district: [],
  sector: [],
  cell: [],
  village: [],
};

async function requestJson<T>(url: string, init?: RequestInit): Promise<T> {
  const response = await fetch(url, init);
  const payload = await response.json() as { status?: string; message?: string } & T;

  if (!response.ok || payload.status === 'error') {
    throw new Error(payload.message || 'The request could not be completed.');
  }

  return payload;
}

function getErrorMessage(error: unknown, fallback: string): string {
  return error instanceof Error ? error.message : fallback;
}

function formatMoney(amount: number): string {
  return `${Math.round(amount).toLocaleString()} RWF`;
}

function phoneDigits(phone?: string): string {
  const digits = (phone || '').replace(/\D/g, '');
  return digits.startsWith('250') && digits.length > 10 ? digits.slice(3) : digits;
}

export default function CheckoutPage() {
  const router = useRouter();
  const {
    cart,
    subtotal,
    discount,
    clearCart,
    isReady,
    appliedCoupon,
    applyCouponCode,
    removeCoupon,
  } = useCart();
  const { user } = useAuth();

  const [customerName, setCustomerName] = useState(user ? `${user.first_name} ${user.last_name}` : '');
  const [customerEmail, setCustomerEmail] = useState(user?.email || '');
  const [customerPhone, setCustomerPhone] = useState(phoneDigits(user?.phone));
  const [countryCode, setCountryCode] = useState('+250');
  const [orderNotes, setOrderNotes] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<'Momo Pay' | 'Cash on Delivery'>('Momo Pay');
  const [selectedLocations, setSelectedLocations] = useState(EMPTY_SELECTED_LOCATIONS);
  const [locations, setLocations] = useState(EMPTY_LOCATIONS);
  const [deliveryMethods, setDeliveryMethods] = useState<DeliveryMethod[]>([]);
  const [selectedDeliveryMethodId, setSelectedDeliveryMethodId] = useState('');
  const [storeOrderStatus, setStoreOrderStatus] = useState('enable');
  const [storeOrderMessage, setStoreOrderMessage] = useState('Ordering is temporarily disabled.');
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  const [settingsError, setSettingsError] = useState('');
  const [checkoutDataError, setCheckoutDataError] = useState('');
  const [locationError, setLocationError] = useState('');
  const [locationLoading, setLocationLoading] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponMessage, setCouponMessage] = useState('');
  const [couponMessageType, setCouponMessageType] = useState<'success' | 'error' | ''>('');
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const locationRequestId = useRef(0);

  useEffect(() => {
    if (!user) return;
    setCustomerName(current => current || `${user.first_name} ${user.last_name}`);
    setCustomerEmail(current => current || user.email);
    setCustomerPhone(current => current || phoneDigits(user.phone));
  }, [user]);

  useEffect(() => {
    if (isReady && cart.length === 0) {
      router.replace('/cart');
    }
  }, [cart.length, isReady, router]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const loadCheckoutData = async () => {
      const [settingsResult, methodsResult, provincesResult] = await Promise.allSettled([
        requestJson<{ settings: StoreSettings }>('/api/admin/settings', { signal: controller.signal }),
        requestJson<{ methods: DeliveryMethod[] }>('/api/delivery-methods', { signal: controller.signal }),
        requestJson<{ data: DeliveryLocation[] }>('/api/locations?type=province', { signal: controller.signal }),
      ]);

      if (!active) return;

      if (settingsResult.status === 'fulfilled') {
        setStoreOrderStatus(settingsResult.value.settings.store_order_status || 'enable');
        setStoreOrderMessage(settingsResult.value.settings.store_order_message || 'Ordering is temporarily disabled.');
        setSettingsLoaded(true);
      } else {
        setSettingsError(getErrorMessage(settingsResult.reason, 'Could not load store ordering status.'));
      }

      if (methodsResult.status === 'fulfilled') {
        const activeMethods = methodsResult.value.methods.filter(method => method.is_active);
        setDeliveryMethods(activeMethods);
        setSelectedDeliveryMethodId(activeMethods[0] ? String(activeMethods[0].id) : '');
      } else {
        setCheckoutDataError(getErrorMessage(methodsResult.reason, 'Could not load delivery methods.'));
      }

      if (provincesResult.status === 'fulfilled') {
        setLocations(current => ({ ...current, province: provincesResult.value.data }));
      } else {
        setCheckoutDataError(current => [
          current,
          getErrorMessage(provincesResult.reason, 'Could not load delivery locations.'),
        ].filter(Boolean).join(' '));
      }
    };

    void loadCheckoutData();
    return () => {
      active = false;
      controller.abort();
    };
  }, []);

  const selectedDeliveryMethod = deliveryMethods.find(
    method => String(method.id) === selectedDeliveryMethodId
  );

  const currentLocation = (type: LocationType) =>
    locations[type].find(location => String(location.id) === selectedLocations[type]);

  const isAddressComplete = LOCATION_LEVELS.every(type => Boolean(selectedLocations[type]));
  const locationFee = [...LOCATION_LEVELS]
    .reverse()
    .map(type => currentLocation(type))
    .find(location => location && location.delivery_fee > 0)?.delivery_fee || 0;
  const showDeliveryMethods = deliveryMethods.length > 0
    && (Boolean(currentLocation('province')?.delivery_fee) || Boolean(selectedLocations.village));
  const shippingCost = isAddressComplete
    ? locationFee + Number(selectedDeliveryMethod?.price || 0)
    : 0;
  const calculatedTotal = Math.max(0, subtotal - discount) + shippingCost;

  const handleLocationChange = async (type: LocationType, value: string) => {
    const levelIndex = LOCATION_LEVELS.indexOf(type);
    const childType = LOCATION_LEVELS[levelIndex + 1];
    const requestId = ++locationRequestId.current;

    setSelectedLocations(current => {
      const updated = { ...current, [type]: value };
      LOCATION_LEVELS.slice(levelIndex + 1).forEach(child => {
        updated[child] = '';
      });
      return updated;
    });
    setLocations(current => {
      const updated = { ...current };
      LOCATION_LEVELS.slice(levelIndex + 1).forEach(child => {
        updated[child] = [];
      });
      return updated;
    });
    setLocationError('');

    if (!value || !childType) {
      setLocationLoading(false);
      return;
    }

    setLocationLoading(true);
    try {
      const result = await requestJson<{ data: DeliveryLocation[] }>(
        `/api/locations?type=${childType}&parent_id=${encodeURIComponent(value)}`
      );
      if (requestId === locationRequestId.current) {
        setLocations(current => ({ ...current, [childType]: result.data }));
      }
    } catch (error) {
      if (requestId === locationRequestId.current) {
        setLocationError(getErrorMessage(error, `Could not load ${LOCATION_LABELS[childType].toLowerCase()}s.`));
      }
    } finally {
      if (requestId === locationRequestId.current) {
        setLocationLoading(false);
      }
    }
  };

  const handleApplyCoupon = async () => {
    const code = couponCode.trim();
    if (!code) {
      setCouponMessage('Please enter a promo code.');
      setCouponMessageType('error');
      return;
    }

    setApplyingCoupon(true);
    setCouponMessage('Checking promo code…');
    setCouponMessageType('');

    const result = await applyCouponCode(code);
    setCouponMessage(result.message);
    setCouponMessageType(result.success ? 'success' : 'error');
    if (!result.success) {
      removeCoupon();
    }
    setApplyingCoupon(false);
  };

  const handleSubmitOrder = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setErrorMsg('');

    if (!settingsLoaded || settingsError) {
      setErrorMsg(settingsError || 'Store checkout settings are still loading.');
      return;
    }
    if (storeOrderStatus === 'disable') {
      setErrorMsg(storeOrderMessage);
      return;
    }
    if (!isAddressComplete) {
      setErrorMsg('Please select your complete delivery location.');
      return;
    }

    setSubmitting(true);
    try {
      const locationNames = LOCATION_LEVELS.map(type => currentLocation(type)?.name).filter(Boolean);
      const fullAddress = locationNames.join(', ');
      const result = await requestJson<{
        order?: { order_number?: string };
      }>('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          user_id: user?.id ?? null,
          customer_name: customerName.trim(),
          customer_email: customerEmail.trim(),
          customer_phone: `${countryCode} ${customerPhone.trim()}`,
          total_amount: calculatedTotal,
          subtotal,
          discount_amount: Math.min(discount, subtotal),
          coupon_code: appliedCoupon?.code || '',
          shipping_province: currentLocation('province')?.name,
          shipping_district: currentLocation('district')?.name,
          shipping_sector: currentLocation('sector')?.name,
          shipping_cell: currentLocation('cell')?.name,
          shipping_village: currentLocation('village')?.name,
          location_ids: Object.fromEntries(
            LOCATION_LEVELS.map(type => [type, Number(selectedLocations[type])])
          ),
          shipping_address: fullAddress,
          shipping_method: selectedDeliveryMethod?.name || 'Fee Delivery',
          delivery_method_id: selectedDeliveryMethod?.id ?? null,
          shipping_fee: shippingCost,
          payment_method: paymentMethod,
          payment_status: 'Pending',
          order_notes: orderNotes.trim(),
          items: cart.map(item => ({
            id: 0,
            order_id: 0,
            product_id: item.product_id,
            product_name: item.product.name,
            image: item.image,
            color: item.color,
            size: item.size,
            variant_name: item.variant_name,
            quantity: item.quantity,
            price: item.price,
          })),
        }),
      });

      if (!result.order?.order_number) {
        throw new Error('The order was submitted, but no order number was returned.');
      }

      clearCart();
      router.push(`/order-success/${result.order.order_number}`);
    } catch (error) {
      setErrorMsg(getErrorMessage(error, 'Could not place your order. Please try again.'));
    } finally {
      setSubmitting(false);
    }
  };

  const checkoutDisabled = storeOrderStatus === 'disable';
  const canSubmit = !checkoutDisabled && !submitting;

  return (
    <>
      <Header />

      <main className="container py-5">
        {settingsError && <div className="alert alert-danger mb-4">{settingsError}</div>}
        {checkoutDataError && <div className="alert alert-danger mb-4">{checkoutDataError}</div>}
        {errorMsg && <div className="alert alert-danger mb-4" role="alert">{errorMsg}</div>}
        {storeOrderStatus !== 'enable' && (
          <div className={`alert ${checkoutDisabled ? 'alert-danger' : 'alert-warning'} mb-4`} role="status">
            <i className={`fas ${checkoutDisabled ? 'fa-ban' : 'fa-clock'} me-2`}></i>
            <strong>Notice:</strong> {storeOrderMessage}
          </div>
        )}

        <div className="row g-4">
          <div className="col-lg-7">
            <form id="checkoutForm" onSubmit={handleSubmitOrder}>
              <section className="admin-card mb-4 checkout-card">
                <div className="admin-card-header p-3 border-bottom d-flex align-items-center">
                  <h2 className="admin-card-title fw-bold mb-0 checkout-card-title">
                    <i className="fas fa-user me-2" aria-hidden="true"></i>Customer Details
                  </h2>
                </div>
                <div className="p-4">
                  <div className="row g-3">
                    <div className="col-12 col-md-6">
                      <label className="form-label-custom" htmlFor="customerName">Full Name</label>
                      <input
                        id="customerName"
                        className="form-input"
                        type="text"
                        value={customerName}
                        onChange={event => setCustomerName(event.target.value)}
                        placeholder="Full Name"
                        autoComplete="name"
                        minLength={2}
                        required
                      />
                    </div>
                    <div className="col-12 col-md-6">
                      <label className="form-label-custom" htmlFor="customerEmail">Email</label>
                      <input
                        id="customerEmail"
                        className="form-input"
                        type="email"
                        value={customerEmail}
                        onChange={event => setCustomerEmail(event.target.value)}
                        placeholder="name@zora-shopping.com"
                        autoComplete="email"
                        required
                      />
                      <small className="d-block text-muted mt-1">
                        Please make sure this email address is valid and working so we can send you order updates.
                      </small>
                    </div>
                    <div className="col-12">
                      <label className="form-label-custom" htmlFor="customerPhone">Phone Number</label>
                      <div className="d-flex gap-2">
                        <select
                          id="countryCode"
                          className="form-input checkout-country-code"
                          value={countryCode}
                          onChange={event => setCountryCode(event.target.value)}
                          aria-label="Country calling code"
                        >
                          <option value="+250">RW (+250)</option>
                          <option value="+254">KE (+254)</option>
                          <option value="+255">TZ (+255)</option>
                          <option value="+256">UG (+256)</option>
                          <option value="+257">BI (+257)</option>
                          <option value="+243">CD (+243)</option>
                          <option value="+1">US (+1)</option>
                          <option value="+44">UK (+44)</option>
                          <option value="+33">FR (+33)</option>
                        </select>
                        <input
                          id="customerPhone"
                          className="form-input"
                          type="tel"
                          value={customerPhone}
                          onChange={event => setCustomerPhone(event.target.value.replace(/\D/g, '').slice(0, 15))}
                          placeholder="780000000"
                          inputMode="numeric"
                          autoComplete="tel-national"
                          pattern="[0-9]{8,15}"
                          title="Enter 8 to 15 digits without the country code."
                          required
                        />
                      </div>
                    </div>
                  </div>
                </div>
              </section>

              <section className="admin-card mb-4 checkout-card">
                <div className="admin-card-header p-3 border-bottom d-flex align-items-center">
                  <h2
                    className="admin-card-title fw-bold mb-0 checkout-card-title"
                    style={{ fontSize: '1.5rem', fontWeight: 800 }}
                  >
                    <i className="fas fa-map-marker-alt me-2" aria-hidden="true"></i>Delivery Location
                  </h2>
                </div>
                <div className="p-4">
                  <div className="row g-3">
                    {LOCATION_LEVELS.map((type, index) => (
                      <div className={type === 'village' ? 'col-12' : 'col-12 col-md-6'} key={type}>
                        <label className="form-label-custom" htmlFor={`location-${type}`}>
                          {LOCATION_LABELS[type]}
                        </label>
                        <select
                          id={`location-${type}`}
                          className="form-input"
                          value={selectedLocations[type]}
                          onChange={event => void handleLocationChange(type, event.target.value)}
                          disabled={index > 0 && !selectedLocations[LOCATION_LEVELS[index - 1]] || locationLoading}
                          required
                        >
                          <option value="">Select {LOCATION_LABELS[type].toLowerCase()}</option>
                          {locations[type].map(location => (
                            <option key={location.id} value={location.id}>{location.name}</option>
                          ))}
                        </select>
                      </div>
                    ))}
                  </div>
                  {locationLoading && <div className="small text-muted mt-3">Loading location options…</div>}
                  {locationError && <div className="small text-danger mt-3" role="alert">{locationError}</div>}
                </div>
              </section>

              {showDeliveryMethods && (
                <section className="admin-card mb-4 checkout-card">
                  <div className="admin-card-header p-3 border-bottom d-flex align-items-center">
                    <h2 className="admin-card-title fw-bold mb-0 checkout-card-title">
                      <i className="fas fa-truck me-2" aria-hidden="true"></i>Delivery Method
                    </h2>
                  </div>
                  <div className="p-4">
                    <div className="row g-3">
                      {deliveryMethods.map(method => (
                        <div className="col-12 col-md-6" key={method.id}>
                          <label className={`payment-option payment-method ${selectedDeliveryMethodId === String(method.id) ? 'selected' : ''}`}>
                            <input
                              className="custom-radio"
                              type="radio"
                              name="deliveryMethod"
                              value={method.id}
                              checked={selectedDeliveryMethodId === String(method.id)}
                              onChange={() => setSelectedDeliveryMethodId(String(method.id))}
                            />
                            <i
                              className={`fas ${method.name.toLowerCase().includes('express') ? 'fa-bolt' : 'fa-shipping-fast'} fs-5`}
                              aria-hidden="true"
                            ></i>
                            <span className="w-100">
                              <span className="d-block fw-bold">{method.name}</span>
                              <small className="text-muted">
                                {formatMoney(locationFee + Number(method.price || 0))}
                              </small>
                            </span>
                          </label>
                        </div>
                      ))}
                    </div>
                  </div>
                </section>
              )}

              <section className="admin-card mb-4 checkout-card">
                <div className="admin-card-header p-3 border-bottom d-flex align-items-center">
                  <h2 className="admin-card-title fw-bold mb-0 checkout-card-title">
                    <i className="fas fa-credit-card me-2" aria-hidden="true"></i>Payment Method
                  </h2>
                </div>
                <div className="p-4">
                  <div className="row g-3">
                    <div className="col-12 col-md-6">
                      <label className={`payment-option payment-method ${paymentMethod === 'Momo Pay' ? 'selected' : ''}`}>
                        <input
                          className="custom-radio"
                          type="radio"
                          name="paymentMethod"
                          value="Momo Pay"
                          checked={paymentMethod === 'Momo Pay'}
                          onChange={() => setPaymentMethod('Momo Pay')}
                        />
                        <i className="fas fa-mobile-alt fs-5" aria-hidden="true"></i>
                        <span className="w-100">
                          <span className="d-block fw-bold">Momo Pay</span>
                          <small className="d-block text-muted">*182*8*1*2121255*Amount#</small>
                          <small className="d-block fw-bold checkout-momo-name">Victor</small>
                        </span>
                      </label>
                    </div>
                    <div className="col-12 col-md-6">
                      <label className={`payment-option payment-method ${paymentMethod === 'Cash on Delivery' ? 'selected' : ''}`}>
                        <input
                          className="custom-radio"
                          type="radio"
                          name="paymentMethod"
                          value="Cash on Delivery"
                          checked={paymentMethod === 'Cash on Delivery'}
                          onChange={() => setPaymentMethod('Cash on Delivery')}
                        />
                        <i className="fas fa-money-bill-wave fs-5" aria-hidden="true"></i>
                        <span className="w-100">
                          <span className="d-block fw-bold">Cash on Delivery</span>
                          <small className="text-muted">Pay at door</small>
                        </span>
                      </label>
                    </div>
                  </div>
                </div>
              </section>

              <section className="admin-card mb-4 checkout-card">
                <div className="admin-card-header p-3 border-bottom d-flex align-items-center">
                  <h2 className="admin-card-title fw-bold mb-0 checkout-card-title">
                    <i className="fas fa-clipboard-list me-2" aria-hidden="true"></i>Order Notes (Optional)
                  </h2>
                </div>
                <div className="p-4">
                  <textarea
                    className="form-input"
                    rows={3}
                    value={orderNotes}
                    onChange={event => setOrderNotes(event.target.value)}
                    placeholder="Notes about your order, e.g. special notes for delivery."
                  />
                </div>
              </section>
            </form>
          </div>

          <aside className="col-lg-5">
            <div className="order-summary-card">
              <h4 className="fw-bold mb-4 checkout-summary-title">Order Summary</h4>

              <div className="cart-items-summary mb-4" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                {cart.map(item => (
                  <div key={item.cart_key} className="d-flex justify-content-between align-items-center mb-3 pb-3 border-bottom pe-2">
                    <div className="d-flex align-items-center gap-3 min-w-0">
                      <div
                        className="rounded d-flex align-items-center justify-content-center text-muted overflow-hidden"
                        style={{ width: '50px', height: '50px', flexShrink: 0, border: '1px solid var(--border)' }}
                      >
                        <img
                          src={`/uploads/${item.image}`}
                          alt={item.product.name}
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                          onError={event => {
                            event.currentTarget.src = '/uploads/default_product.jpg';
                          }}
                        />
                      </div>
                      <div className="min-w-0">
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
                    <div className="fw-bold text-nowrap ms-2" style={{ color: 'var(--accent)', fontSize: '0.92rem' }}>
                      {formatMoney(item.price * item.quantity)}
                    </div>
                  </div>
                ))}
              </div>

              <div className="mb-4 pb-4 border-bottom">
                <label className="form-label-custom" htmlFor="couponCode">Promo Code</label>
                <div className="d-flex gap-2">
                  <input
                    id="couponCode"
                    className="form-input mb-0"
                    type="text"
                    value={couponCode || appliedCoupon?.code || ''}
                    onChange={event => setCouponCode(event.target.value.toUpperCase())}
                    placeholder="Enter coupon code"
                    autoCapitalize="characters"
                    disabled={applyingCoupon}
                  />
                  {appliedCoupon ? (
                    <button
                      type="button"
                      className="btn btn-outline-secondary px-3"
                      onClick={() => {
                        removeCoupon();
                        setCouponCode('');
                        setCouponMessage('');
                        setCouponMessageType('');
                      }}
                    >
                      Remove
                    </button>
                  ) : (
                    <button
                      type="button"
                      className="btn btn-dark px-4"
                      onClick={() => void handleApplyCoupon()}
                      disabled={applyingCoupon}
                    >
                      {applyingCoupon ? 'Checking…' : 'Apply'}
                    </button>
                  )}
                </div>
                {(couponMessage || appliedCoupon) && (
                  <div className={`mt-2 small ${couponMessageType === 'error' ? 'text-danger' : 'text-success'}`} role="status">
                    {couponMessage || `${appliedCoupon?.code} applied.`}
                  </div>
                )}
              </div>

              <div className="order-row">
                <span className="text-muted">Subtotal</span>
                <span className="fw-bold" style={{ color: 'var(--text)' }}>{formatMoney(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="order-row">
                  <span className="text-muted">
                    Discount{appliedCoupon ? ` (${appliedCoupon.code})` : ''}
                  </span>
                  <span className="fw-bold text-success">-{formatMoney(Math.min(discount, subtotal))}</span>
                </div>
              )}
              <div className="order-row">
                <span className="text-muted">Delivery Fee</span>
                <span className="fw-bold" style={{ color: 'var(--accent)' }}>
                  {isAddressComplete ? formatMoney(shippingCost) : 'Select village'}
                </span>
              </div>
              <div className="order-row total">
                <span>Total</span>
                <span>{formatMoney(calculatedTotal)}</span>
              </div>

              <button
                type="submit"
                form="checkoutForm"
                disabled={!canSubmit}
                className="btn-hero w-100 mt-4 py-3 fw-bold border-0 d-flex align-items-center justify-content-center gap-2"
                style={{ opacity: canSubmit ? 1 : 0.65 }}
              >
                {submitting ? (
                  <>
                    <span className="spinner-border spinner-border-sm" aria-hidden="true"></span> Processing…
                  </>
                ) : checkoutDisabled ? 'Ordering Unavailable' : 'Place Order'}
              </button>

            </div>
          </aside>
        </div>
      </main>

      <Footer />
    </>
  );
}
