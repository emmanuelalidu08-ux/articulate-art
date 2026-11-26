export type ProductCategory = 'African Art' | 'Cartoon Art';

export interface ProductSize {
  label: string;
  price: number;
}

export interface ColorVariant {
  name: string;
  hex: string;
  images: string[];
  stock: number;
}

export interface Product {
  id: string;
  name: string;
  slug: string;
  description: string;
  category: ProductCategory;
  basePrice: number;
  salePrice?: number | null;
  stock: number;
  sizes: ProductSize[];
  colorVariants: ColorVariant[];
  images: string[];
  featured: boolean;
  trending: boolean;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
}

export interface CartItem {
  cartKey: string;
  productId: string;
  name: string;
  category: ProductCategory;
  sizeLabel: string;
  colorName: string;
  colorHex: string;
  image: string;
  unitPrice: number;
  quantity: number;
  maxStock: number;
}

export type OrderStatus =
  | 'Pending'
  | 'Paid'
  | 'Processing'
  | 'Shipped'
  | 'Delivered'
  | 'Cancelled';

export type PaymentMethod = 'Paystack' | 'Pay on Delivery';
export type PaymentStatus = 'Pending' | 'Paid' | 'Failed';

export interface OrderItem {
  productId: string;
  name: string;
  sizeLabel: string;
  colorName: string;
  colorHex: string;
  image: string;
  unitPrice: number;
  quantity: number;
}

export interface Order {
  id?: string;
  orderNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  deliveryAddress: string;
  city: string;
  state: string;
  items: OrderItem[];
  subtotal: number;
  deliveryFee: number;
  total: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  paymentReference?: string;
  status: OrderStatus;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export type CustomPortraitStyle = 'African Art Style' | 'Cartoon Style' | 'Mixed Heritage';
export type CustomRequestStatus = 'New' | 'In Progress' | 'Completed' | 'Delivered';

export interface CustomRequest {
  id?: string;
  requestNumber: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  style: CustomPortraitStyle;
  size: string;
  price: number;
  paymentOption: 'Deposit (50%)' | 'Full Payment';
  amountPaid: number;
  paymentStatus: 'Unpaid' | 'Deposit Paid' | 'Paid in Full';
  paymentReference?: string;
  photoUrls: string[];
  notes?: string;
  status: CustomRequestStatus;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface AfricanProverb {
  id: string;
  quote: string;
  origin: string;
  reflection: string;
}

export interface CustomPortraitExample {
  id: string;
  title: string;
  style: string;
  beforeImageUrl: string;
  beforeCaption: string;
  afterImageUrl: string;
  afterCaption: string;
  description?: string;
}

export interface ThemeSettings {
  primaryBgColor: string;
  surfaceColor: string;
  secondaryBgColor: string;
  textColor: string;
  mutedTextColor: string;
  accentColor: string;
  accentHoverColor: string;
  goldAccentColor: string;
  headerBgColor: string;
  headerTextColor: string;
  announcementBgColor: string;
  announcementTextColor: string;
  portraitSectionBgColor: string;
  portraitSectionTextColor: string;
  footerBgColor: string;
  footerTextColor: string;
}

export interface SiteContentSettings {
  brandName: string;
  navShopLabel: string;
  navCollectionsLabel: string;
  navPortraitLabel: string;
  navFavoritesLabel: string;
  navAdminLabel: string;
  headerBagLabel: string;
  searchPlaceholder: string;
  trendingKicker: string;
  trendingTitle: string;
  collectionsKicker: string;
  collectionsTitle: string;
  newArrivalsKicker: string;
  newArrivalsTitle: string;
  newArrivalsCtaText: string;
  portraitSpotlightKicker: string;
  portraitSpotlightTitle: string;
  portraitSpotlightBody: string;
  portraitSpotlightCtaText: string;
  portraitBeforeImageUrl: string;
  portraitBeforeCaption: string;
  portraitAfterImageUrl: string;
  portraitAfterCaption: string;
  proverbKicker: string;
  proverbTitle: string;
  newsletterTitle: string;
  newsletterSubtitle: string;
  newsletterButtonText: string;
  footerTagline: string;
  footerLinksHeading: string;
  footerContactHeading: string;
  footerCopyrightText: string;
  footerNoteText: string;
  footerStaffLoginLabel?: string;
}

export interface StoreSettings {
  announcementText: string;
  freeDeliveryThreshold: number;
  heroHeadline: string;
  heroSubheadline: string;
  heroCtaText: string;
  heroImageUrl: string;
  payOnDeliveryEnabled: boolean;
  deliveryFees: Record<string, number>;
  contactEmail: string;
  contactPhone: string;
  studioAddress: string;
  instagramHandle: string;
  theme: ThemeSettings;
  siteContent: SiteContentSettings;
  proverbs: AfricanProverb[];
  portraitExamples: CustomPortraitExample[];
  updatedAt?: unknown;
}

export interface AdminUser {
  uid: string;
  email: string;
  name?: string;
  role: 'admin' | 'customer';
  createdAt?: unknown;
}
