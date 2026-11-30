import fs from 'node:fs';
import path from 'node:path';

export type FileFormat = 'SKP' | 'FBX' | 'OBJ' | 'GLB' | 'GLTF' | 'BLEND' | 'ZIP';
export type PaymentMode = 'test_mode' | 'configured';
export type PaymentStatus = 'pending_test' | 'awaiting_payment' | 'paid' | 'cancelled';
export type OrderStatus = 'pending' | 'processing' | 'completed' | 'cancelled';

export interface StoredCategory {
  id: string;
  slug: string;
  nameEn: string;
  nameAr: string;
  descriptionEn: string;
  descriptionAr: string;
  imageUrl?: string;
  sortOrder: number;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface StoredProduct {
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
  assignedToAssistant?: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface StoredProductAsset {
  productId: string;
  storagePath?: string;
  downloadUrl?: string;
  fileName: string;
  fileSize: string;
  updatedAt?: string;
}

export interface StoredOrderItem {
  productId: string;
  productCode: string;
  nameEn: string;
  nameAr: string;
  priceEgp: number;
}

export interface StoredOrder {
  id: string;
  orderNumber: string;
  userId: string;
  customerName: string;
  items: StoredOrderItem[];
  totalEgp: number;
  currency: 'EGP';
  paymentMode: PaymentMode;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  notes?: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface StoredDownloadPermission {
  id: string;
  userId: string;
  productId: string;
  productCode?: string;
  productNameEn?: string;
  productNameAr?: string;
  orderId?: string;
  enabled: boolean;
  grantedBy: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface StoredContactMessage {
  id: string;
  name: string;
  email: string;
  subject: string;
  message: string;
  userId?: string;
  status: 'new' | 'reviewed' | 'resolved';
  createdAt?: string;
}

export interface StoredCustomerProfileExtra {
  uid: string;
  company?: string;
  phone?: string;
  city?: string;
  country?: string;
  preferredLanguage?: 'ar' | 'en';
  updatedAt?: string;
}

interface MarketplaceDbShape {
  categories: StoredCategory[];
  products: StoredProduct[];
  productAssets: Record<string, StoredProductAsset>;
  orders: StoredOrder[];
  downloadPermissions: StoredDownloadPermission[];
  contactMessages: StoredContactMessage[];
  customerProfiles: Record<string, StoredCustomerProfileExtra>;
}

export const DEFAULT_SERVER_CATEGORIES: StoredCategory[] = [
  {
    id: 'residential',
    slug: 'residential',
    nameEn: 'Residential Buildings',
    nameAr: 'المباني السكنية',
    descriptionEn:
      'Contemporary Egyptian villas, Nile-side residential towers, New Cairo compounds, and courtyard townhouses.',
    descriptionAr:
      'فيلات مصرية معاصرة، أبراج سكنية مطلة على النيل، مجمعات القاهرة الجديدة، ومنازل ذات أفنية داخلية.',
    imageUrl: '/src/assets/images/category_residential_villa_1794768936256.jpg',
    sortOrder: 1,
    active: true,
  },
  {
    id: 'commercial',
    slug: 'commercial',
    nameEn: 'Commercial Buildings',
    nameAr: 'المباني التجارية',
    descriptionEn:
      'Business district towers, corporate headquarters, luxury retail plazas, and mixed-use complexes.',
    descriptionAr:
      'أبراج مناطق الأعمال، المقرات الإدارية، المراكز التجارية الفاخرة، والمجمعات متعددة الاستخدامات.',
    imageUrl: '/src/assets/images/category_commercial_tower_1794768936369.jpg',
    sortOrder: 2,
    active: true,
  },
  {
    id: 'government',
    slug: 'government',
    nameEn: 'Government Buildings',
    nameAr: 'المباني الحكومية',
    descriptionEn:
      'Civic ministries, diplomatic pavilions, municipal courts, and monumental public institutions.',
    descriptionAr:
      'الوزارات، الأجنحة الدبلوماسية، المحاكم والهيئات الرسمية، والمؤسسات العامة الكبرى.',
    imageUrl: '/src/assets/images/hero_egyptian_skyline_1794768934827.jpg',
    sortOrder: 3,
    active: true,
  },
  {
    id: 'mosques',
    slug: 'mosques',
    nameEn: 'Mosques & Religious Buildings',
    nameAr: 'المساجد والمباني الدينية',
    descriptionEn:
      'Contemporary and heritage Egyptian mosques, geometric mashrabiya domes, minarets, and sacred courtyards.',
    descriptionAr:
      'مساجد مصرية معاصرة وتراثية، قباب مشربية هندسية، مآذن، وساحات معمارية روحانية.',
    imageUrl: '/src/assets/images/category_mosque_architecture_1794768937056.jpg',
    sortOrder: 4,
    active: true,
  },
  {
    id: 'schools',
    slug: 'schools',
    nameEn: 'Schools & Educational Buildings',
    nameAr: 'المدارس والمباني التعليمية',
    descriptionEn:
      'University campuses, international schools, architectural research centers, and libraries.',
    descriptionAr:
      'الأحرم الجامعية، المدارس الدولية، مراكز الأبحاث المعمارية، والمكتبات الثقافية.',
    imageUrl: '/src/assets/images/about_ma_studio_1794768938824.jpg',
    sortOrder: 5,
    active: true,
  },
];

export class MarketplaceStore {
  private readonly dbPath: string;
  private state: MarketplaceDbShape;

  constructor(dbPath: string) {
    this.dbPath = dbPath;
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    this.state = this.loadState();
  }

  private loadState(): MarketplaceDbShape {
    try {
      if (fs.existsSync(this.dbPath)) {
        const parsed = JSON.parse(fs.readFileSync(this.dbPath, 'utf-8')) as Partial<MarketplaceDbShape>;
        return {
          categories:
            Array.isArray(parsed.categories) && parsed.categories.length > 0
              ? parsed.categories
              : [...DEFAULT_SERVER_CATEGORIES],
          products: Array.isArray(parsed.products) ? parsed.products : [],
          productAssets: parsed.productAssets || {},
          orders: Array.isArray(parsed.orders) ? parsed.orders : [],
          downloadPermissions: Array.isArray(parsed.downloadPermissions)
            ? parsed.downloadPermissions
            : [],
          contactMessages: Array.isArray(parsed.contactMessages) ? parsed.contactMessages : [],
          customerProfiles: parsed.customerProfiles || {},
        };
      }
    } catch {
      // ignore corrupt db file
    }
    return {
      categories: [...DEFAULT_SERVER_CATEGORIES],
      products: [],
      productAssets: {},
      orders: [],
      downloadPermissions: [],
      contactMessages: [],
      customerProfiles: {},
    };
  }

  private saveState(): void {
    fs.writeFileSync(this.dbPath, JSON.stringify(this.state, null, 2), 'utf-8');
  }

  public getCategories(includeInactive: boolean): StoredCategory[] {
    const list = includeInactive
      ? this.state.categories
      : this.state.categories.filter((c) => c.active);
    return [...list].sort((a, b) => a.sortOrder - b.sortOrder);
  }

  public initDefaultCategories(): StoredCategory[] {
    const now = new Date().toISOString();
    for (const cat of DEFAULT_SERVER_CATEGORIES) {
      if (!this.state.categories.some((c) => c.id === cat.id)) {
        this.state.categories.push({ ...cat, createdAt: now, updatedAt: now });
      }
    }
    this.saveState();
    return this.getCategories(true);
  }

  public saveCategory(cat: StoredCategory, isNew: boolean): StoredCategory {
    const now = new Date().toISOString();
    const idx = this.state.categories.findIndex((c) => c.id === cat.id);
    if (idx >= 0 && !isNew) {
      this.state.categories[idx] = { ...this.state.categories[idx], ...cat, updatedAt: now };
      this.saveState();
      return this.state.categories[idx];
    }
    const created: StoredCategory = {
      ...cat,
      createdAt: now,
      updatedAt: now,
    };
    if (idx >= 0) {
      this.state.categories[idx] = created;
    } else {
      this.state.categories.push(created);
    }
    this.saveState();
    return created;
  }

  public deleteCategory(id: string): void {
    this.state.categories = this.state.categories.filter((c) => c.id !== id);
    this.saveState();
  }

  public getProducts(includeUnpublished: boolean): StoredProduct[] {
    const list = includeUnpublished
      ? this.state.products
      : this.state.products.filter((p) => p.published);
    return [...list].sort(
      (a, b) => Date.parse(b.createdAt || '') - Date.parse(a.createdAt || ''),
    );
  }

  public getProductById(id: string): StoredProduct | null {
    return this.state.products.find((p) => p.id === id) || null;
  }

  public saveProduct(product: StoredProduct, isNew: boolean): StoredProduct {
    const now = new Date().toISOString();
    const idx = this.state.products.findIndex((p) => p.id === product.id);
    if (idx >= 0 && !isNew) {
      this.state.products[idx] = { ...this.state.products[idx], ...product, updatedAt: now };
      this.saveState();
      return this.state.products[idx];
    }
    const record: StoredProduct = {
      ...product,
      createdAt: product.createdAt || now,
      updatedAt: now,
    };
    if (idx >= 0) {
      this.state.products[idx] = record;
    } else {
      this.state.products.unshift(record);
    }
    this.saveState();
    return record;
  }

  public deleteProduct(id: string): void {
    this.state.products = this.state.products.filter((p) => p.id !== id);
    delete this.state.productAssets[id];
    this.saveState();
  }

  public saveProductAsset(asset: StoredProductAsset): StoredProductAsset {
    const record: StoredProductAsset = {
      ...asset,
      updatedAt: new Date().toISOString(),
    };
    this.state.productAssets[asset.productId] = record;
    this.saveState();
    return record;
  }

  public getProductAsset(productId: string): StoredProductAsset | null {
    return this.state.productAssets[productId] || null;
  }

  public createOrder(params: {
    userId: string;
    customerName: string;
    items: StoredOrderItem[];
    notes?: string;
    paymentConfigured: boolean;
  }): StoredOrder {
    const now = new Date().toISOString();
    const d = new Date();
    const y = d.getFullYear().toString().slice(-2);
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    const rand = Math.random().toString(36).slice(2, 6).toUpperCase();
    const orderNumber = `MAB-${y}${m}${day}-${rand}`;
    const id = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
    const totalEgp = params.items.reduce((s, i) => s + Math.max(0, Number(i.priceEgp) || 0), 0);

    const record: StoredOrder = {
      id,
      orderNumber,
      userId: params.userId,
      customerName: params.customerName.trim().slice(0, 120),
      items: params.items,
      totalEgp,
      currency: 'EGP',
      paymentMode: params.paymentConfigured ? 'configured' : 'test_mode',
      paymentStatus: params.paymentConfigured ? 'awaiting_payment' : 'pending_test',
      orderStatus: 'pending',
      notes: params.notes?.trim().slice(0, 500) || undefined,
      createdAt: now,
      updatedAt: now,
    };

    this.state.orders.unshift(record);
    this.saveState();
    return record;
  }

  public getOrdersForUser(userId: string): StoredOrder[] {
    return this.state.orders.filter((o) => o.userId === userId);
  }

  public getAllOrders(): StoredOrder[] {
    return [...this.state.orders];
  }

  public cancelUserOrder(orderId: string, userId: string): StoredOrder | null {
    const order = this.state.orders.find((o) => o.id === orderId && o.userId === userId);
    if (!order || order.orderStatus !== 'pending') return null;
    order.paymentStatus = 'cancelled';
    order.orderStatus = 'cancelled';
    order.updatedAt = new Date().toISOString();
    this.saveState();
    return order;
  }

  public updateOrderStatus(params: {
    orderId: string;
    paymentStatus: PaymentStatus;
    orderStatus: OrderStatus;
    notes?: string;
  }): StoredOrder | null {
    const order = this.state.orders.find((o) => o.id === params.orderId);
    if (!order) return null;
    order.paymentStatus = params.paymentStatus;
    order.orderStatus = params.orderStatus;
    if (params.notes !== undefined) order.notes = params.notes.slice(0, 500);
    order.updatedAt = new Date().toISOString();
    this.saveState();
    return order;
  }

  public getPermissionsForUser(userId: string): StoredDownloadPermission[] {
    return this.state.downloadPermissions.filter((p) => p.userId === userId);
  }

  public getAllPermissions(): StoredDownloadPermission[] {
    return [...this.state.downloadPermissions];
  }

  public hasActivePermission(userId: string, productId: string): boolean {
    const id = `${userId}_${productId}`;
    return Boolean(this.state.downloadPermissions.find((p) => p.id === id && p.enabled));
  }

  public setDownloadPermission(params: {
    userId: string;
    productId: string;
    productCode?: string;
    productNameEn?: string;
    productNameAr?: string;
    orderId?: string;
    enabled: boolean;
    grantedBy: string;
  }): StoredDownloadPermission {
    const now = new Date().toISOString();
    const id = `${params.userId}_${params.productId}`;
    const existing = this.state.downloadPermissions.find((p) => p.id === id);
    if (existing) {
      existing.enabled = params.enabled;
      existing.orderId = params.orderId || existing.orderId || '';
      existing.grantedBy = params.grantedBy;
      existing.updatedAt = now;
      this.saveState();
      return existing;
    }
    const created: StoredDownloadPermission = {
      id,
      userId: params.userId,
      productId: params.productId,
      productCode: params.productCode || '',
      productNameEn: params.productNameEn || '',
      productNameAr: params.productNameAr || '',
      orderId: params.orderId || '',
      enabled: params.enabled,
      grantedBy: params.grantedBy,
      createdAt: now,
      updatedAt: now,
    };
    this.state.downloadPermissions.unshift(created);
    this.saveState();
    return created;
  }

  public saveContactMessage(params: {
    name: string;
    email: string;
    subject: string;
    message: string;
    userId?: string;
  }): StoredContactMessage {
    const record: StoredContactMessage = {
      id: `INQ-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
      name: params.name.trim().slice(0, 120),
      email: params.email.trim().slice(0, 254),
      subject: params.subject.trim().slice(0, 160),
      message: params.message.trim().slice(0, 3000),
      userId: params.userId,
      status: 'new',
      createdAt: new Date().toISOString(),
    };
    this.state.contactMessages.unshift(record);
    this.saveState();
    return record;
  }

  public getContactMessages(): StoredContactMessage[] {
    return [...this.state.contactMessages];
  }

  public updateContactMessageStatus(
    id: string,
    status: 'new' | 'reviewed' | 'resolved',
  ): StoredContactMessage | null {
    const msg = this.state.contactMessages.find((m) => m.id === id);
    if (!msg) return null;
    msg.status = status;
    this.saveState();
    return msg;
  }

  public getCustomerProfileExtra(uid: string): StoredCustomerProfileExtra {
    return this.state.customerProfiles[uid] || { uid };
  }

  public saveCustomerProfileExtra(extra: StoredCustomerProfileExtra): StoredCustomerProfileExtra {
    const merged: StoredCustomerProfileExtra = {
      ...this.state.customerProfiles[extra.uid],
      ...extra,
      updatedAt: new Date().toISOString(),
    };
    this.state.customerProfiles[extra.uid] = merged;
    this.saveState();
    return merged;
  }
}
