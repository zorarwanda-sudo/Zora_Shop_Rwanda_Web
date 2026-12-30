'use client';

import React, { createContext, useContext, useState, useEffect, useMemo } from 'react';
import { CartItem, Product, Coupon } from '@/types';
import { useAuth } from './AuthContext';

interface CartContextType {
  cart: CartItem[];
  addToCart: (product: Product, quantity?: number, color?: string, size?: string, price?: number, image?: string, variantName?: string) => void;
  removeFromCart: (cartKey: string) => void;
  updateQuantity: (cartKey: string, quantity: number) => void;
  clearCart: () => void;
  appliedCoupon: Coupon | null;
  discount: number;
  subtotal: number;
  total: number;
  itemCount: number;
  isReady: boolean;
  applyCouponCode: (code: string, emailOverride?: string) => Promise<{ success: boolean; message: string }>;
  removeCoupon: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

function computeCouponDiscount(coupon: Coupon | null, cart: CartItem[], subtotal: number): number {
  if (!coupon || cart.length === 0 || subtotal <= 0) return 0;
  if (coupon.expiry_date) {
    const exp = Date.parse(coupon.expiry_date);
    if (!Number.isNaN(exp) && exp <= Date.now()) return 0;
  }
  const eligibleSubtotal = coupon.product_id
    ? cart
        .filter(item => Number(item.product_id) === Number(coupon.product_id))
        .reduce((sum, item) => sum + item.price * item.quantity, 0)
    : subtotal;
  if (eligibleSubtotal <= 0) return 0;
  if (coupon.discount_type === 'percentage') {
    const pct = Math.min(100, Math.max(0, Number(coupon.discount_value || 0)));
    return Math.round((eligibleSubtotal * pct) / 100);
  }
  return Math.min(eligibleSubtotal, Math.max(0, Math.round(Number(coupon.discount_value || 0))));
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [cart, setCart] = useState<CartItem[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const savedCart = localStorage.getItem('zora_cart');
      if (savedCart) setCart(JSON.parse(savedCart));
      const savedCoupon = localStorage.getItem('zora_coupon');
      if (savedCoupon) {
        const parsed = JSON.parse(savedCoupon) as Coupon;
        if (parsed?.code && (!parsed.expiry_date || Date.parse(parsed.expiry_date) > Date.now())) {
          setAppliedCoupon(parsed);
        } else {
          localStorage.removeItem('zora_coupon');
        }
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  useEffect(() => {
    if (!mounted) return;
    localStorage.setItem('zora_cart', JSON.stringify(cart));
  }, [cart, mounted]);

  useEffect(() => {
    if (!mounted) return;
    if (appliedCoupon) {
      localStorage.setItem('zora_coupon', JSON.stringify(appliedCoupon));
    } else {
      localStorage.removeItem('zora_coupon');
    }
  }, [appliedCoupon, mounted]);

  const subtotal = useMemo(
    () => cart.reduce((acc, item) => acc + item.price * item.quantity, 0),
    [cart]
  );

  // Always recalculate coupon discount live when cart quantities, items, or subtotal change
  const discount = useMemo(
    () => computeCouponDiscount(appliedCoupon, cart, subtotal),
    [appliedCoupon, cart, subtotal]
  );

  const total = Math.max(0, subtotal - discount);
  const itemCount = useMemo(
    () => cart.reduce((acc, item) => acc + item.quantity, 0),
    [cart]
  );

  const addToCart = (
    product: Product,
    quantity: number = 1,
    color?: string,
    size?: string,
    priceOverride?: number,
    imageOverride?: string,
    variantName?: string
  ) => {
    const expMs = product.discount_expiry && !product.discount_expiry.startsWith('0000-00-00')
      ? Date.parse(product.discount_expiry)
      : Number.NaN;
    const discountActive = Boolean(
      product.discount_price && product.discount_price > 0 && (Number.isNaN(expMs) || expMs > Date.now())
    );
    const finalPrice = priceOverride ?? (discountActive ? product.discount_price! : product.price);
    const finalImage = imageOverride ?? product.image;
    const cartKey = `${product.id}${variantName ? `_${variantName}` : ''}${color ? `_${color}` : ''}${size ? `_${size}` : ''}`;

    setCart(prev => {
      const existingIdx = prev.findIndex(item => item.cart_key === cartKey);
      if (existingIdx > -1) {
        const updated = [...prev];
        updated[existingIdx] = { ...updated[existingIdx], quantity: updated[existingIdx].quantity + quantity };
        return updated;
      }
      return [
        ...prev,
        {
          cart_key: cartKey,
          product_id: product.id,
          product,
          quantity,
          color,
          size,
          variant_name: variantName,
          price: finalPrice,
          image: finalImage,
        },
      ];
    });
  };

  const removeFromCart = (cartKey: string) => {
    setCart(prev => prev.filter(item => item.cart_key !== cartKey));
  };

  const updateQuantity = (cartKey: string, quantity: number) => {
    if (quantity <= 0) {
      removeFromCart(cartKey);
      return;
    }
    setCart(prev =>
      prev.map(item => (item.cart_key === cartKey ? { ...item, quantity } : item))
    );
  };

  const clearCart = () => {
    setCart([]);
    setAppliedCoupon(null);
  };

  const applyCouponCode = async (code: string, emailOverride?: string): Promise<{ success: boolean; message: string }> => {
    const trimmed = code.trim().toUpperCase();
    if (!trimmed) {
      return { success: false, message: 'Please enter a promo code.' };
    }
    try {
      const productSubtotals = cart.reduce<Record<number, number>>((totals, item) => {
        totals[item.product_id] = (totals[item.product_id] || 0) + item.price * item.quantity;
        return totals;
      }, {});
      const params = new URLSearchParams({
        code: trimmed,
        subtotal: String(subtotal),
        product_subtotals: JSON.stringify(productSubtotals),
      });
      const checkEmail = (emailOverride ?? user?.email ?? '').trim();
      if (checkEmail) {
        params.set('email', checkEmail);
      }
      const res = await fetch(`/api/coupons?${params.toString()}`, { cache: 'no-store' });
      const data = await res.json();
      if (!res.ok || data.status === 'error') {
        throw new Error(data.message || 'Failed to apply coupon.');
      }
      if (data.valid) {
        const meta = data.coupon;
        setAppliedCoupon({
          id: meta?.id ?? 0,
          product_id: meta?.product_id ?? null,
          code: (meta?.code || trimmed).toUpperCase(),
          discount_type: meta?.discount_type === 'fixed' ? 'fixed' : meta?.discount_type === 'percentage' ? 'percentage' : 'fixed',
          discount_value: meta?.discount_value !== undefined ? Number(meta.discount_value) : Number(data.discount || 0),
          min_spend: 0,
          expiry_date: meta?.expiry_date ?? null,
          used_count: 0,
          is_active: true,
        });
        return { success: true, message: data.message || 'Coupon applied successfully!' };
      }
      setAppliedCoupon(null);
      return { success: false, message: data.message || 'Invalid or expired promo code.' };
    } catch (err) {
      return { success: false, message: err instanceof Error ? err.message : 'Failed to apply coupon.' };
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
  };

  return (
    <CartContext.Provider
      value={{
        cart,
        addToCart,
        removeFromCart,
        updateQuantity,
        clearCart,
        appliedCoupon,
        discount,
        subtotal,
        total,
        itemCount,
        isReady: mounted,
        applyCouponCode,
        removeCoupon,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const context = useContext(CartContext);
  if (!context) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return context;
}
