import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import type { Product } from '../types';
import { useStore } from './StoreContext';
import { useToast } from './ToastContext';

const WISHLIST_STORAGE_KEY = 'articulate_art_wishlist_v1';

interface SavedFavoriteEntry {
  productId: string;
  colorName?: string;
  savedAt: number;
}

interface WishlistContextValue {
  favoriteEntries: SavedFavoriteEntry[];
  favoriteProducts: Product[];
  favoriteCount: number;
  isFavorite: (productId: string) => boolean;
  toggleFavorite: (product: Product, colorName?: string) => void;
  removeFavorite: (productId: string) => void;
  clearFavorites: () => void;
  getSavedColorName: (productId: string) => string | undefined;
}

const WishlistContext = createContext<WishlistContextValue | null>(null);

function loadStoredFavorites(): SavedFavoriteEntry[] {
  try {
    const raw = localStorage.getItem(WISHLIST_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed)
      ? parsed.filter((item) => item && typeof item.productId === 'string')
      : [];
  } catch {
    return [];
  }
}

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { products } = useStore();
  const { showToast } = useToast();
  const [favoriteEntries, setFavoriteEntries] = useState<SavedFavoriteEntry[]>(() =>
    loadStoredFavorites()
  );

  useEffect(() => {
    try {
      localStorage.setItem(WISHLIST_STORAGE_KEY, JSON.stringify(favoriteEntries));
    } catch {
      // Ignore storage quota errors
    }
  }, [favoriteEntries]);

  const favoriteIdSet = useMemo(
    () => new Set(favoriteEntries.map((e) => e.productId)),
    [favoriteEntries]
  );

  const isFavorite = useCallback(
    (productId: string) => favoriteIdSet.has(productId),
    [favoriteIdSet]
  );

  const getSavedColorName = useCallback(
    (productId: string) => favoriteEntries.find((e) => e.productId === productId)?.colorName,
    [favoriteEntries]
  );

  const toggleFavorite = useCallback(
    (product: Product, colorName?: string) => {
      const exists = favoriteEntries.some((e) => e.productId === product.id);
      if (exists) {
        setFavoriteEntries((prev) => prev.filter((e) => e.productId !== product.id));
        showToast(`Removed ${product.name} from My Favorites.`, 'info');
      } else {
        setFavoriteEntries((prev) => [
          {
            productId: product.id,
            colorName: colorName || product.colorVariants?.[0]?.name,
            savedAt: Date.now(),
          },
          ...prev,
        ]);
        showToast(`Saved ${product.name} to My Favorites.`);
      }
    },
    [favoriteEntries, showToast]
  );

  const removeFavorite = useCallback(
    (productId: string) => {
      setFavoriteEntries((prev) => prev.filter((e) => e.productId !== productId));
      showToast('Removed from My Favorites.', 'info');
    },
    [showToast]
  );

  const clearFavorites = useCallback(() => {
    setFavoriteEntries([]);
    showToast('Cleared all saved favorites.', 'info');
  }, [showToast]);

  const favoriteProducts = useMemo(() => {
    const productMap = new Map(products.map((p) => [p.id, p]));
    return favoriteEntries
      .map((entry) => productMap.get(entry.productId))
      .filter((p): p is Product => Boolean(p));
  }, [favoriteEntries, products]);

  return (
    <WishlistContext.Provider
      value={{
        favoriteEntries,
        favoriteProducts,
        favoriteCount: favoriteProducts.length,
        isFavorite,
        toggleFavorite,
        removeFavorite,
        clearFavorites,
        getSavedColorName,
      }}
    >
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  const ctx = useContext(WishlistContext);
  if (!ctx) throw new Error('useWishlist must be used within WishlistProvider');
  return ctx;
}
