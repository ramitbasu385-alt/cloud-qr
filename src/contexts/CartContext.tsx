import React, { createContext, useContext, useState, useEffect, useCallback, useMemo } from 'react';
import type { CartItem } from '../types/database';

interface CartContextValue {
  items: CartItem[];
  activeSlug: string | null;
  setActiveSlug: (slug: string) => void;
  addItem: (item: Omit<CartItem, 'cart_key'>) => void;
  updateQuantity: (cartKey: string, delta: number) => void;
  removeItem: (cartKey: string) => void;
  clearCart: () => void;
  subtotal: number;
  itemCount: number;
}

const CartContext = createContext<CartContextValue | undefined>(undefined);

function storageKey(slug: string) {
  return `cloudqr_cart_${slug}`;
}

function buildCartKey(item: Omit<CartItem, 'cart_key'>): string {
  const addOns = [...item.customization.add_ons]
    .map((a) => `${a.name}:${a.price}`)
    .sort()
    .join(',');
  const removed = [...item.customization.removed_ingredients].sort().join(',');
  const spice = item.customization.spice_level ?? '';
  const notes = (item.customization.special_notes ?? '').trim().toLowerCase();
  return `${item.menu_item_id}|${addOns}|${removed}|${spice}|${notes}`;
}

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [activeSlug, setActiveSlugState] = useState<string | null>(null);
  const [items, setItems] = useState<CartItem[]>([]);

  const setActiveSlug = useCallback((slug: string) => {
    setActiveSlugState((prev) => {
      if (prev === slug) return prev;
      try {
        const raw = localStorage.getItem(storageKey(slug));
        setItems(raw ? (JSON.parse(raw) as CartItem[]) : []);
      } catch {
        setItems([]);
      }
      return slug;
    });
  }, []);

  useEffect(() => {
    if (!activeSlug) return;
    try {
      localStorage.setItem(storageKey(activeSlug), JSON.stringify(items));
    } catch {
      // Ignore storage quota issues
    }
  }, [activeSlug, items]);

  const addItem = useCallback((incoming: Omit<CartItem, 'cart_key'>) => {
    const key = buildCartKey(incoming);
    setItems((prev) => {
      const idx = prev.findIndex((i) => i.cart_key === key);
      if (idx >= 0) {
        const next = [...prev];
        next[idx] = { ...next[idx], quantity: next[idx].quantity + incoming.quantity };
        return next;
      }
      return [...prev, { ...incoming, cart_key: key }];
    });
  }, []);

  const updateQuantity = useCallback((cartKey: string, delta: number) => {
    setItems((prev) =>
      prev
        .map((item) =>
          item.cart_key === cartKey
            ? { ...item, quantity: item.quantity + delta }
            : item
        )
        .filter((item) => item.quantity > 0)
    );
  }, []);

  const removeItem = useCallback((cartKey: string) => {
    setItems((prev) => prev.filter((item) => item.cart_key !== cartKey));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    if (activeSlug) {
      try {
        localStorage.removeItem(storageKey(activeSlug));
      } catch {
        // Ignore
      }
    }
  }, [activeSlug]);

  const subtotal = useMemo(
    () => items.reduce((sum, item) => sum + item.unit_price * item.quantity, 0),
    [items]
  );

  const itemCount = useMemo(
    () => items.reduce((sum, item) => sum + item.quantity, 0),
    [items]
  );

  return (
    <CartContext.Provider
      value={{
        items,
        activeSlug,
        setActiveSlug,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        subtotal,
        itemCount,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error('useCart must be used within CartProvider');
  }
  return ctx;
}
