import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import type { CartItem } from '../types';
import { useToast } from './ToastContext';

const CART_STORAGE_KEY = 'articulate_art_cart_v1';

interface CartContextValue {
  items: CartItem[];
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  addItem: (item: Omit<CartItem, 'cartKey'>) => void;
  updateQuantity: (cartKey: string, quantity: number) => void;
  removeItem: (cartKey: string) => void;
  clearCart: () => void;
  itemCount: number;
  subtotal: number;
}

const CartContext = createContext<CartContextValue | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const { showToast } = useToast();
  const [items, setItems] = useState<CartItem[]>(() => {
    try {
      const saved = localStorage.getItem(CART_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage parse error
    }
    return [];
  });
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  useEffect(() => {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore storage write error
    }
  }, [items]);

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const addItem = useCallback(
    (newItem: Omit<CartItem, 'cartKey'>) => {
      const cartKey = `${newItem.productId}__${newItem.sizeLabel}__${newItem.colorName}`;
      setItems((prev) => {
        const existing = prev.find((i) => i.cartKey === cartKey);
        if (existing) {
          const nextQty = Math.min(existing.maxStock, existing.quantity + newItem.quantity);
          if (existing.quantity + newItem.quantity > existing.maxStock) {
            showToast(`Maximum available stock (${existing.maxStock}) reached for this variant.`, 'info');
          } else {
            showToast(`Updated ${newItem.name} (${newItem.colorName}) in your bag.`);
          }
          return prev.map((i) => (i.cartKey === cartKey ? { ...i, quantity: nextQty } : i));
        }
        const safeQty = Math.min(newItem.maxStock, Math.max(1, newItem.quantity));
        showToast(`Added ${newItem.name} (${newItem.colorName}) to your bag.`);
        return [...prev, { ...newItem, cartKey, quantity: safeQty }];
      });
      setIsDrawerOpen(true);
    },
    [showToast]
  );

  const updateQuantity = useCallback(
    (cartKey: string, quantity: number) => {
      if (quantity <= 0) {
        setItems((prev) => prev.filter((i) => i.cartKey !== cartKey));
        return;
      }
      setItems((prev) =>
        prev.map((i) => {
          if (i.cartKey !== cartKey) return i;
          if (quantity > i.maxStock) {
            showToast(`Only ${i.maxStock} in stock for ${i.name} (${i.colorName}).`, 'info');
            return { ...i, quantity: i.maxStock };
          }
          return { ...i, quantity };
        })
      );
    },
    [showToast]
  );

  const removeItem = useCallback((cartKey: string) => {
    setItems((prev) => prev.filter((i) => i.cartKey !== cartKey));
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
  }, []);

  const itemCount = items.reduce((sum, i) => sum + i.quantity, 0);
  const subtotal = items.reduce((sum, i) => sum + i.unitPrice * i.quantity, 0);

  return (
    <CartContext.Provider
      value={{
        items,
        isDrawerOpen,
        openDrawer,
        closeDrawer,
        addItem,
        updateQuantity,
        removeItem,
        clearCart,
        itemCount,
        subtotal,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error('useCart must be used within CartProvider');
  return ctx;
}
