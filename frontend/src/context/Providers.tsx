'use client';

import React from 'react';
import { ThemeProvider } from './ThemeContext';
import { LanguageProvider } from './LanguageContext';
import { AuthProvider } from './AuthContext';
import { WishlistProvider } from './WishlistContext';
import { CartProvider } from './CartContext';
import { GlobalSelectEnhancer } from '@/components/common/GlobalSelectEnhancer';
import { GlobalValidationEnhancer } from '@/components/common/GlobalValidationEnhancer';
import { DynamicFavicon } from '@/components/common/DynamicFavicon';
import { TopProgressBar } from '@/components/common/TopProgressBar';

export function Providers({ children }: { children: React.ReactNode }) {
  return (
    <ThemeProvider>
      <LanguageProvider>
        <AuthProvider>
          <WishlistProvider>
            <CartProvider>
              <TopProgressBar />
              <DynamicFavicon />
              <GlobalSelectEnhancer />
              <GlobalValidationEnhancer />
              {children}
            </CartProvider>
          </WishlistProvider>
        </AuthProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
