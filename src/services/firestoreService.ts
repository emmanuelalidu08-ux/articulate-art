import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocFromServer,
  getDocs,
  getDocsFromServer,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import {
  BOOTSTRAPPED_ADMIN_EMAIL,
  db,
  handleFirestoreError,
  isFirestoreOfflineError,
  OperationType,
} from '../lib/firebase';
import {
  DEFAULT_PORTRAIT_EXAMPLES,
  DEFAULT_PROVERBS,
  DEFAULT_SETTINGS,
  DEFAULT_SITE_CONTENT,
  DEFAULT_THEME,
  SEED_CATEGORIES,
  SEED_PRODUCTS,
} from '../data/seedData';
import type {
  Category,
  CustomRequest,
  CustomRequestStatus,
  Order,
  OrderStatus,
  PaymentStatus,
  Product,
  StoreSettings,
} from '../types';

interface ServerStorefrontFallback {
  products?: Product[];
  categories?: Category[];
  settings?: Partial<StoreSettings> | null;
}

let serverFallbackCache: Promise<ServerStorefrontFallback | null> | null = null;
let serverFallbackTimestamp = 0;

async function fetchStorefrontViaServerFallback(): Promise<ServerStorefrontFallback | null> {
  if (typeof window === 'undefined' || typeof fetch === 'undefined') return null;
  const now = Date.now();
  if (serverFallbackCache && now - serverFallbackTimestamp < 15000) {
    return serverFallbackCache;
  }
  serverFallbackTimestamp = now;
  serverFallbackCache = (async () => {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 5000);
    try {
      const res = await fetch('/api/storefront', { signal: controller.signal });
      if (!res.ok) return null;
      return (await res.json()) as ServerStorefrontFallback;
    } catch {
      return null;
    } finally {
      clearTimeout(timer);
    }
  })();
  return serverFallbackCache;
}

function mergeSettingsWithDefaults(raw: Partial<StoreSettings>): StoreSettings {
  const mergedSiteContent = {
    ...DEFAULT_SITE_CONTENT,
    ...(raw.siteContent || {}),
  };

  const fallbackExamples = DEFAULT_PORTRAIT_EXAMPLES.map((ex, idx) =>
    idx === 0 && (raw.siteContent?.portraitBeforeImageUrl || raw.siteContent?.portraitAfterImageUrl)
      ? {
          ...ex,
          beforeImageUrl: raw.siteContent?.portraitBeforeImageUrl || ex.beforeImageUrl,
          beforeCaption: raw.siteContent?.portraitBeforeCaption || ex.beforeCaption,
          afterImageUrl: raw.siteContent?.portraitAfterImageUrl || ex.afterImageUrl,
          afterCaption: raw.siteContent?.portraitAfterCaption || ex.afterCaption,
        }
      : ex
  );

  return {
    ...DEFAULT_SETTINGS,
    ...raw,
    theme: {
      ...DEFAULT_THEME,
      ...(raw.theme || {}),
    },
    siteContent: mergedSiteContent,
    proverbs:
      Array.isArray(raw.proverbs) && raw.proverbs.length > 0
        ? raw.proverbs
        : DEFAULT_PROVERBS,
    portraitExamples:
      Array.isArray(raw.portraitExamples) && raw.portraitExamples.length > 0
        ? raw.portraitExamples
        : fallbackExamples,
  };
}

