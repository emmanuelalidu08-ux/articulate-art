import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  signInWithEmailAndPassword,
  signInWithPopup,
  signOut,
} from 'firebase/auth';
import {
  AlertTriangle,
  Download,
  Edit3,
  ImagePlus,
  LayoutDashboard,
  LogOut,
  Package,
  Palette,
  Plus,
  Printer,
  RefreshCw,
  Search,
  Settings as SettingsIcon,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { auth, BOOTSTRAPPED_ADMIN_EMAIL, googleProvider } from '../lib/firebase';
import { useStore } from '../context/StoreContext';
import { useToast } from '../context/ToastContext';
import {
  deleteProduct,
  fetchAllProductsAdmin,
  fetchCustomRequestsAdmin,
  fetchOrdersAdmin,
  quickUpdateProduct,
  saveProduct,
  saveSettings,
  seedDatabaseIfNeeded,
  updateCustomRequestStatus,
  updateOrderStatus,
} from '../services/firestoreService';
import { uploadImageFile } from '../services/storageService';
import { formatNaira, formatTimestamp, NIGERIAN_STATES } from '../lib/utils';
import { useDocumentTitle } from '../hooks/useDocumentTitle';
import type {
  CustomRequest,
  CustomRequestStatus,
  Order,
  OrderStatus,
  Product,
  StoreSettings,
} from '../types';
import { SafeImage } from '../components/SafeImage';
import { ProductFormModal } from '../components/admin/ProductFormModal';
import { SiteEditorPanel } from '../components/admin/SiteEditorPanel';

type AdminTab = 'dashboard' | 'products' | 'orders' | 'portraits' | 'site-editor' | 'settings';

const ORDER_STATUSES: OrderStatus[] = [
  'Pending',
  'Paid',
  'Processing',
  'Shipped',
  'Delivered',
  'Cancelled',
];

const PORTRAIT_STATUSES: CustomRequestStatus[] = [
  'New',
  'In Progress',
  'Completed',
  'Delivered',
];

export function AdminPage() {
  useDocumentTitle('Curator Admin', 'Manage Articulate Art catalog, orders, custom portraits, and settings.');

  const { user, authReady, isAdmin, categories, settings, refreshStore } = useStore();
  const { showToast } = useToast();

  // Auth form state
  const [loginEmail, setLoginEmail] = useState('');
  const [loginPassword, setLoginPassword] = useState('');
  const [authError, setAuthError] = useState('');
  const [loggingIn, setLoggingIn] = useState(false);

  // Admin workspace state
  const [activeTab, setActiveTab] = useState<AdminTab>('dashboard');
  const [adminProducts, setAdminProducts] = useState<Product[]>([]);
  const [orders, setOrders] = useState<Order[]>([]);
  const [customRequests, setCustomRequests] = useState<CustomRequest[]>([]);
  const [loadingAdminData, setLoadingAdminData] = useState(false);

  // Product management state
  const [productSearch, setProductSearch] = useState('');
  const [editingProduct, setEditingProduct] = useState<Product | null | undefined>(undefined);
  const [quickEdits, setQuickEdits] = useState<Record<string, { price: string; stock: string }>>({});

  // Order management state
  const [orderSearch, setOrderSearch] = useState('');
  const [orderStatusFilter, setOrderStatusFilter] = useState<string>('All');
  const [printableOrder, setPrintableOrder] = useState<Order | null>(null);

  // Settings form state
  const [draftSettings, setDraftSettings] = useState<StoreSettings>(settings);
  const [savingSettings, setSavingSettings] = useState(false);
  const [uploadingHero, setUploadingHero] = useState(false);

  useEffect(() => {
    setDraftSettings(settings);
  }, [settings]);

  const loadAdminWorkspace = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingAdminData(true);
    try {
      const [prods, ords, reqs] = await Promise.all([
        fetchAllProductsAdmin(),
        fetchOrdersAdmin(),
        fetchCustomRequestsAdmin(),
      ]);
      setAdminProducts(prods);
      setOrders(ords);
      setCustomRequests(reqs);

      const editMap: Record<string, { price: string; stock: string }> = {};
      prods.forEach((p) => {
        editMap[p.id] = { price: String(p.basePrice), stock: String(p.stock) };
      });
      setQuickEdits(editMap);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Failed to load admin data.', 'error');
    } finally {
      setLoadingAdminData(false);
    }
  }, [isAdmin, showToast]);

  useEffect(() => {
    if (isAdmin) {
      loadAdminWorkspace();
    }
  }, [isAdmin, loadAdminWorkspace]);

  const handleEmailPasswordLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setLoggingIn(true);
    try {
      await signInWithEmailAndPassword(auth, loginEmail.trim(), loginPassword);
      showToast('Signed in successfully.');
    } catch (err) {
      const msg = err instanceof Error ? err.message : 'Sign in failed.';
      if (msg.includes('operation-not-allowed')) {
        setAuthError(
          'Email/Password sign-in is not yet enabled in Firebase Console -> Authentication -> Sign-in method. You can enable it there, or use Google Sign-In below.'
        );
      } else {
        setAuthError('Invalid email or password. Ensure your admin email is verified.');
      }
    } finally {
      setLoggingIn(false);
    }
  };

  const handleGoogleLogin = async () => {
    setAuthError('');
    setLoggingIn(true);
    try {
      await signInWithPopup(auth, googleProvider);
      showToast('Signed in with Google.');
    } catch (err) {
      setAuthError(err instanceof Error ? err.message : 'Google sign-in failed.');
    } finally {
      setLoggingIn(false);
    }
  };

  const handleSeedCatalog = async () => {
    try {
      await seedDatabaseIfNeeded(true);
      await loadAdminWorkspace();
      await refreshStore();
      showToast('Starter catalog (12 artworks & default settings) synced to Firestore.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Seeding failed.', 'error');
    }
  };

  const handleSaveProduct = async (product: Product, isNew: boolean) => {
    await saveProduct(product, isNew);
    await loadAdminWorkspace();
    await refreshStore();
    showToast(isNew ? `Created ${product.name}.` : `Updated ${product.name}.`);
  };

  const handleQuickSave = async (productId: string) => {
    const vals = quickEdits[productId];
    if (!vals) return;
    const priceNum = Math.max(0, Number(vals.price) || 0);
    const stockNum = Math.max(0, Math.floor(Number(vals.stock) || 0));
    await quickUpdateProduct(productId, { basePrice: priceNum, stock: stockNum });
    await loadAdminWorkspace();
    await refreshStore();
    showToast('Quick-edited price and stock.');
  };

  const handleToggleProductField = async (
    product: Product,
    field: 'active' | 'featured' | 'trending'
  ) => {
    await quickUpdateProduct(product.id, { [field]: !product[field] });
    await loadAdminWorkspace();
    await refreshStore();
  };

  const handleDeleteProduct = async (product: Product) => {
    await deleteProduct(product.id);
    await loadAdminWorkspace();
    await refreshStore();
    showToast(`Deleted ${product.name}.`);
  };

  const handleOrderStatusChange = async (order: Order, nextStatus: OrderStatus) => {
    const nextPayStatus = nextStatus === 'Paid' || nextStatus === 'Delivered' ? 'Paid' : order.paymentStatus;
    await updateOrderStatus(order.orderNumber, nextStatus, nextPayStatus);
    setOrders((prev) =>
      prev.map((o) =>
        o.orderNumber === order.orderNumber
          ? { ...o, status: nextStatus, paymentStatus: nextPayStatus }
          : o
      )
    );
    showToast(`Order ${order.orderNumber} updated to ${nextStatus}.`);
  };

  const handlePortraitStatusChange = async (req: CustomRequest, nextStatus: CustomRequestStatus) => {
    await updateCustomRequestStatus(req.requestNumber, nextStatus);
    setCustomRequests((prev) =>
      prev.map((r) => (r.requestNumber === req.requestNumber ? { ...r, status: nextStatus } : r))
    );
    showToast(`Request ${req.requestNumber} marked ${nextStatus}.`);
  };

  const handleHeroImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingHero(true);
    try {
      const url = await uploadImageFile(file, 'hero');
      setDraftSettings((prev) => ({ ...prev, heroImageUrl: url }));
      showToast('Hero image uploaded.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Upload failed.', 'error');
    } finally {
      setUploadingHero(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingSettings(true);
    try {
      await saveSettings(draftSettings);
      await refreshStore();
      showToast('Store settings saved.');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Could not save settings.', 'error');
    } finally {
      setSavingSettings(false);
    }
  };

  const totalSales = useMemo(
    () => orders.filter((o) => o.status !== 'Cancelled').reduce((sum, o) => sum + o.total, 0),
    [orders]
  );
  const pendingOrdersCount = useMemo(
    () => orders.filter((o) => o.status === 'Pending' || o.status === 'Paid').length,
    [orders]
  );
  const lowStockProducts = useMemo(
    () => adminProducts.filter((p) => p.stock <= 3),
    [adminProducts]
  );

  const filteredAdminProducts = useMemo(() => {
    if (!productSearch.trim()) return adminProducts;
    const q = productSearch.toLowerCase();
    return adminProducts.filter(
      (p) => p.name.toLowerCase().includes(q) || p.category.toLowerCase().includes(q)
    );
  }, [adminProducts, productSearch]);

  const filteredOrders = useMemo(() => {
    return orders.filter((o) => {
      const statusOk = orderStatusFilter === 'All' || o.status === orderStatusFilter;
      const q = orderSearch.trim().toLowerCase();
      const searchOk =
        !q ||
        o.orderNumber.toLowerCase().includes(q) ||
        o.customerName.toLowerCase().includes(q) ||
        o.customerEmail.toLowerCase().includes(q);
      return statusOk && searchOk;
    });
  }, [orders, orderStatusFilter, orderSearch]);

  // --- Auth Loading Gate ---
  if (!authReady) {
    return (
      <div className="min-h-[60vh] flex items-center justify-center">
        <p className="text-sm text-[#78716C]">Verifying studio session...</p>
      </div>
    );
  }

  // --- Login View ---
  if (!user) {
    return (
      <div className="max-w-md mx-auto px-4 py-16 sm:py-24">
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-8 shadow-sm">
          <p className="text-xs uppercase tracking-[0.14em] text-[#B4532A] font-medium mb-1">
            Protected Studio Portal
          </p>
          <h1 className="font-serif text-3xl text-[#1C1917] mb-2">Curator Admin Login</h1>
          <p className="text-sm text-[#57534E] mb-6">
            Sign in with an authorised admin account ({BOOTSTRAPPED_ADMIN_EMAIL}) to manage inventory, orders, and custom commissions.
          </p>

          {authError && (
            <div className="mb-5 p-3.5 rounded-lg bg-[#FDF2F0] border border-[#D98276] text-xs text-[#7A2319] leading-relaxed">
              {authError}
            </div>
          )}

          <form onSubmit={handleEmailPasswordLogin} className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Admin Email</label>
              <input
                type="email"
                required
                value={loginEmail}
                onChange={(e) => setLoginEmail(e.target.value)}
                placeholder="admin@articulateart.ng"
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-[#44403C] mb-1">Password</label>
              <input
                type="password"
                required
                value={loginPassword}
                onChange={(e) => setLoginPassword(e.target.value)}
                placeholder="••••••••"
                className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
              />
            </div>
            <button
              type="submit"
              disabled={loggingIn}
              className="w-full py-3 rounded-lg bg-[#1C1917] text-white text-sm font-medium hover:bg-[#B4532A] transition-colors disabled:opacity-60"
            >
              {loggingIn ? 'Signing in...' : 'Sign In with Email'}
            </button>
          </form>

          <div className="my-5 flex items-center gap-3 text-xs text-[#A8A29E]">
            <span className="flex-1 h-px bg-[#E6DFD5]" />
            <span>or</span>
            <span className="flex-1 h-px bg-[#E6DFD5]" />
          </div>

          <button
            type="button"
            onClick={handleGoogleLogin}
            disabled={loggingIn}
            className="w-full py-3 rounded-lg border border-[#D6CFC5] bg-white text-sm font-medium text-[#1C1917] hover:bg-[#FAF8F5] transition-colors"
          >
            Continue with Google ({BOOTSTRAPPED_ADMIN_EMAIL})
          </button>

          <p className="mt-5 text-[11px] text-[#78716C] leading-relaxed">
            Note: Google Sign-In is ready immediately. To use Email & Password login, enable the Email/Password provider in Firebase Console under Authentication → Sign-in method.
          </p>
        </div>
      </div>
    );
  }

  // --- Unauthorized Non-Admin User ---
  if (!isAdmin) {
    return (
      <div className="max-w-md mx-auto px-4 py-20 text-center">
        <div className="bg-white border border-[#E6DFD5] rounded-2xl p-8">
          <AlertTriangle className="w-8 h-8 text-[#B43C2A] mx-auto mb-3" />
          <h1 className="font-serif text-3xl text-[#1C1917] mb-2">Admin Access Required</h1>
          <p className="text-sm text-[#57534E] mb-6">
            Signed in as <span className="font-medium text-[#1C1917]">{user.email}</span>, which does not have curator admin permissions.
          </p>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="px-6 py-2.5 rounded-lg bg-[#1C1917] text-white text-sm font-medium hover:bg-[#B4532A]"
          >
            Sign Out
          </button>
        </div>
      </div>
    );
  }

  const tabs: { id: AdminTab; label: string; icon: React.ReactNode }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: <LayoutDashboard className="w-4 h-4" /> },
    { id: 'products', label: 'Products', icon: <Package className="w-4 h-4" /> },
    { id: 'orders', label: 'Orders', icon: <ShoppingBag className="w-4 h-4" /> },
    { id: 'portraits', label: 'Custom Portraits', icon: <Palette className="w-4 h-4" /> },
    { id: 'site-editor', label: 'Site Editor', icon: <Edit3 className="w-4 h-4" /> },
    { id: 'settings', label: 'Settings', icon: <SettingsIcon className="w-4 h-4" /> },
  ];

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
      {/* Top Admin Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-[#E6DFD5] mb-8 no-print">
        <div>
          <p className="text-xs uppercase tracking-[0.14em] text-[#B4532A] font-medium">
            Articulate Art Studio
          </p>
          <h1 className="font-serif text-3xl sm:text-4xl text-[#1C1917]">Curator Admin</h1>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-xs text-[#78716C] hidden sm:inline">{user.email}</span>
          <button
            type="button"
            onClick={loadAdminWorkspace}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-[#D6CFC5] bg-white text-xs font-medium hover:bg-[#F2EDE6]"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loadingAdminData ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <button
            type="button"
            onClick={() => signOut(auth)}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#1C1917] text-white text-xs font-medium hover:bg-[#B43C2A]"
          >
            <LogOut className="w-3.5 h-3.5" />
            Sign Out
          </button>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex flex-wrap gap-2 mb-8 no-print">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            type="button"
            onClick={() => setActiveTab(tab.id)}
            className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap ${
              activeTab === tab.id
                ? 'bg-[#1C1917] text-[#FAF8F5]'
                : 'bg-white border border-[#E6DFD5] text-[#57534E] hover:text-[#1C1917]'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: DASHBOARD */}
      {activeTab === 'dashboard' && (
        <div className="space-y-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6">
              <p className="text-xs text-[#78716C]">Total Sales</p>
              <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-[#1C1917]">
                {formatNaira(totalSales)}
              </p>
            </div>
            <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6">
              <p className="text-xs text-[#78716C]">Total Orders</p>
              <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-[#1C1917]">
                {orders.length}
              </p>
            </div>
            <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6">
              <p className="text-xs text-[#78716C]">Pending / Awaiting Dispatch</p>
              <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-[#B4532A]">
                {pendingOrdersCount}
              </p>
            </div>
            <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6">
              <p className="text-xs text-[#78716C]">Low-Stock Alerts (≤ 3)</p>
              <p className="mt-2 font-mono tabular-nums text-3xl font-semibold text-[#B43C2A]">
                {lowStockProducts.length}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
            {/* Low Stock Alerts */}
            <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6">
              <h2 className="font-serif text-2xl text-[#1C1917] mb-4">Low-Stock Alerts</h2>
              {lowStockProducts.length === 0 ? (
                <p className="text-sm text-[#78716C]">All active prints are well stocked.</p>
              ) : (
                <div className="divide-y divide-[#F2EDE6]">
                  {lowStockProducts.map((p) => (
                    <div key={p.id} className="py-3 flex items-center justify-between gap-4">
                      <div className="flex items-center gap-3 min-w-0">
                        <div className="w-10 h-12 rounded bg-[#F2EDE6] overflow-hidden shrink-0">
                          <SafeImage src={p.images[0]} alt={p.name} className="w-full h-full object-cover" />
                        </div>
                        <div className="min-w-0">
                          <p className="text-sm font-medium text-[#1C1917] truncate">{p.name}</p>
                          <p className="text-xs text-[#78716C]">{p.category}</p>
                        </div>
                      </div>
                      <span className="font-mono tabular-nums text-xs font-semibold text-[#B43C2A]">
                        {p.stock} left
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Recent Orders */}
            <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6">
              <h2 className="font-serif text-2xl text-[#1C1917] mb-4">Recent Orders</h2>
              {orders.length === 0 ? (
                <p className="text-sm text-[#78716C]">No orders placed yet.</p>
              ) : (
                <div className="divide-y divide-[#F2EDE6]">
                  {orders.slice(0, 5).map((ord) => (
                    <div key={ord.orderNumber} className="py-3 flex items-center justify-between gap-4">
                      <div>
                        <p className="text-sm font-medium text-[#1C1917]">
                          <span className="font-mono">{ord.orderNumber}</span> · {ord.customerName}
                        </p>
                        <p className="text-xs text-[#78716C]">
                          {ord.state} · {ord.status}
                        </p>
                      </div>
                      <span className="font-mono tabular-nums text-sm font-semibold text-[#1C1917]">
                        {formatNaira(ord.total)}
                      </span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: PRODUCTS */}
      {activeTab === 'products' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="relative max-w-sm w-full">
              <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={productSearch}
                onChange={(e) => setProductSearch(e.target.value)}
                placeholder="Search products..."
                className="w-full bg-white border border-[#D6CFC5] rounded-lg pl-10 pr-3 py-2.5 text-sm"
              />
            </div>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleSeedCatalog}
                className="px-4 py-2.5 rounded-lg border border-[#D6CFC5] bg-white text-xs font-medium text-[#1C1917] hover:bg-[#F2EDE6]"
              >
                Seed 12 Starter Products
              </button>
              <button
                type="button"
                onClick={() => setEditingProduct(null)}
                className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-lg bg-[#B4532A] text-white text-sm font-medium hover:bg-[#96421F]"
              >
                <Plus className="w-4 h-4" />
                Add Artwork
              </button>
            </div>
          </div>

          <div className="bg-white border border-[#E6DFD5] rounded-2xl overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#E6DFD5] text-xs uppercase tracking-wider text-[#78716C]">
                  <th className="py-3.5 px-4">Artwork</th>
                  <th className="py-3.5 px-4">Category</th>
                  <th className="py-3.5 px-4">Quick Price (₦)</th>
                  <th className="py-3.5 px-4">Quick Stock</th>
                  <th className="py-3.5 px-4">Flags</th>
                  <th className="py-3.5 px-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EDE6] text-sm">
                {filteredAdminProducts.map((p) => {
                  const qe = quickEdits[p.id] || {
                    price: String(p.basePrice),
                    stock: String(p.stock),
                  };
                  const dirty =
                    qe.price !== String(p.basePrice) || qe.stock !== String(p.stock);
                  return (
                    <tr key={p.id} className="hover:bg-[#FAF8F5]">
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-3">
                          <div className="w-11 h-14 rounded overflow-hidden bg-[#F2EDE6] shrink-0">
                            <SafeImage src={p.images[0]} alt={p.name} className="w-full h-full object-cover" />
                          </div>
                          <div>
                            <p className="font-medium text-[#1C1917]">{p.name}</p>
                            <p className="text-xs text-[#78716C]">
                              {p.colorVariants?.length || 0} colour(s) · {p.sizes.length} size(s)
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-[#57534E]">{p.category}</td>
                      <td className="py-3.5 px-4">
                        <input
                          type="number"
                          min={0}
                          value={qe.price}
                          onChange={(e) =>
                            setQuickEdits((prev) => ({
                              ...prev,
                              [p.id]: { ...qe, price: e.target.value },
                            }))
                          }
                          className="w-28 bg-[#FAF8F5] border border-[#D6CFC5] rounded px-2.5 py-1.5 text-xs font-mono tabular-nums"
                        />
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex items-center gap-2">
                          <input
                            type="number"
                            min={0}
                            value={qe.stock}
                            onChange={(e) =>
                              setQuickEdits((prev) => ({
                                ...prev,
                                [p.id]: { ...qe, stock: e.target.value },
                              }))
                            }
                            className="w-20 bg-[#FAF8F5] border border-[#D6CFC5] rounded px-2.5 py-1.5 text-xs font-mono tabular-nums"
                          />
                          {dirty && (
                            <button
                              type="button"
                              onClick={() => handleQuickSave(p.id)}
                              className="px-2.5 py-1 rounded bg-[#1C1917] text-white text-xs hover:bg-[#B4532A]"
                            >
                              Save
                            </button>
                          )}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="flex flex-wrap gap-2 text-xs">
                          <button
                            type="button"
                            onClick={() => handleToggleProductField(p, 'active')}
                            className={`px-2 py-1 rounded border ${
                              p.active
                                ? 'border-[#2D6A4F] text-[#2D6A4F] bg-[#EEF7F2]'
                                : 'border-[#D6CFC5] text-[#78716C]'
                            }`}
                          >
                            {p.active ? 'Active' : 'Hidden'}
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleProductField(p, 'trending')}
                            className={`px-2 py-1 rounded border ${
                              p.trending
                                ? 'border-[#B4532A] text-[#B4532A] bg-[#FDF2EE]'
                                : 'border-[#D6CFC5] text-[#78716C]'
                            }`}
                          >
                            Trending
                          </button>
                        </div>
                      </td>
                      <td className="py-3.5 px-4 text-right">
                        <div className="inline-flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => setEditingProduct(p)}
                            className="p-2 text-[#57534E] hover:text-[#1C1917]"
                            aria-label={`Edit ${p.name}`}
                          >
                            <Edit3 className="w-4 h-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteProduct(p)}
                            className="p-2 text-[#78716C] hover:text-[#B43C2A]"
                            aria-label={`Delete ${p.name}`}
                          >
                            <Trash2 className="w-4 h-4" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* TAB 3: ORDERS */}
      {activeTab === 'orders' && (
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row gap-3 justify-between no-print">
            <div className="relative max-w-sm w-full">
              <Search className="w-4 h-4 text-[#78716C] absolute left-3.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search order number, name, email..."
                className="w-full bg-white border border-[#D6CFC5] rounded-lg pl-10 pr-3 py-2.5 text-sm"
              />
            </div>

            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className="bg-white border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
            >
              <option value="All">All Order Statuses</option>
              {ORDER_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>

          {filteredOrders.length === 0 ? (
            <div className="bg-white border border-[#E6DFD5] rounded-2xl p-12 text-center text-sm text-[#78716C]">
              No matching orders found.
            </div>
          ) : (
            <div className="space-y-4">
              {filteredOrders.map((ord) => (
                <div
                  key={ord.orderNumber}
                  className="bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-4"
                >
                  <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#F2EDE6]">
                    <div>
                      <div className="flex items-center gap-3">
                        <span className="font-mono font-semibold text-base text-[#1C1917]">
                          {ord.orderNumber}
                        </span>
                        <span className="text-xs text-[#78716C]">
                          {formatTimestamp(ord.createdAt)}
                        </span>
                      </div>
                      <p className="text-sm text-[#44403C] mt-1">
                        {ord.customerName} · {ord.customerEmail} · {ord.customerPhone}
                      </p>
                      <p className="text-xs text-[#78716C] mt-0.5">
                        {ord.deliveryAddress}, {ord.city}, {ord.state}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-3">
                      <div className="text-right mr-2">
                        <p className="font-mono tabular-nums font-semibold text-[#1C1917]">
                          {formatNaira(ord.total)}
                        </p>
                        <p className="text-xs text-[#78716C]">
                          {ord.paymentMethod} ({ord.paymentStatus})
                        </p>
                      </div>

                      <select
                        value={ord.status}
                        onChange={(e) =>
                          handleOrderStatusChange(ord, e.target.value as OrderStatus)
                        }
                        className="bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3 py-2 text-xs font-medium text-[#1C1917]"
                      >
                        {ORDER_STATUSES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => setPrintableOrder(ord)}
                        className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg border border-[#D6CFC5] text-xs font-medium text-[#1C1917] hover:bg-[#FAF8F5]"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Print
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                    {ord.items.map((item, idx) => (
                      <div
                        key={idx}
                        className="flex items-center gap-3 bg-[#FAF8F5] border border-[#E6DFD5] rounded-lg p-2.5"
                      >
                        <div className="w-10 h-12 rounded overflow-hidden bg-[#F2EDE6] shrink-0">
                          <SafeImage
                            src={item.image}
                            alt={item.name}
                            className="w-full h-full object-cover"
                          />
                        </div>
                        <div className="min-w-0 text-xs">
                          <p className="font-medium text-[#1C1917] truncate">{item.name}</p>
                          <p className="text-[#78716C] truncate">
                            {item.colorName} · {item.sizeLabel}
                          </p>
                          <p className="font-mono text-[#1C1917] mt-0.5">
                            Qty {item.quantity} × {formatNaira(item.unitPrice)}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 4: CUSTOM PORTRAITS */}
      {activeTab === 'portraits' && (
        <div className="space-y-4">
          {customRequests.length === 0 ? (
            <div className="bg-white border border-[#E6DFD5] rounded-2xl p-12 text-center text-sm text-[#78716C]">
              No custom portrait commissions submitted yet.
            </div>
          ) : (
            customRequests.map((req) => (
              <div
                key={req.requestNumber}
                className="bg-white border border-[#E6DFD5] rounded-2xl p-6 space-y-4"
              >
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#F2EDE6]">
                  <div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono font-semibold text-[#1C1917]">
                        {req.requestNumber}
                      </span>
                      <span className="text-xs text-[#B4532A] font-medium">{req.style}</span>
                      <span className="text-xs text-[#78716C]">{formatTimestamp(req.createdAt)}</span>
                    </div>
                    <p className="text-sm text-[#44403C] mt-1">
                      {req.customerName} · {req.customerEmail} · {req.customerPhone}
                    </p>
                    <p className="text-xs text-[#78716C] mt-0.5">
                      Format: {req.size} · Paid {formatNaira(req.amountPaid)} of{' '}
                      {formatNaira(req.price)} ({req.paymentStatus})
                    </p>
                  </div>

                  <select
                    value={req.status}
                    onChange={(e) =>
                      handlePortraitStatusChange(req, e.target.value as CustomRequestStatus)
                    }
                    className="bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3 py-2 text-xs font-medium text-[#1C1917] self-start"
                  >
                    {PORTRAIT_STATUSES.map((st) => (
                      <option key={st} value={st}>
                        {st}
                      </option>
                    ))}
                  </select>
                </div>

                {req.notes && (
                  <p className="text-sm text-[#44403C] bg-[#FAF8F5] border border-[#E6DFD5] rounded-lg p-3.5">
                    Notes: {req.notes}
                  </p>
                )}

                <div className="flex flex-wrap gap-4">
                  {req.photoUrls.map((url, idx) => (
                    <div
                      key={`${url}-${idx}`}
                      className="w-32 bg-[#FAF8F5] border border-[#E6DFD5] rounded-xl overflow-hidden"
                    >
                      <div className="aspect-[3/4]">
                        <SafeImage
                          src={url}
                          alt={`Customer upload ${idx + 1}`}
                          className="w-full h-full object-cover"
                        />
                      </div>
                      <a
                        href={url}
                        download={`${req.requestNumber}-photo-${idx + 1}.jpg`}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-[#1C1917] hover:bg-[#F2EDE6] border-t border-[#E6DFD5]"
                      >
                        <Download className="w-3.5 h-3.5 text-[#B4532A]" />
                        Download
                      </a>
                    </div>
                  ))}
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 5: SITE EDITOR */}
      {activeTab === 'site-editor' && (
        <SiteEditorPanel
          draftSettings={draftSettings}
          setDraftSettings={setDraftSettings}
          categories={categories}
          onSaved={refreshStore}
        />
      )}

      {/* TAB 6: SETTINGS */}
      {activeTab === 'settings' && (
        <form onSubmit={handleSaveSettings} className="space-y-8">
          <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-2xl text-[#1C1917]">Storefront & Payment Controls</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  Top Announcement Bar Text
                </label>
                <input
                  type="text"
                  value={draftSettings.announcementText}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, announcementText: e.target.value }))
                  }
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  Free Delivery Threshold (₦)
                </label>
                <input
                  type="number"
                  min={0}
                  value={draftSettings.freeDeliveryThreshold}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({
                      ...prev,
                      freeDeliveryThreshold: Number(e.target.value),
                    }))
                  }
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm font-mono"
                />
              </div>

              <div className="flex items-center pt-5">
                <label className="inline-flex items-center gap-2.5 text-sm font-medium text-[#1C1917] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={draftSettings.payOnDeliveryEnabled}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        payOnDeliveryEnabled: e.target.checked,
                      }))
                    }
                    className="accent-[#B4532A] w-4 h-4"
                  />
                  Enable “Pay on Delivery” at Checkout
                </label>
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-2xl text-[#1C1917]">Hero Banner & Contact Details</h2>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#44403C] mb-1">Hero Headline</label>
                <input
                  type="text"
                  value={draftSettings.heroHeadline}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, heroHeadline: e.target.value }))
                  }
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-medium text-[#44403C] mb-1">
                  Hero Subheadline
                </label>
                <textarea
                  rows={2}
                  value={draftSettings.heroSubheadline}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, heroSubheadline: e.target.value }))
                  }
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Hero CTA Label</label>
                <input
                  type="text"
                  value={draftSettings.heroCtaText}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, heroCtaText: e.target.value }))
                  }
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Hero Banner Image</label>
                <div className="flex items-center gap-3">
                  <label className="inline-flex items-center gap-1.5 px-3.5 py-2.5 rounded-lg border border-[#D6CFC5] bg-[#FAF8F5] text-xs font-medium cursor-pointer hover:bg-[#F2EDE6]">
                    <ImagePlus className="w-4 h-4 text-[#B4532A]" />
                    {uploadingHero ? 'Uploading...' : 'Upload Hero Image'}
                    <input
                      type="file"
                      accept="image/jpeg,image/png,image/webp"
                      onChange={handleHeroImageUpload}
                      className="hidden"
                    />
                  </label>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Contact Email</label>
                <input
                  type="email"
                  value={draftSettings.contactEmail}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, contactEmail: e.target.value }))
                  }
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Contact Phone</label>
                <input
                  type="text"
                  value={draftSettings.contactPhone}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, contactPhone: e.target.value }))
                  }
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Studio Address</label>
                <input
                  type="text"
                  value={draftSettings.studioAddress}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, studioAddress: e.target.value }))
                  }
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-[#44403C] mb-1">Instagram Handle</label>
                <input
                  type="text"
                  value={draftSettings.instagramHandle}
                  onChange={(e) =>
                    setDraftSettings((prev) => ({ ...prev, instagramHandle: e.target.value }))
                  }
                  className="w-full bg-[#FAF8F5] border border-[#D6CFC5] rounded-lg px-3.5 py-2.5 text-sm"
                />
              </div>
            </div>
          </div>

          <div className="bg-white border border-[#E6DFD5] rounded-2xl p-6 sm:p-8 space-y-5">
            <h2 className="font-serif text-2xl text-[#1C1917]">Delivery Fees by State (₦)</h2>
            <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
              {NIGERIAN_STATES.map((st) => (
                <div key={st} className="bg-[#FAF8F5] border border-[#E6DFD5] rounded-lg p-3">
                  <label className="block text-xs font-medium text-[#57534E] mb-1">{st}</label>
                  <input
                    type="number"
                    min={0}
                    value={draftSettings.deliveryFees[st] ?? 6000}
                    onChange={(e) =>
                      setDraftSettings((prev) => ({
                        ...prev,
                        deliveryFees: {
                          ...prev.deliveryFees,
                          [st]: Number(e.target.value),
                        },
                      }))
                    }
                    className="w-full bg-white border border-[#D6CFC5] rounded px-2.5 py-1.5 text-xs font-mono tabular-nums"
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingSettings}
              className="px-7 py-3.5 rounded-lg bg-[#B4532A] text-white text-sm font-medium hover:bg-[#96421F] disabled:opacity-60"
            >
              {savingSettings ? 'Saving Settings...' : 'Save All Settings'}
            </button>
          </div>
        </form>
      )}

      {/* Product Add/Edit Modal */}
      {editingProduct !== undefined && (
        <ProductFormModal
          initialProduct={editingProduct}
          onClose={() => setEditingProduct(undefined)}
          onSave={handleSaveProduct}
        />
      )}

      {/* Printable Order Invoice Modal */}
      {printableOrder && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-8 shadow-2xl space-y-6">
            <div className="flex items-start justify-between border-b border-[#E6DFD5] pb-4">
              <div>
                <h2 className="font-serif text-3xl text-[#1C1917]">Articulate Art — Order Sheet</h2>
                <p className="font-mono text-sm text-[#57534E] mt-1">
                  Order #{printableOrder.orderNumber} · {formatTimestamp(printableOrder.createdAt)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setPrintableOrder(null)}
                className="no-print p-2 text-[#57534E] hover:text-[#1C1917]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-6 text-sm">
              <div>
                <p className="text-xs uppercase tracking-wider text-[#78716C] mb-1">Customer</p>
                <p className="font-medium text-[#1C1917]">{printableOrder.customerName}</p>
                <p className="text-[#57534E]">{printableOrder.customerPhone}</p>
                <p className="text-[#57534E]">{printableOrder.customerEmail}</p>
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider text-[#78716C] mb-1">Ship To</p>
                <p className="text-[#1C1917]">{printableOrder.deliveryAddress}</p>
                <p className="text-[#57534E]">
                  {printableOrder.city}, {printableOrder.state}
                </p>
                <p className="text-xs text-[#78716C] mt-1">
                  Status: {printableOrder.status} ({printableOrder.paymentMethod})
                </p>
              </div>
            </div>

            <table className="w-full text-left text-sm border-t border-b border-[#E6DFD5]">
              <thead>
                <tr className="text-xs text-[#78716C] border-b border-[#F2EDE6]">
                  <th className="py-2.5">Artwork</th>
                  <th className="py-2.5">Colour / Size</th>
                  <th className="py-2.5">Qty</th>
                  <th className="py-2.5 text-right">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#F2EDE6]">
                {printableOrder.items.map((it, i) => (
                  <tr key={i}>
                    <td className="py-2.5 font-medium">{it.name}</td>
                    <td className="py-2.5 text-[#57534E]">
                      {it.colorName} · {it.sizeLabel}
                    </td>
                    <td className="py-2.5 font-mono">{it.quantity}</td>
                    <td className="py-2.5 text-right font-mono tabular-nums">
                      {formatNaira(it.unitPrice * it.quantity)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>

            <div className="space-y-1 text-sm text-right font-mono tabular-nums">
              <p>Subtotal: {formatNaira(printableOrder.subtotal)}</p>
              <p>Delivery: {formatNaira(printableOrder.deliveryFee)}</p>
              <p className="text-base font-semibold">Total: {formatNaira(printableOrder.total)}</p>
            </div>

            <div className="flex justify-end gap-3 pt-4 border-t border-[#E6DFD5] no-print">
              <button
                type="button"
                onClick={() => setPrintableOrder(null)}
                className="px-4 py-2 rounded-lg border border-[#D6CFC5] text-sm"
              >
                Close
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="inline-flex items-center gap-2 px-5 py-2 rounded-lg bg-[#1C1917] text-white text-sm font-medium"
              >
                <Printer className="w-4 h-4" />
                Print Order
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
