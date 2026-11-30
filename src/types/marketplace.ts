export type Language = 'ar' | 'en';

export type UserRole = 'super_admin' | 'assistant_admin' | 'customer';
export type AccountStatus = 'active' | 'suspended' | 'locked';

export interface RbacUser {
  id: string;
  display_name: string;
  email: string;
  username: string;
  phone: string;
  company?: string;
  role: UserRole;
  account_status: AccountStatus;
  created_at: string;
  last_login: string | null;
}

export interface ActivityLogEntry {
  id: string;
  actorId: string;
  actorName: string;
  actorRole: UserRole | 'anonymous';
  action: string;
  severity: 'info' | 'warning' | 'security';
  detail: string;
  ip?: string;
  createdAt: string;
}

export interface AnnouncementRecord {
  id: string;
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  active: boolean;
  createdBy: string;
  createdAt: string;
  updatedAt: string;
}

export interface SecuritySettings {
  maxFailedAttempts: number;
  lockoutMinutes: number;
  rateLimitMaxPer5Min: number;
  adminSessionHours: number;
  customerSessionDays: number;
  requireAdminPin: boolean;
  paymentProviderConfigured: boolean;
  paymentProviderName: string;
}

export interface StaffOverviewStats {
  totalProducts: number;
  publishedProducts: number;
  totalOrders: number;
  pendingOrders: number;
  paidRevenueEgp: number;
  activeLicenses: number;
  totalCustomers: number;
  openInquiries: number;
  activeAnnouncements: number;
}

export type FileFormat = 'SKP' | 'FBX' | 'OBJ' | 'GLB' | 'GLTF' | 'BLEND' | 'ZIP';

export type SoftwarePlatform =
  | 'SketchUp'
  | 'Blender'
  | '3ds Max'
  | 'Unreal Engine'
  | 'Cinema 4D'
  | 'Revit'
  | 'Rhino'
  | 'Maya';

export type BuiltInCategorySlug =
  | 'residential'
  | 'commercial'
  | 'government'
  | 'mosques'
  | 'schools';

export interface CategoryRecord {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  imageUrl?: string;
  sortOrder: number;
  active: boolean;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface Product {
  id: string;
  productCode: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  category: string;
  softwareCompatibility: string[];
  fileFormats: FileFormat[];
  fileSize: string;
  priceEgp: number;
  available: boolean;
  published: boolean;
  featured: boolean;
  previewImages: string[];
  screenshots: string[];
  downloadInfoEn?: string;
  downloadInfoAr?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface ProductAsset {
  productId: string;
  storagePath?: string;
  downloadUrl?: string;
  fileName: string;
  fileSize: string;
  updatedAt?: unknown;
}

export interface CartItem {
  productId: string;
  productCode: string;
  nameEn: string;
  nameAr: string;
  category: string;
  priceEgp: number;
  fileFormats: FileFormat[];
  fileSize: string;
  previewImage?: string;
}

export interface OrderItem {
  productId: string;
  productCode: string;
  nameEn: string;
  nameAr: string;
  priceEgp: number;
}

export type PaymentMode = 'test_mode' | 'configured';
export type PaymentStatus = 'pending_test' | 'awaiting_payment' | 'paid' | 'cancelled';
export type OrderStatus = 'pending' | 'processing' | 'completed' | 'cancelled';

export interface OrderRecord {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  items: OrderItem[];
  totalEgp: number;
  currency: 'EGP';
  paymentMode: PaymentMode;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  notes?: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface DownloadPermission {
  id: string;
  userId: string;
  productId: string;
  productCode?: string;
  productNameEn?: string;
  productNameAr?: string;
  orderId?: string;
  enabled: boolean;
  grantedBy: string;
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomerPublic {
  uid: string;
  displayName: string;
  company?: string;
  preferredLanguage: Language;
  status: 'active' | 'suspended';
  createdAt?: unknown;
  updatedAt?: unknown;
}

export interface CustomerPrivate {
  uid: string;
  email: string;
  phone?: string;
  city?: string;
  country?: string;
  updatedAt?: unknown;
}

export interface ContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  userId?: string;
  status: 'new' | 'reviewed' | 'resolved';
  createdAt?: unknown;
}

export interface SiteSetting {
  id: string;
  paymentProviderConfigured: boolean;
  paymentProviderName?: string;
  testModeEnabled: boolean;
  updatedAt?: unknown;
}

export type ProductSortOption = 'newest' | 'price_asc' | 'price_desc' | 'title';

export interface ProductFilterOptions {
  search: string;
  category: string;
  format: string;
  onlyAvailable: boolean;
  sortBy: ProductSortOption;
  language: Language;
}
