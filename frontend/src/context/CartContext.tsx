'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { CartItem, Product, Coupon } from '@/types';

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
  applyCouponCode: (code: string) => Promise<{ success: boolean; message: string }>;
  removeCoupon: () => void;
}

const CartContext = createContext<CartContextType | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [cart, setCart] = useState<CartItem[]>([]);
  const [appliedCoupon, setAppliedCoupon] = useState<Coupon | null>(null);
  const [discount, setDiscount] = useState<number>(0);
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    try {
      const saved = localStorage.getItem('zora_cart');
      if (saved) {
        setCart(JSON.parse(saved));
      }
    } catch {
      // ignore
    }
  }, []);

  useEffect(() => {
    if (mounted) {
      localStorage.setItem('zora_cart', JSON.stringify(cart));
    }
  }, [cart, mounted]);

  const subtotal = cart.reduce((acc, item) => acc + item.price * item.quantity, 0);
  const total = Math.max(0, subtotal - discount);
  const itemCount = cart.reduce((acc, item) => acc + item.quantity, 0);

  const addToCart = (
    product: Product,
    quantity: number = 1,
    color?: string,
    size?: string,
    priceOverride?: number,
    imageOverride?: string,
    variantName?: string
  ) => {
    const finalPrice = priceOverride ?? (product.discount_price && product.discount_price > 0 ? product.discount_price : product.price);
    const finalImage = imageOverride ?? product.image;
    const cartKey = `${product.id}${variantName ? `_${variantName}` : ''}${color ? `_${color}` : ''}${size ? `_${size}` : ''}`;

    setCart(prev => {
      const existingIdx = prev.findIndex(item => item.cart_key === cartKey);
      if (existingIdx > -1) {
        const updated = [...prev];
        updated[existingIdx].quantity += quantity;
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
          image: finalImage
        }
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
    setDiscount(0);
  };

  const applyCouponCode = async (code: string): Promise<{ success: boolean; message: string }> => {
    try {
      const productSubtotals = cart.reduce<Record<number, number>>((totals, item) => {
        totals[item.product_id] = (totals[item.product_id] || 0) + item.price * item.quantity;
        return totals;
      }, {});
      const params = new URLSearchParams({
        code,
        subtotal: String(subtotal),
        product_subtotals: JSON.stringify(productSubtotals),
      });
      const res = await fetch(`/api/coupons?${params.toString()}`);
      const data = await res.json();
      if (!res.ok || data.status === 'error') {
        throw new Error(data.message || 'Failed to apply coupon.');
      }
      if (data.valid) {
        setAppliedCoupon({
          id: 99,
          code: code.toUpperCase(),
          discount_type: 'fixed',
          discount_value: data.discount,
          min_spend: 0,
          used_count: 1,
          is_active: true
        });
        setDiscount(data.discount);
        return { success: true, message: data.message };
      }
      return { success: false, message: data.message };
    } catch {
      return { success: false, message: 'Failed to apply coupon.' };
    }
  };

  const removeCoupon = () => {
    setAppliedCoupon(null);
    setDiscount(0);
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
        removeCoupon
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
