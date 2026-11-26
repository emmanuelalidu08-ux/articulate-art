import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import { auth, testConnection } from '../lib/firebase';
import {
  checkUserAdminRole,
  fetchActiveProducts,
  fetchCategories,
  fetchSettings,
  seedDatabaseIfNeeded,
} from '../services/firestoreService';
import { DEFAULT_SETTINGS, SEED_CATEGORIES, SEED_PRODUCTS } from '../data/seedData';
import type { Category, Product, StoreSettings } from '../types';

interface StoreContextValue {
  products: Product[];
  categories: Category[];
  settings: StoreSettings;
  loadingStore: boolean;
  isSeedFallback: boolean;
  user: User | null;
  authReady: boolean;
  isAdmin: boolean;
  refreshStore: () => Promise<void>;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [products, setProducts] = useState<Product[]>(SEED_PRODUCTS);
  const [categories, setCategories] = useState<Category[]>(SEED_CATEGORIES);
  const [settings, setSettings] = useState<StoreSettings>(DEFAULT_SETTINGS);
  const [loadingStore, setLoadingStore] = useState(true);
  const [isSeedFallback, setIsSeedFallback] = useState(true);

  const [user, setUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isAdmin, setIsAdmin] = useState(false);

  const refreshStore = useCallback(async () => {
    setLoadingStore(true);
    try {
      const [{ products: prods, isSeedFallback: fallback }, cats, storeSettings] = await Promise.all([
        fetchActiveProducts(),
        fetchCategories(),
        fetchSettings(),
      ]);
      setProducts(prods);
      setIsSeedFallback(fallback);
      setCategories(cats);
      setSettings(storeSettings);
    } catch (err) {
      console.error('Failed to load storefront data:', err);
    } finally {
      setLoadingStore(false);
    }
  }, []);

  useEffect(() => {
    const t = settings.theme;
    if (!t || typeof document === 'undefined') return;
    const root = document.documentElement;
    root.style.setProperty('--aa-bg', t.primaryBgColor);
    root.style.setProperty('--aa-surface', t.surfaceColor);
    root.style.setProperty('--aa-surface-alt', t.secondaryBgColor);
    root.style.setProperty('--aa-text', t.textColor);
    root.style.setProperty('--aa-muted', t.mutedTextColor);
    root.style.setProperty('--aa-accent', t.accentColor);
    root.style.setProperty('--aa-accent-hover', t.accentHoverColor);
    root.style.setProperty('--aa-gold', t.goldAccentColor);
    root.style.setProperty('--aa-header-bg', t.headerBgColor);
    root.style.setProperty('--aa-header-text', t.headerTextColor);
    root.style.setProperty('--aa-announcement-bg', t.announcementBgColor);
    root.style.setProperty('--aa-announcement-text', t.announcementTextColor);
    root.style.setProperty('--aa-portrait-bg', t.portraitSectionBgColor);
    root.style.setProperty('--aa-portrait-text', t.portraitSectionTextColor);
    root.style.setProperty('--aa-footer-bg', t.footerBgColor);
    root.style.setProperty('--aa-footer-text', t.footerTextColor);
  }, [settings.theme]);

  useEffect(() => {
    testConnection();
    refreshStore();
  }, [refreshStore]);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (firebaseUser) => {
      setUser(firebaseUser);
      if (firebaseUser) {
        const adminOk = await checkUserAdminRole(
          firebaseUser.uid,
          firebaseUser.email,
          firebaseUser.emailVerified
        );
        if (adminOk) {
          try {
            const seeded = await seedDatabaseIfNeeded(false);
            if (seeded) {
              await refreshStore();
            }
          } catch (err) {
            console.error('Auto-seed check failed:', err);
          }
        }
        setIsAdmin(adminOk);
      } else {
        setIsAdmin(false);
      }
      setAuthReady(true);
    });
    return () => unsub();
  }, [refreshStore]);

  return (
    <StoreContext.Provider
      value={{
        products,
        categories,
        settings,
        loadingStore,
        isSeedFallback,
        user,
        authReady,
        isAdmin,
        refreshStore,
      }}
    >
      {children}
    </StoreContext.Provider>
  );
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error('useStore must be used within StoreProvider');
  return ctx;
}
