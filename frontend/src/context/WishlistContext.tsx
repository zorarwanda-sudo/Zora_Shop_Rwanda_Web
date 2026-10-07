'use client';

import React, { createContext, useContext, useEffect, useRef, useState } from 'react';
import { useAuth } from './AuthContext';

interface WishlistContextType {
  wishlist: number[];
  toggleWishlist: (productId: number) => Promise<boolean>;
  isWishlisted: (productId: number) => boolean;
  wishlistCount: number;
}

const WishlistContext = createContext<WishlistContextType | undefined>(undefined);

function readGuestWishlist(): number[] {
  try {
    const saved = localStorage.getItem('zora_guest_wishlist') || localStorage.getItem('zora_wishlist');
    const parsed: unknown = saved ? JSON.parse(saved) : [];
    return Array.isArray(parsed) && parsed.every(id => Number.isSafeInteger(id) && id > 0) ? parsed : [];
  } catch (error) {
    console.error('Could not restore the guest wishlist:', error);
    return [];
  }
}

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { user, loading: authLoading } = useAuth();
  const [wishlist, setWishlist] = useState<number[]>([]);
  const [mounted, setMounted] = useState(false);
  const [guestWishlistReady, setGuestWishlistReady] = useState(false);
  const lastUserId = useRef<number | null>(null);

  useEffect(() => {
    setWishlist(readGuestWishlist());
    setMounted(true);
    setGuestWishlistReady(true);
  }, []);

  useEffect(() => {
    if (!mounted || authLoading) return;
    if (!user) {
      if (lastUserId.current !== null) {
        lastUserId.current = null;
        setGuestWishlistReady(true);
      }
      return;
    }

    let active = true;
    lastUserId.current = user.id;
    setGuestWishlistReady(false);

    const loadWishlist = async () => {
      try {
        const guestWishlist = readGuestWishlist();
        const response = await fetch('/api/wishlist');
        const data = await response.json();
        if (!response.ok || data.status !== 'success' || !Array.isArray(data.productIds)) {
          throw new Error(data.message || 'Unable to load your wishlist.');
        }

        const serverIds = new Set<number>(data.productIds);
        for (const productId of guestWishlist) {
          if (serverIds.has(productId)) continue;
          const syncResponse = await fetch('/api/wishlist', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ product_id: productId, is_wishlisted: true })
          });
          const syncData = await syncResponse.json();
          if (!syncResponse.ok || syncData.status !== 'success') {
            throw new Error(syncData.message || 'Unable to merge your saved wishlist.');
          }
        }

        const latest = guestWishlist.length
          ? await fetch('/api/wishlist').then(async result => {
              const value = await result.json();
              if (!result.ok || value.status !== 'success' || !Array.isArray(value.productIds)) {
                throw new Error(value.message || 'Unable to refresh your wishlist.');
              }
              return value;
            })
          : data;

        if (!active) return;
        setWishlist(latest.productIds);
        if (guestWishlist.length) {
          localStorage.removeItem('zora_guest_wishlist');
          localStorage.removeItem('zora_wishlist');
        }
      } catch (error) {
        console.error('Could not load the signed-in wishlist:', error);
      }
    };

    void loadWishlist();
    return () => {
      active = false;
    };
  }, [authLoading, mounted, user?.id]);

  useEffect(() => {
    if (!mounted || authLoading || user || !guestWishlistReady) return;
    try {
      localStorage.setItem('zora_guest_wishlist', JSON.stringify(wishlist));
      localStorage.removeItem('zora_wishlist');
    } catch (error) {
      console.error('Could not save the guest wishlist:', error);
    }
  }, [authLoading, guestWishlistReady, mounted, user, wishlist]);

  const toggleWishlist = async (productId: number): Promise<boolean> => {
    if (!Number.isSafeInteger(productId) || productId <= 0) return false;
    const wasWishlisted = wishlist.includes(productId);
    const nextState = !wasWishlisted;

    if (user) {
      try {
        const response = await fetch('/api/wishlist', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ product_id: productId, is_wishlisted: nextState })
        });
        const data = await response.json();
        if (!response.ok || data.status !== 'success' || data.isWishlisted !== nextState) {
          throw new Error(data.message || 'Unable to update your wishlist.');
        }
        setWishlist(current => nextState
          ? (current.includes(productId) ? current : [...current, productId])
          : current.filter(id => id !== productId));
        return nextState;
      } catch (error) {
        console.error('Could not update the signed-in wishlist:', error);
        return wasWishlisted;
      }
    }

    setWishlist(current => nextState
      ? (current.includes(productId) ? current : [...current, productId])
      : current.filter(id => id !== productId));
    return nextState;
  };

  return (
    <WishlistContext.Provider value={{
      wishlist,
      toggleWishlist,
      isWishlisted: (productId: number) => wishlist.includes(productId),
      wishlistCount: wishlist.length
    }}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const context = useContext(WishlistContext);
  if (!context) {
    throw new Error('useWishlist must be used within a WishlistProvider');
  }
  return context;
}
