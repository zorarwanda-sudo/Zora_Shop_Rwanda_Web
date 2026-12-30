'use client';

import React from 'react';
import { ThemeProvider } from './ThemeContext';
import { LanguageProvider } from './LanguageContext';
import { AuthProvider } from './AuthContext';
import { WishlistProvider } from './WishlistContext';
import { CartProvider } from './CartContext';
import { GlobalSelectEnhancer } from '@/components/common/GlobalSelectEnhancer';
import { DynamicFavicon } from '@/components/common/DynamicFavicon';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <WishlistProvider>
            <CartProvider>
              <DynamicFavicon />
              <GlobalSelectEnhancer />
              {children}
            </CartProvider>
          </WishlistProvider>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
