import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import type { CartItem, Product } from '../types/marketplace';
import { calculateCartTotals } from '../utils/marketplace';

interface CartContextValue {
  items: CartItem[];
  itemCount: number;
  subtotalEgp: number;
  addItem: (product: Product) => void;
  removeItem: (productId: string) => void;
  clearCart: () => void;
  isInCart: (productId: string) => boolean;
}

const CART_STORAGE_KEY = 'ma_building_cart_v1';

const CartContext = createContext<CartContextValue | undefined>(undefined);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // ignore
    }
  }, [items]);

  const addItem = (product: Product) => {
    if (!product.available || !product.published) return;
    setItems((prev) => {
      if (prev.some((entry) => entry.productId === product.id)) {
        return prev;
      }
      const next: CartItem = {
        productId: product.id,
        productCode: product.productCode,
        nameEn: product.nameEn,
        nameAr: product.nameAr,
        category: product.category,
        priceEgp: product.priceEgp,
        fileFormats: product.fileFormats,
        fileSize: product.fileSize,
        previewImage: product.previewImages[0] || product.screenshots[0],
      };
      return [...prev, next];
    });
  };

  const removeItem = (productId: string) => {
    setItems((prev) => prev.filter((item) => item.productId !== productId));
  };

  const clearCart = () => setItems([]);

  const isInCart = (productId: string) => items.some((item) => item.productId === productId);

  const totals = useMemo(() => calculateCartTotals(items), [items]);

  return (
    <CartContext.Provider
      value={{
        items,
        itemCount: totals.itemCount,
        subtotalEgp: totals.subtotalEgp,
        addItem,
        removeItem,
        clearCart,
        isInCart,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within a CartProvider');
  }
  return ctx;
}