export async function fetchActiveProducts(): Promise<{ products: Product[]; isSeedFallback: boolean }> {
  const path = 'products';
  try {
    const q = query(collection(db, path), where('active', '==', true));
    const snap = await getDocs(q);
    if (snap.empty) {
      return { products: SEED_PRODUCTS.filter((p) => p.active), isSeedFallback: true };
    }
    const items = snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
    return { products: items, isSeedFallback: false };
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      const viaServer = await fetchStorefrontViaServerFallback();
      if (viaServer?.products && viaServer.products.length > 0) {
        return { products: viaServer.products, isSeedFallback: false };
      }
      console.warn('Firestore offline while fetching active products; using starter catalog fallback.');
      return { products: SEED_PRODUCTS.filter((p) => p.active), isSeedFallback: true };
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchAllProductsAdmin(): Promise<Product[]> {
  const path = 'products';
  try {
    const snap = await getDocs(collection(db, path));
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Product, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function fetchProductById(id: string): Promise<Product | null> {
  const path = `products/${id}`;
  try {
    const snap = await getDoc(doc(db, 'products', id));
    if (snap.exists()) {
      return { id: snap.id, ...(snap.data() as Omit<Product, 'id'>) };
    }
    return SEED_PRODUCTS.find((p) => p.id === id || p.slug === id) || null;
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      const viaServer = await fetchStorefrontViaServerFallback();
      const serverMatch = viaServer?.products?.find((p) => p.id === id || p.slug === id);
      if (serverMatch) return serverMatch;
      return SEED_PRODUCTS.find((p) => p.id === id || p.slug === id) || null;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function fetchCategories(): Promise<Category[]> {
  const path = 'categories';
  try {
    const snap = await getDocs(collection(db, path));
    if (snap.empty) return SEED_CATEGORIES;
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Category, 'id'>) }));
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      const viaServer = await fetchStorefrontViaServerFallback();
      if (viaServer?.categories && viaServer.categories.length > 0) {
        return viaServer.categories;
      }
      console.warn('Firestore offline while fetching categories; using starter categories.');
      return SEED_CATEGORIES;
    }
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function saveCategory(category: Category): Promise<void> {
  const path = `categories/${category.id}`;
  try {
    await setDoc(doc(db, 'categories', category.id), {
      id: category.id.slice(0, 128),
      name: category.name.trim().slice(0, 80),
      slug: category.slug.trim().slice(0, 80),
      description: (category.description || '').trim().slice(0, 500),
      image: (category.image || '').trim().slice(0, 1000),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function fetchSettings(): Promise<StoreSettings> {
  const path = 'settings/store';
  try {
    const snap = await getDoc(doc(db, 'settings', 'store'));
    if (!snap.exists()) return DEFAULT_SETTINGS;
    return mergeSettingsWithDefaults(snap.data() as Partial<StoreSettings>);
  } catch (error) {
    if (isFirestoreOfflineError(error)) {
      const viaServer = await fetchStorefrontViaServerFallback();
      if (viaServer?.settings) {
        return mergeSettingsWithDefaults(viaServer.settings);
      }
      console.warn('Firestore offline while fetching settings; using default settings.');
      return DEFAULT_SETTINGS;
    }
    handleFirestoreError(error, OperationType.GET, path);
  }
}

export async function saveSettings(settings: StoreSettings): Promise<void> {
  const path = 'settings/store';
  try {
    const heroHeadline = (settings.heroHeadline || DEFAULT_SETTINGS.heroHeadline).trim();
    const heroCtaText = (settings.heroCtaText || DEFAULT_SETTINGS.heroCtaText).trim();

    const mergedTheme = { ...DEFAULT_THEME, ...(settings.theme || {}) };
    const sanitizedTheme = Object.fromEntries(
      Object.entries(mergedTheme).map(([k, v]) => [k, String(v || '').slice(0, 32)])
    );

    const rawExamples =
      Array.isArray(settings.portraitExamples) && settings.portraitExamples.length > 0
        ? settings.portraitExamples
        : DEFAULT_PORTRAIT_EXAMPLES;
    const sanitizedPortraitExamples = rawExamples.slice(0, 24).map((ex, idx) => ({
      id: (ex.id || `ex-${idx + 1}`).slice(0, 64),
      title: (ex.title || `Custom Portrait #${idx + 1}`).trim().slice(0, 120),
      style: (ex.style || 'African Art Style').trim().slice(0, 60),
      beforeImageUrl: (ex.beforeImageUrl || DEFAULT_PORTRAIT_EXAMPLES[0].beforeImageUrl).trim().slice(0, 1000),
      beforeCaption: (ex.beforeCaption || 'Original Submitted Photo').trim().slice(0, 160),
      afterImageUrl: (ex.afterImageUrl || DEFAULT_PORTRAIT_EXAMPLES[0].afterImageUrl).trim().slice(0, 1000),
      afterCaption: (ex.afterCaption || 'Finished Framed Artwork').trim().slice(0, 160),
      description: (ex.description || '').trim().slice(0, 400),
    }));

    const firstPair = sanitizedPortraitExamples[0];
    const mergedContent = {
      ...DEFAULT_SITE_CONTENT,
      ...(settings.siteContent || {}),
      ...(firstPair
        ? {
            portraitBeforeImageUrl: firstPair.beforeImageUrl,
            portraitBeforeCaption: firstPair.beforeCaption,
            portraitAfterImageUrl: firstPair.afterImageUrl,
            portraitAfterCaption: firstPair.afterCaption,
          }
        : {}),
    };
    const sanitizedContent = Object.fromEntries(
      Object.entries(mergedContent).map(([k, v]) => [
        k,
        String(v ?? '').slice(k.includes('Url') ? 1000 : k.includes('Body') || k.includes('Tagline') ? 800 : 300),
      ])
    );

    const rawProverbs =
      Array.isArray(settings.proverbs) && settings.proverbs.length > 0
        ? settings.proverbs
        : DEFAULT_PROVERBS;
    const sanitizedProverbs = rawProverbs.slice(0, 8).map((p, idx) => ({
      id: (p.id || `proverb-${idx + 1}`).slice(0, 64),
      quote: (p.quote || DEFAULT_PROVERBS[0].quote).trim().slice(0, 500),
      origin: (p.origin || 'African Proverb').trim().slice(0, 120),
      reflection: (p.reflection || '').trim().slice(0, 240),
    }));

    await setDoc(doc(db, 'settings', 'store'), {
      announcementText: (settings.announcementText || '').slice(0, 200),
      freeDeliveryThreshold: Number(settings.freeDeliveryThreshold) || 0,
      heroHeadline: (heroHeadline.length >= 2 ? heroHeadline : DEFAULT_SETTINGS.heroHeadline).slice(0, 160),
      heroSubheadline: (settings.heroSubheadline || '').slice(0, 320),
      heroCtaText: (heroCtaText.length >= 2 ? heroCtaText : DEFAULT_SETTINGS.heroCtaText).slice(0, 60),
      heroImageUrl: (settings.heroImageUrl || '').slice(0, 1000),
      payOnDeliveryEnabled: Boolean(settings.payOnDeliveryEnabled),
      deliveryFees: settings.deliveryFees,
      contactEmail: (settings.contactEmail || '').slice(0, 160),
      contactPhone: (settings.contactPhone || '').slice(0, 40),
      studioAddress: (settings.studioAddress || '').slice(0, 240),
      instagramHandle: (settings.instagramHandle || '').slice(0, 80),
      theme: sanitizedTheme,
      siteContent: sanitizedContent,
      proverbs: sanitizedProverbs,
      portraitExamples: sanitizedPortraitExamples,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

let seedInFlight: Promise<boolean> | null = null;

export async function seedDatabaseIfNeeded(force = false): Promise<boolean> {
  if (seedInFlight && !force) {
    return seedInFlight;
  }

  const run = async (): Promise<boolean> => {
    const path = 'products';
    try {
      const existingSnap = await getDocsFromServer(collection(db, path));
      if (!existingSnap.empty && !force) {
        const settingsSnap = await getDocFromServer(doc(db, 'settings', 'store'));
        if (!settingsSnap.exists()) {
          await saveSettings(DEFAULT_SETTINGS);
        }
        return false;
      }

      const existingIds = new Set(existingSnap.docs.map((d) => d.id));
      const batch = writeBatch(db);

      for (const cat of SEED_CATEGORIES) {
        batch.set(doc(db, 'categories', cat.id), {
          id: cat.id,
          name: cat.name,
          slug: cat.slug,
          description: cat.description,
          image: cat.image,
        });
      }

      for (const prod of SEED_PRODUCTS) {
        const prodRef = doc(db, 'products', prod.id);
        const baseFields = {
          id: prod.id,
          name: prod.name,
          slug: prod.slug,
          description: prod.description,
          category: prod.category,
          basePrice: prod.basePrice,
          salePrice: prod.salePrice ?? null,
          stock: prod.stock,
          sizes: prod.sizes,
          colorVariants: prod.colorVariants,
          images: prod.images,
          featured: prod.featured,
          trending: prod.trending,
          active: prod.active,
          updatedAt: serverTimestamp(),
        };

        if (existingIds.has(prod.id)) {
          batch.update(prodRef, baseFields);
        } else {
          batch.set(prodRef, {
            ...baseFields,
            createdAt: serverTimestamp(),
          });
        }
      }

      batch.set(doc(db, 'settings', 'store'), {
        announcementText: DEFAULT_SETTINGS.announcementText,
        freeDeliveryThreshold: DEFAULT_SETTINGS.freeDeliveryThreshold,
        heroHeadline: DEFAULT_SETTINGS.heroHeadline,
        heroSubheadline: DEFAULT_SETTINGS.heroSubheadline,
        heroCtaText: DEFAULT_SETTINGS.heroCtaText,
        heroImageUrl: DEFAULT_SETTINGS.heroImageUrl,
        payOnDeliveryEnabled: DEFAULT_SETTINGS.payOnDeliveryEnabled,
        deliveryFees: DEFAULT_SETTINGS.deliveryFees,
        contactEmail: DEFAULT_SETTINGS.contactEmail,
        contactPhone: DEFAULT_SETTINGS.contactPhone,
        studioAddress: DEFAULT_SETTINGS.studioAddress,
        instagramHandle: DEFAULT_SETTINGS.instagramHandle,
        theme: DEFAULT_SETTINGS.theme,
        siteContent: DEFAULT_SETTINGS.siteContent,
        proverbs: DEFAULT_SETTINGS.proverbs,
        portraitExamples: DEFAULT_SETTINGS.portraitExamples,
        updatedAt: serverTimestamp(),
      });

      await batch.commit();
      return true;
    } catch (error) {
      if (!force && isFirestoreOfflineError(error)) {
        console.warn('Firestore client is offline; skipping auto-seed check.');
        return false;
      }
      handleFirestoreError(error, OperationType.WRITE, path);
    } finally {
      seedInFlight = null;
    }
  };

  if (!force) {
    seedInFlight = run();
    return seedInFlight;
  }
  return run();
}

export async function saveProduct(product: Product, isNew: boolean): Promise<void> {
  const path = `products/${product.id}`;
  try {
    const payload = {
      id: product.id,
      name: product.name.trim().slice(0, 120),
      slug: product.slug.trim().slice(0, 140),
      description: (product.description || '').trim().slice(0, 3000),
      category: product.category,
      basePrice: Number(product.basePrice) || 0,
      salePrice: product.salePrice ? Number(product.salePrice) : null,
      stock: Math.max(0, Math.floor(Number(product.stock) || 0)),
      sizes: product.sizes.slice(0, 10),
      colorVariants: (product.colorVariants || []).slice(0, 12),
      images: product.images.slice(0, 10),
      featured: Boolean(product.featured),
      trending: Boolean(product.trending),
      active: Boolean(product.active),
      updatedAt: serverTimestamp(),
    };

    if (isNew) {
      await setDoc(doc(db, 'products', product.id), {
        ...payload,
        createdAt: serverTimestamp(),
      });
    } else {
      await updateDoc(doc(db, 'products', product.id), payload);
    }
  } catch (error) {
    handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, path);
  }
}

export async function quickUpdateProduct(
  id: string,
  patch: Partial<Pick<Product, 'basePrice' | 'stock' | 'active' | 'featured' | 'trending'>>
): Promise<void> {
  const path = `products/${id}`;
  try {
    await updateDoc(doc(db, 'products', id), {
      ...patch,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function deleteProduct(id: string): Promise<void> {
  const path = `products/${id}`;
  try {
    await deleteDoc(doc(db, 'products', id));
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export async function createOrderAndReduceStock(order: Omit<Order, 'id' | 'createdAt' | 'updatedAt'>): Promise<string> {
  const orderId = order.orderNumber;
  const orderPath = `orders/${orderId}`;

  try {
    await setDoc(doc(db, 'orders', orderId), {
      orderNumber: order.orderNumber,
      customerName: order.customerName.trim().slice(0, 120),
      customerEmail: order.customerEmail.trim().slice(0, 160),
      customerPhone: order.customerPhone.trim().slice(0, 30),
      deliveryAddress: order.deliveryAddress.trim().slice(0, 300),
      city: order.city.trim().slice(0, 80),
      state: order.state.trim().slice(0, 60),
      items: order.items.slice(0, 50),
      subtotal: Number(order.subtotal),
      deliveryFee: Number(order.deliveryFee),
      total: Number(order.total),
      paymentMethod: order.paymentMethod,
      paymentStatus: order.paymentStatus,
      ...(order.paymentReference ? { paymentReference: order.paymentReference.slice(0, 120) } : {}),
      status: order.status,
      ...(order.notes ? { notes: order.notes.trim().slice(0, 500) } : {}),
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, orderPath);
  }

  // Reduce stock on persisted Firestore products
  for (const item of order.items) {
    try {
      const prodRef = doc(db, 'products', item.productId);
      const snap = await getDoc(prodRef);
      if (snap.exists()) {
        const data = snap.data() as Product;
        const newStock = Math.max(0, (data.stock || 0) - item.quantity);
        const updatedVariants = (data.colorVariants || []).map((v) =>
          v.name === item.colorName
            ? { ...v, stock: Math.max(0, (v.stock || 0) - item.quantity) }
            : v
        );
        await updateDoc(prodRef, {
          stock: newStock,
          colorVariants: updatedVariants,
          updatedAt: serverTimestamp(),
        });
      }
    } catch (err) {
      console.warn('Stock reduction skipped or failed for product:', item.productId, err);
    }
  }

  return orderId;
}

export async function fetchOrdersAdmin(): Promise<Order[]> {
  const path = 'orders';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<Order, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateOrderStatus(
  orderId: string,
  status: OrderStatus,
  paymentStatus?: PaymentStatus
): Promise<void> {
  const path = `orders/${orderId}`;
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      status,
      ...(paymentStatus ? { paymentStatus } : {}),
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function createCustomRequest(
  reqData: Omit<CustomRequest, 'id' | 'createdAt' | 'updatedAt'>
): Promise<string> {
  const requestId = reqData.requestNumber;
  const path = `customRequests/${requestId}`;
  try {
    await setDoc(doc(db, 'customRequests', requestId), {
      requestNumber: reqData.requestNumber,
      customerName: reqData.customerName.trim().slice(0, 120),
      customerEmail: reqData.customerEmail.trim().slice(0, 160),
      customerPhone: reqData.customerPhone.trim().slice(0, 30),
      style: reqData.style,
      size: reqData.size,
      price: Number(reqData.price),
      paymentOption: reqData.paymentOption,
      amountPaid: Number(reqData.amountPaid),
      paymentStatus: reqData.paymentStatus,
      ...(reqData.paymentReference ? { paymentReference: reqData.paymentReference.slice(0, 120) } : {}),
      photoUrls: reqData.photoUrls.slice(0, 3),
      ...(reqData.notes ? { notes: reqData.notes.trim().slice(0, 1500) } : {}),
      status: 'New',
      createdAt: serverTimestamp(),
      updatedAt: serverTimestamp(),
    });
    return requestId;
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function fetchCustomRequestsAdmin(): Promise<CustomRequest[]> {
  const path = 'customRequests';
  try {
    const q = query(collection(db, path), orderBy('createdAt', 'desc'));
    const snap = await getDocs(q);
    return snap.docs.map((d) => ({ id: d.id, ...(d.data() as Omit<CustomRequest, 'id'>) }));
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, path);
  }
}

export async function updateCustomRequestStatus(
  requestId: string,
  status: CustomRequestStatus
): Promise<void> {
  const path = `customRequests/${requestId}`;
  try {
    await updateDoc(doc(db, 'customRequests', requestId), {
      status,
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, path);
  }
}

export async function subscribeNewsletter(email: string): Promise<void> {
  const clean = email.trim().toLowerCase().slice(0, 160);
  const subId = `sub-${clean.replace(/[^a-z0-9]/g, '-')}`.slice(0, 120);
  const path = `newsletterSubscribers/${subId}`;
  try {
    await setDoc(doc(db, 'newsletterSubscribers', subId), {
      email: clean,
      createdAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, path);
  }
}

export async function checkUserAdminRole(
  uid: string,
  email: string | null,
  emailVerified: boolean
): Promise<boolean> {
  if (!emailVerified) return false;
  if (email?.toLowerCase() === BOOTSTRAPPED_ADMIN_EMAIL.toLowerCase()) {
    return true;
  }
  try {
    const snap = await getDoc(doc(db, 'users', uid));
    return snap.exists() && snap.data()?.role === 'admin';
  } catch {
    return false;
  }
}
