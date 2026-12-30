'use client';

import React, { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Header } from '@/components/layout/Header';
import { Footer } from '@/components/layout/Footer';
import { useCart } from '@/context/CartContext';
import { useAuth } from '@/context/AuthContext';
import { useLanguage } from '@/context/LanguageContext';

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
  const raw = await response.text();
  let payload: ({ status?: string; message?: string } & T) | null = null;
  try {
    payload = raw ? JSON.parse(raw) : null;
  } catch {
    throw new Error(response.ok ? 'Invalid server response.' : `Server error (${response.status}).`);
  }

  if (!response.ok || !payload || payload.status === 'error') {
    throw new Error(payload?.message || 'The request could not be completed.');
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

function splitColorAndSize(color?: string, size?: string) {
  let displayColor = (color || '').trim();
  let displaySize = (size || '').trim();
  if (!displaySize && displayColor) {
    if (displayColor.includes(' / ')) {
      const [c, s] = displayColor.split(' / ', 2);
      displayColor = c.trim();
      displaySize = s.trim();
    } else if (displayColor.includes(' - ')) {
      const [c, s] = displayColor.split(' - ', 2);
      displayColor = c.trim();
      displaySize = s.trim();
    }
  }
  return { displayColor, displaySize };
}

export default function CheckoutPage() {
  const router = useRouter();
  const { t } = useLanguage();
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
  const isGuest = !user;

  const [customerName, setCustomerName] = useState(user ? `${user.first_name} ${user.last_name}`.trim() : '');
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
  const [orderPlaced, setOrderPlaced] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [touchedFields, setTouchedFields] = useState<Record<string, boolean>>({});
  const [showValidationAlert, setShowValidationAlert] = useState(false);
  const locationRequestId = useRef(0);
  const orderPlacedRef = useRef(false);

  useEffect(() => {
    if (!user) return;
    setCustomerName(`${user.first_name} ${user.last_name}`.trim());
    setCustomerEmail(user.email || '');
    setCustomerPhone(current => current || phoneDigits(user.phone));
  }, [user]);

  useEffect(() => {
    if (isReady && cart.length === 0 && !orderPlacedRef.current && !orderPlaced) {
      router.replace('/shop?error=Your+cart+is+empty.');
    }
  }, [cart.length, isReady, orderPlaced, router]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    const loadCheckoutData = async () => {
      const [settingsResult, methodsResult, provincesResult] = await Promise.allSettled([
        requestJson<{ settings: StoreSettings }>('/api/settings', { signal: controller.signal }),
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
        const activeMethods = (methodsResult.value.methods || []).filter(method => method.is_active);
        setDeliveryMethods(activeMethods);
        setSelectedDeliveryMethodId(activeMethods[0] ? String(activeMethods[0].id) : '');
      }

      if (provincesResult.status === 'fulfilled') {
        setLocations(current => ({ ...current, province: provincesResult.value.data || [] }));
      } else {
        setCheckoutDataError(getErrorMessage(provincesResult.reason, 'Could not load delivery locations.'));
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

  const isVillageSelected = Boolean(selectedLocations.village);
  const isAddressComplete = LOCATION_LEVELS.every(type => Boolean(selectedLocations[type]));
  const locationFee = [...LOCATION_LEVELS]
    .reverse()
    .map(type => currentLocation(type))
    .find(location => location && location.delivery_fee > 0)?.delivery_fee || 0;
  const showDeliveryMethods = deliveryMethods.length > 0 && (locationFee > 0 || isVillageSelected);
  const shippingCost = isVillageSelected
    ? locationFee + Number(selectedDeliveryMethod?.price || 0)
    : 0;
  const calculatedTotal = Math.max(0, subtotal - discount) + shippingCost;

  const validateSingle = (name: string, value: string): string => {
    const trimmed = value.trim();
    if (name === 'shipping_name') {
      if (!trimmed || trimmed.length < 2) return 'Please enter your full name (at least 2 characters).';
      return '';
    }
    if (name === 'guest_email') {
      if (!trimmed || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed)) return 'Please enter a valid email address.';
      return '';
    }
    if (name === 'shipping_phone') {
      if (!trimmed) return 'Phone number is required.';
      if (!/^\d{8,15}$/.test(trimmed)) return 'Enter a valid phone number (8 to 15 digits, numbers only).';
      return '';
    }
    if (name.startsWith('sel_')) {
      const level = name.slice(4) as LocationType;
      if (!trimmed) return `Please select your ${LOCATION_LABELS[level]?.toLowerCase() || 'location'}.`;
      return '';
    }
    return '';
  };

  const setFieldValidity = (name: string, value: string, markTouched = true) => {
    const msg = validateSingle(name, value);
    if (markTouched) setTouchedFields(prev => ({ ...prev, [name]: true }));
    setFieldErrors(prev => {
      const next = { ...prev };
      if (msg) next[name] = msg;
      else delete next[name];
      return next;
    });
    return !msg;
  };

  const fieldClass = (name: string, base: string, value: string) => {
    if (fieldErrors[name]) return `${base} is-invalid`;
    if (touchedFields[name] && value.trim() !== '') return `${base} is-valid`;
    return base;
  };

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
    setFieldValidity(`sel_${type}`, value, Boolean(value));
    LOCATION_LEVELS.slice(levelIndex + 1).forEach(child => {
      setFieldErrors(prev => {
        const next = { ...prev };
        delete next[`sel_${child}`];
        return next;
      });
      setTouchedFields(prev => {
        const next = { ...prev };
        delete next[`sel_${child}`];
        return next;
      });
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
        setLocations(current => ({ ...current, [childType]: result.data || [] }));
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
      setCouponMessage('Please enter a code.');
      setCouponMessageType('error');
      return;
    }

    setApplyingCoupon(true);
    setCouponMessage('Checking...');
    setCouponMessageType('');

    const result = await applyCouponCode(code, customerEmail);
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

    const nextErrors: Record<string, string> = {};
    const nextTouched: Record<string, boolean> = {};
    const checks: Array<[string, string, string]> = [
      ['shipping_name', customerName, 'shipping_name'],
      ['guest_email', customerEmail, 'guest_email'],
      ['shipping_phone', customerPhone, 'shipping_phone'],
      ['sel_province', selectedLocations.province, 'location-province'],
      ['sel_district', selectedLocations.district, 'location-district'],
      ['sel_sector', selectedLocations.sector, 'location-sector'],
      ['sel_cell', selectedLocations.cell, 'location-cell'],
      ['sel_village', selectedLocations.village, 'location-village'],
    ];

    let firstInvalidId: string | null = null;
    for (const [key, val, domId] of checks) {
      nextTouched[key] = true;
      const err = validateSingle(key, val);
      if (err) {
        nextErrors[key] = err;
        if (!firstInvalidId) firstInvalidId = domId;
      }
    }

    setTouchedFields(prev => ({ ...prev, ...nextTouched }));
    setFieldErrors(nextErrors);

    if (firstInvalidId) {
      setShowValidationAlert(true);
      const el = document.getElementById(firstInvalidId);
      if (el) {
        el.scrollIntoView({ behavior: 'smooth', block: 'center' });
        window.setTimeout(() => el.focus(), 300);
      }
      return;
    }

    setShowValidationAlert(false);

    if (!settingsLoaded || settingsError) {
      setErrorMsg(settingsError || 'Store checkout settings are still loading.');
      return;
    }
    if (storeOrderStatus === 'disable') {
      setErrorMsg(storeOrderMessage);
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

      orderPlacedRef.current = true;
      setOrderPlaced(true);
      clearCart();
      router.replace(`/order-success/${encodeURIComponent(result.order.order_number)}`);
    } catch (error) {
      setErrorMsg(getErrorMessage(error, 'Could not place your order. Please try again.'));
    } finally {
      if (!orderPlacedRef.current) {
        setSubmitting(false);
      }
    }
  };

  const checkoutDisabled = storeOrderStatus === 'disable';

  return (
    <>
      <Header />

      <div className="container py-5">
        <style>{`
          .form-input.is-invalid, .form-select-custom.is-invalid {
            border-color: #ef4444 !important;
            background-color: rgba(239, 68, 68, 0.03) !important;
            box-shadow: 0 0 0 3px rgba(239, 68, 68, 0.15) !important;
            animation: checkoutShake 0.35s ease-in-out;
          }
          .form-input.is-valid, .form-select-custom.is-valid {
            border-color: #10b981 !important;
            box-shadow: 0 0 0 2px rgba(16, 185, 129, 0.15) !important;
          }
          @keyframes checkoutShake {
            0%, 100% { transform: translateX(0); }
            20% { transform: translateX(-4px); }
            40% { transform: translateX(4px); }
            60% { transform: translateX(-2px); }
            80% { transform: translateX(2px); }
          }
          .checkout-feedback {
            display: none;
            align-items: center;
            gap: 5px;
            font-size: 0.8rem;
            font-weight: 500;
            color: #dc2626;
            margin-top: 6px;
            animation: feedbackFadeIn 0.2s ease-out;
          }
          .checkout-feedback.show {
            display: flex;
          }
          @keyframes feedbackFadeIn {
            from { opacity: 0; transform: translateY(-4px); }
            to { opacity: 1; transform: translateY(0); }
          }
          .location-gradient-text {
            background: linear-gradient(90deg, var(--primary) 0%, rgba(139, 92, 246, 0.8) 100%);
            -webkit-background-clip: text;
            -webkit-text-fill-color: transparent;
            opacity: 0.95;
          }
          .payment-method .check-icon {
            display: none;
            color: var(--accent);
          }
          .payment-method.selected .check-icon {
            display: block;
          }
          .payment-method.selected {
            border-color: var(--accent) !important;
            background: rgba(37, 99, 235, 0.06) !important;
          }
        `}</style>

        {settingsError && <div className="alert alert-danger mb-4">{settingsError}</div>}
        {checkoutDataError && <div className="alert alert-danger mb-4">{checkoutDataError}</div>}
        {errorMsg && <div className="alert alert-danger mb-4" role="alert">{errorMsg}</div>}

        {storeOrderStatus !== 'enable' && (
          <div
            className={`alert ${checkoutDisabled ? 'alert-danger' : 'alert-warning'} d-flex align-items-center mb-4 border-0 shadow-sm`}
            role="alert"
          >
            <i className={`fas ${checkoutDisabled ? 'fa-ban' : 'fa-clock'} fs-4 me-3`}></i>
            <div>
              <strong>{t('notice')}</strong> {storeOrderMessage}
            </div>
          </div>
        )}

        <div className="row g-4">
          {/* LEFT COLUMN: CHECKOUT FORM (1:1 from legacy-php-new/checkout.php) */}
          <div className="col-lg-7">
            <form id="checkoutForm" onSubmit={handleSubmitOrder} noValidate>
              {/* Custom Validation Alert */}
              {showValidationAlert && (
                <div
                  id="checkoutFormValidationAlert"
                  className="alert alert-danger d-flex align-items-center mb-4 py-3 px-4 border-0 shadow-sm"
                  style={{
                    borderRadius: '12px',
                    background: 'rgba(239, 68, 68, 0.1)',
                    borderLeft: '4px solid #ef4444',
                    color: '#b91c1c',
                  }}
                >
                  <i className="fas fa-exclamation-triangle fs-5 me-3 text-danger"></i>
                  <div>Please correct the highlighted fields before completing your order.</div>
                </div>
              )}

              {/* Customer Details */}
              <div className="admin-card mb-4">
                <div className="admin-card-header">
                  <span className="admin-card-title">
                    <i className="fas fa-user me-2" style={{ color: 'var(--accent)' }}></i>
                    {t('customer_details')}
                  </span>
                </div>
                <div className="p-4">
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label className="form-label-custom" htmlFor="shipping_name">{t('full_name')}</label>
                      <input
                        id="shipping_name"
                        className={fieldClass('shipping_name', 'form-input', customerName)}
                        style={!isGuest ? { background: 'var(--bg3)' } : undefined}
                        type="text"
                        value={customerName}
                        readOnly={!isGuest}
                        onChange={e => {
                          setCustomerName(e.target.value);
                          if (fieldErrors.shipping_name) setFieldValidity('shipping_name', e.target.value);
                        }}
                        onBlur={() => {
                          if (customerName.trim() !== '') setFieldValidity('shipping_name', customerName);
                        }}
                        placeholder={t('full_name')}
                      />
                      <div className={`checkout-feedback${fieldErrors.shipping_name ? ' show' : ''}`}>
                        <i className="fas fa-exclamation-circle"></i>
                        <span>{fieldErrors.shipping_name || 'Please enter your full name.'}</span>
                      </div>
                    </div>

                    <div className="col-md-6">
                      <label className="form-label-custom" htmlFor="guest_email">{t('email')}</label>
                      <input
                        id="guest_email"
                        className={fieldClass('guest_email', 'form-input', customerEmail)}
                        style={!isGuest ? { background: 'var(--bg3)' } : undefined}
                        type="email"
                        value={customerEmail}
                        readOnly={!isGuest}
                        onChange={e => {
                          setCustomerEmail(e.target.value);
                          if (fieldErrors.guest_email) setFieldValidity('guest_email', e.target.value);
                        }}
                        onBlur={() => {
                          if (customerEmail.trim() !== '') setFieldValidity('guest_email', customerEmail);
                        }}
                        placeholder="name@zora-shopping.com"
                      />
                      <div className={`checkout-feedback${fieldErrors.guest_email ? ' show' : ''}`}>
                        <i className="fas fa-exclamation-circle"></i>
                        <span>{fieldErrors.guest_email || 'Please enter a valid email address.'}</span>
                      </div>
                      <small className="d-block text-muted mt-1">
                        {t('checkout_email_reminder') || 'Please make sure this email address is valid and working so we can send you order updates.'}
                      </small>
                    </div>

                    <div className="col-12">
                      <label className="form-label mb-2 fw-medium text-muted-custom" htmlFor="shipping_phone">
                        {t('phone_number')}
                      </label>
                      <div className="d-flex align-items-center gap-2">
                        <select
                          id="country_code"
                          className="form-select form-input"
                          style={{ width: 'auto', minWidth: '126px', background: 'var(--bg3)', fontWeight: 'bold' }}
                          value={countryCode}
                          onChange={e => setCountryCode(e.target.value)}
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
                          id="shipping_phone"
                          className={fieldClass('shipping_phone', 'form-input', customerPhone)}
                          type="text"
                          inputMode="numeric"
                          value={customerPhone}
                          onChange={e => {
                            const digits = e.target.value.replace(/\D/g, '').slice(0, 15);
                            setCustomerPhone(digits);
                            if (fieldErrors.shipping_phone) setFieldValidity('shipping_phone', digits);
                          }}
                          onBlur={() => {
                            if (customerPhone.trim() !== '') setFieldValidity('shipping_phone', customerPhone);
                          }}
                          placeholder="780000000"
                          title="Enter a valid phone number without the country code"
                        />
                      </div>
                      <div className={`checkout-feedback${fieldErrors.shipping_phone ? ' show' : ''}`}>
                        <i className="fas fa-exclamation-circle"></i>
                        <span>{fieldErrors.shipping_phone || 'Please enter a valid phone number (8 to 15 digits).'}</span>
                      </div>
                    </div>
                  </div>
                </div>
              </div>

              {/* Delivery Location */}
              <div className="admin-card mb-4">
                <div className="admin-card-header">
                  <span
                    className="admin-card-title location-gradient-text"
                    style={{ fontSize: '1.5rem', fontFamily: "'Playfair Display', serif", fontWeight: 800 }}
                  >
                    <i className="fas fa-map-marker-alt me-2" style={{ WebkitTextFillColor: 'var(--primary)' }}></i>
                    {t('delivery_location')}
                  </span>
                </div>
                <div className="p-4">
                  <div className="row g-3">
                    {LOCATION_LEVELS.map((type, index) => (
                      <div className={type === 'village' ? 'col-12' : 'col-md-6'} key={type}>
                        <label className="form-label-custom" htmlFor={`location-${type}`}>
                          {t(type)}
                        </label>
                        <select
                          id={`location-${type}`}
                          className={fieldClass(`sel_${type}`, 'form-select-custom', selectedLocations[type])}
                          value={selectedLocations[type]}
                          onChange={e => void handleLocationChange(type, e.target.value)}
                          disabled={(index > 0 && !selectedLocations[LOCATION_LEVELS[index - 1]]) || locationLoading}
                        >
                          <option value="">{t(`select_${type}`)}</option>
                          {locations[type].map(location => (
                            <option key={location.id} value={location.id}>{location.name}</option>
                          ))}
                        </select>
                        <div className={`checkout-feedback${fieldErrors[`sel_${type}`] ? ' show' : ''}`}>
                          <i className="fas fa-exclamation-circle"></i>
                          <span>{fieldErrors[`sel_${type}`] || `Please select a ${LOCATION_LABELS[type].toLowerCase()}.`}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                  {locationLoading && <div className="small text-muted mt-3">Loading location options…</div>}
                  {locationError && <div className="small text-danger mt-3" role="alert">{locationError}</div>}
                </div>
              </div>

              {/* Delivery Method */}
              {showDeliveryMethods && (
                <div className="admin-card mb-4">
                  <div className="admin-card-header">
                    <span className="admin-card-title">
                      <i className="fas fa-truck me-2" style={{ color: 'var(--accent)' }}></i>
                      {t('delivery_method') || 'Delivery Method'}
                    </span>
                  </div>
                  <div className="p-4">
                    <div className="row g-3">
                      {deliveryMethods.map(method => {
                        const isSelected = selectedDeliveryMethodId === String(method.id);
                        const isExpress = method.name.toLowerCase().includes('express');
                        return (
                          <div className="col-md-6" key={method.id}>
                            <label
                              className={`payment-option payment-method${isSelected ? ' selected' : ''}`}
                              onClick={() => setSelectedDeliveryMethodId(String(method.id))}
                            >
                              <input
                                type="radio"
                                name="delivery_method_id"
                                value={method.id}
                                checked={isSelected}
                                onChange={() => setSelectedDeliveryMethodId(String(method.id))}
                                style={{ display: 'none' }}
                              />
                              <div className="d-flex align-items-center gap-3 w-100">
                                <i
                                  className={`fas ${isExpress ? 'fa-bolt' : 'fa-shipping-fast'} fs-4`}
                                  style={{ color: isSelected ? 'var(--accent)' : 'var(--text3)' }}
                                ></i>
                                <div>
                                  <div className="fw-bold mb-1" style={{ color: 'var(--primary)', lineHeight: 1 }}>
                                    {method.name}
                                  </div>
                                  <small className="text-muted" style={{ fontSize: '0.75rem' }}>
                                    {isAddressComplete
                                      ? formatMoney(locationFee + Number(method.price || 0))
                                      : t('select_location_first')}
                                  </small>
                                </div>
                              </div>
                              <i className="fas fa-check-circle check-icon ms-auto"></i>
                            </label>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              )}

              {/* Payment Method */}
              <div className="admin-card mb-4">
                <div className="admin-card-header">
                  <span className="admin-card-title">
                    <i className="fas fa-credit-card me-2" style={{ color: 'var(--accent)' }}></i>
                    {t('payment_method') || 'Payment Method'}
                  </span>
                </div>
                <div className="p-4">
                  <div className="row g-3">
                    <div className="col-md-6">
                      <label
                        className={`payment-option payment-method${paymentMethod === 'Momo Pay' ? ' selected' : ''}`}
                        onClick={() => setPaymentMethod('Momo Pay')}
                      >
                        <input
                          type="radio"
                          name="payment_method"
                          value="Momo Pay"
                          checked={paymentMethod === 'Momo Pay'}
                          onChange={() => setPaymentMethod('Momo Pay')}
                          style={{ display: 'none' }}
                        />
                        <div className="d-flex align-items-center gap-3 w-100">
                          <i
                            className="fas fa-mobile-alt fs-4"
                            style={{ color: paymentMethod === 'Momo Pay' ? 'var(--accent)' : 'var(--text3)' }}
                          ></i>
                          <div>
                            <div className="fw-bold mb-1" style={{ color: 'var(--primary)', lineHeight: 1 }}>
                              Momo Pay
                            </div>
                            <small className="text-muted d-block" style={{ fontSize: '0.75rem' }}>
                              *182*8*1*2121255*Amount#
                            </small>
                            <small className="d-block fw-bold mt-1" style={{ fontSize: '0.75rem', color: 'var(--accent)' }}>
                              Victor
                            </small>
                          </div>
                        </div>
                        <i className="fas fa-check-circle check-icon ms-auto"></i>
                      </label>
                    </div>

                    <div className="col-md-6">
                      <label
                        className={`payment-option payment-method${paymentMethod === 'Cash on Delivery' ? ' selected' : ''}`}
                        onClick={() => setPaymentMethod('Cash on Delivery')}
                      >
                        <input
                          type="radio"
                          name="payment_method"
                          value="Cash on Delivery"
                          checked={paymentMethod === 'Cash on Delivery'}
                          onChange={() => setPaymentMethod('Cash on Delivery')}
                          style={{ display: 'none' }}
                        />
                        <div className="d-flex align-items-center gap-3 w-100">
                          <i
                            className="fas fa-money-bill-wave fs-4"
                            style={{ color: paymentMethod === 'Cash on Delivery' ? 'var(--accent)' : 'var(--text3)' }}
                          ></i>
                          <div>
                            <div className="fw-bold mb-1" style={{ color: 'var(--primary)', lineHeight: 1 }}>
                              {t('cash_on_delivery') || 'Cash on Delivery'}
                            </div>
                            <small className="text-muted" style={{ fontSize: '0.75rem' }}>
                              {t('pay_at_door') || 'Pay at door'}
                            </small>
                          </div>
                        </div>
                        <i className="fas fa-check-circle check-icon ms-auto"></i>
                      </label>
                    </div>
                  </div>
                </div>
              </div>

              {/* Order Notes */}
              <div className="admin-card mb-4">
                <div className="admin-card-header">
                  <span className="admin-card-title">
                    <i className="fas fa-clipboard-list me-2" style={{ color: 'var(--accent)' }}></i>
                    {t('order_notes') || 'Order Notes (Optional)'}
                  </span>
                </div>
                <div className="p-4">
                  <textarea
                    className="form-input"
                    name="order_notes"
                    rows={3}
                    value={orderNotes}
                    onChange={e => setOrderNotes(e.target.value)}
                    placeholder={t('order_notes_placeholder') || 'Notes about your order, e.g. special notes for delivery.'}
                  />
                </div>
              </div>
            </form>
          </div>

          {/* RIGHT COLUMN: ORDER SUMMARY (1:1 from legacy-php-new/checkout.php) */}
          <div className="col-lg-5">
            <div className="order-summary-card position-sticky" style={{ top: '96px' }}>
              <h4 className="fw-bold mb-4" style={{ fontFamily: "'Playfair Display', serif", color: 'var(--primary)' }}>
                {t('order_summary') || 'Order Summary'}
              </h4>

              <div className="cart-items-summary mb-4" style={{ maxHeight: '300px', overflowY: 'auto' }}>
                {cart.map(item => {
                  const { displayColor, displaySize } = splitColorAndSize(item.color, item.size);
                  const displayName = item.variant_name || item.product.name;
                  return (
                    <div key={item.cart_key} className="d-flex justify-content-between align-items-center mb-3 pb-3 border-bottom pe-2">
                      <div className="d-flex align-items-center gap-3 min-w-0">
                        <div
                          className="bg-light rounded d-flex align-items-center justify-content-center text-muted overflow-hidden"
                          style={{ width: '50px', height: '50px', flexShrink: 0 }}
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
                        <div className="min-w-0">
                          <div className="fw-bold" style={{ fontSize: '0.9rem', color: 'var(--text)' }}>
                            {displayName}
                          </div>
                          <div className="text-muted d-flex flex-wrap align-items-center gap-1 mt-1" style={{ fontSize: '0.8rem' }}>
                            <span>{t('qty')} <strong>{item.quantity}</strong></span>
                            {displayColor && (
                              <span
                                className="badge py-1 px-2 rounded-pill"
                                style={{ background: 'var(--bg3)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '0.72rem' }}
                              >
                                <i className="fas fa-palette text-accent me-1"></i>Color: <strong>{displayColor}</strong>
                              </span>
                            )}
                            {displaySize && (
                              <span
                                className="badge py-1 px-2 rounded-pill"
                                style={{ background: 'var(--bg3)', color: 'var(--text)', border: '1px solid var(--border)', fontSize: '0.72rem' }}
                              >
                                <i className="fas fa-ruler text-accent me-1"></i>Size: <strong>{displaySize}</strong>
                              </span>
                            )}
                          </div>
                        </div>
                      </div>
                      <div className="fw-bold text-accent" style={{ whiteSpace: 'nowrap' }}>
                        {formatMoney(item.price * item.quantity)}
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Promo Code Section */}
              <div className="mb-4 pb-4 border-bottom">
                <label className="form-label-custom" htmlFor="promoCodeInput">
                  {t('promo_code') || 'Promo Code'}
                </label>
                <div className="d-flex gap-2">
                  <input
                    type="text"
                    id="promoCodeInput"
                    className="form-input mb-0"
                    placeholder={t('enter_coupon_code') || 'Enter coupon code'}
                    style={{ textTransform: 'uppercase' }}
                    value={couponCode || appliedCoupon?.code || ''}
                    onChange={e => setCouponCode(e.target.value.toUpperCase())}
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
                      {applyingCoupon ? 'Checking...' : (t('apply') || 'Apply')}
                    </button>
                  )}
                </div>
                {(couponMessage || appliedCoupon) && (
                  <div className={`mt-2 small ${couponMessageType === 'error' ? 'text-danger' : 'text-success'}`}>
                    {couponMessage || `${appliedCoupon?.code} applied.`}
                  </div>
                )}
              </div>

              <div className="order-row">
                <span className="text-muted">{t('subtotal') || 'Subtotal'}</span>
                <span className="fw-bold" style={{ color: 'var(--text)' }}>{formatMoney(subtotal)}</span>
              </div>
              {discount > 0 && (
                <div className="order-row">
                  <span className="text-muted">
                    Discount {appliedCoupon ? `(${appliedCoupon.code})` : ''}
                  </span>
                  <span className="fw-bold text-success">-{formatMoney(Math.min(discount, subtotal))}</span>
                </div>
              )}
              <div className="order-row">
                <span className="text-muted">{t('shipping') || 'Delivery Fee'}</span>
                <span className="fw-bold text-primary">
                  {isVillageSelected ? formatMoney(shippingCost) : (t('select_village') || 'Select village')}
                </span>
              </div>
              <div className="order-row mt-3 pt-3 border-top d-flex justify-content-between align-items-center">
                <span style={{ fontSize: '1.1rem', color: 'var(--text)', fontWeight: 600 }}>
                  {t('total') || 'Total'}
                </span>
                <span
                  className="fs-4"
                  style={{ color: 'var(--accent)', fontFamily: "'Playfair Display', serif", fontWeight: 700 }}
                >
                  {formatMoney(calculatedTotal)}
                </span>
              </div>

              {checkoutDisabled ? (
                <button
                  type="button"
                  disabled
                  className="btn btn-secondary w-100 mt-4 py-3 border-0"
                  style={{ fontWeight: 600, cursor: 'not-allowed' }}
                >
                  {t('checkout_disabled') || 'Ordering Unavailable'}
                </button>
              ) : (
                <button
                  type="submit"
                  form="checkoutForm"
                  disabled={submitting}
                  className="btn-hero w-100 mt-4"
                  style={{ opacity: submitting ? 0.7 : 1, pointerEvents: submitting ? 'none' : 'auto' }}
                >
                  {submitting ? 'Processing Order...' : (t('place_order') || 'Place Order')}
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      <Footer />
    </>
  );
}
