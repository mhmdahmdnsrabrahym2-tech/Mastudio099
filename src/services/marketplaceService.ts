import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  orderBy,
  query,
  serverTimestamp,
  setDoc,
  updateDoc,
  where,
  type Unsubscribe,
} from 'firebase/firestore';
import { getDownloadURL, ref, uploadBytes } from 'firebase/storage';
import { getSessionCsrfToken } from '../contexts/AuthContext';
import { auth, db, handleFirestoreError, OperationType, storage } from '../lib/firebase';
import type {
  AccountStatus,
  ActivityLogEntry,
  AnnouncementRecord,
  CategoryRecord,
  ContactMessage,
  CustomerPrivate,
  CustomerPublic,
  DownloadPermission,
  OrderItem,
  OrderRecord,
  OrderStatus,
  PaymentStatus,
  Product,
  ProductAsset,
  RbacUser,
  SecuritySettings,
  StaffOverviewStats,
  UserRole,
} from '../types/marketplace';
import { DEFAULT_CATEGORIES, generateOrderNumber } from '../utils/marketplace';

async function apiJson<T>(url: string, options: RequestInit = {}): Promise<T> {
  const csrf = getSessionCsrfToken();
  const headers = new Headers(options.headers || {});
  if (csrf) {
    headers.set('x-csrf-token', csrf);
  }
  if (options.body && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  const response = await fetch(url, {
    ...options,
    credentials: 'include',
    headers,
  });
  const data = (await response.json().catch(() => ({}))) as { error?: string } & T;
  if (!response.ok) {
    throw new Error(data.error || `Request failed (${response.status})`);
  }
  const method = (options.method || 'GET').toUpperCase();
  if (method !== 'GET' && typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('ma-marketplace-updated'));
  }
  return data;
}

function mergeById<T extends { id: string }>(primary: T[], secondary: T[]): T[] {
  const map = new Map<string, T>();
  for (const item of secondary) map.set(item.id, item);
  for (const item of primary) map.set(item.id, item);
  return Array.from(map.values());
}

export function subscribePublishedProducts(
  onData: (products: Product[]) => void,
  onError?: (err: Error) => void,
): Unsubscribe {
  let firestoreProducts: Product[] = [];
  let serverProducts: Product[] = [];

  const emitMerged = () => {
    onData(mergeById(serverProducts, firestoreProducts).filter((p) => p.published));
  };

  fetch('/api/products', { credentials: 'include' })
    .then((r) => (r.ok ? r.json() : { products: [] }))
    .then((d: { products?: Product[] }) => {
      serverProducts = Array.isArray(d.products) ? d.products : [];
      emitMerged();
    })
    .catch(() => emitMerged());

  const q = query(collection(db, 'products'), where('published', '==', true));
  return onSnapshot(
    q,
    (snapshot) => {
      firestoreProducts = snapshot.docs.map((d) => d.data() as Product);
      emitMerged();
    },
    (error) => {
      emitMerged();
      try {
        handleFirestoreError(error, OperationType.LIST, 'products');
      } catch (e) {
        onError?.(e as Error);
      }
    },
  );
}

export function subscribeAllProductsAdmin(
  onData: (products: Product[]) => void,
  _onError?: (err: Error) => void,
): Unsubscribe {
  let firestoreProducts: Product[] = [];
  let serverProducts: Product[] = [];

  const emitMerged = () => {
    onData(mergeById(serverProducts, firestoreProducts));
  };

  const refreshServer = () => {
    apiJson<{ products: Product[] }>('/api/admin/products')
      .then((d) => {
        serverProducts = Array.isArray(d.products) ? d.products : [];
        emitMerged();
      })
      .catch(() => emitMerged());
  };
  refreshServer();

  let unsub: Unsubscribe = () => {};
  if (auth.currentUser?.emailVerified) {
    const q = query(collection(db, 'products'), orderBy('createdAt', 'desc'));
    unsub = onSnapshot(
      q,
      (snapshot) => {
        firestoreProducts = snapshot.docs.map((d) => d.data() as Product);
        emitMerged();
      },
      () => emitMerged(),
    );
  }
  return () => unsub();
}

export async function fetchStaffProducts(): Promise<Product[]> {
  const data = await apiJson<{ products: Product[] }>('/api/admin/products');
  return data.products;
}

export async function fetchProductById(productId: string): Promise<Product | null> {
  try {
    const res = await fetch(`/api/products/${encodeURIComponent(productId)}`, {
      credentials: 'include',
    });
    if (res.ok) {
      const data = (await res.json()) as { product?: Product };
      if (data.product) return data.product;
    }
  } catch {
    // Fallback to Firestore
  }
  try {
    const snap = await getDoc(doc(db, 'products', productId));
    if (!snap.exists()) return null;
    return snap.data() as Product;
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, `products/${productId}`);
  }
}

export function subscribeCategories(
  includeInactive: boolean,
  onData: (categories: CategoryRecord[]) => void,
): Unsubscribe {
  let firestoreCats: CategoryRecord[] = [];
  let serverCats: CategoryRecord[] = [];

  const emitMerged = () => {
    const merged = mergeById(serverCats, firestoreCats).sort((a, b) => a.sortOrder - b.sortOrder);
    onData(merged.length > 0 ? merged : includeInactive ? [] : DEFAULT_CATEGORIES);
  };

  const endpoint = includeInactive ? '/api/admin/categories' : '/api/categories';
  fetch(endpoint, { credentials: 'include' })
    .then((r) => (r.ok ? r.json() : { categories: [] }))
    .then((d: { categories?: CategoryRecord[] }) => {
      serverCats = Array.isArray(d.categories) ? d.categories : [];
      emitMerged();
    })
    .catch(() => emitMerged());

  const q = includeInactive
    ? query(collection(db, 'categories'), orderBy('sortOrder', 'asc'))
    : query(collection(db, 'categories'), where('active', '==', true));

  return onSnapshot(
    q,
    (snapshot) => {
      firestoreCats = snapshot.docs.map((d) => d.data() as CategoryRecord);
      emitMerged();
    },
    () => emitMerged(),
  );
}

export async function initializeDefaultCategories(): Promise<CategoryRecord[]> {
  let serverResult: CategoryRecord[] = [];
  if (getSessionCsrfToken()) {
    const res = await apiJson<{ categories: CategoryRecord[] }>('/api/admin/categories/init', {
      method: 'POST',
      body: JSON.stringify({}),
    });
    serverResult = res.categories;
  }
  if (auth.currentUser?.emailVerified) {
    for (const cat of DEFAULT_CATEGORIES) {
      const refDoc = doc(db, 'categories', cat.id);
      try {
        const existing = await getDoc(refDoc);
        if (!existing.exists()) {
          await setDoc(refDoc, {
            ...cat,
            createdAt: serverTimestamp(),
            updatedAt: serverTimestamp(),
          });
        }
      } catch {
        // non-blocking
      }
    }
  }
  return serverResult;
}

export async function saveCategory(
  category: Omit<CategoryRecord, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  if (getSessionCsrfToken()) {
    await apiJson('/api/admin/categories', {
      method: 'POST',
      body: JSON.stringify({ ...category, isNew }),
    });
  }
  if (auth.currentUser?.emailVerified) {
    try {
      if (isNew) {
        await setDoc(doc(db, 'categories', category.id), {
          ...category,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'categories', category.id), {
          slug: category.slug,
          nameEn: category.nameEn,
          nameAr: category.nameAr,
          descriptionEn: category.descriptionEn || '',
          descriptionAr: category.descriptionAr || '',
          imageUrl: category.imageUrl || '',
          sortOrder: category.sortOrder,
          active: category.active,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      if (!getSessionCsrfToken()) {
        throw new Error('Failed to save category.');
      }
    }
  }
}

export async function deleteCategory(categoryId: string): Promise<void> {
  if (getSessionCsrfToken()) {
    await apiJson(`/api/admin/categories/${encodeURIComponent(categoryId)}`, {
      method: 'DELETE',
    });
  }
  if (auth.currentUser?.emailVerified) {
    try {
      await deleteDoc(doc(db, 'categories', categoryId));
    } catch {
      if (!getSessionCsrfToken()) {
        throw new Error('Failed to delete category.');
      }
    }
  }
}

export async function saveProduct(
  product: Omit<Product, 'createdAt' | 'updatedAt'>,
  isNew: boolean,
): Promise<void> {
  if (getSessionCsrfToken()) {
    await apiJson('/api/admin/products', {
      method: 'POST',
      body: JSON.stringify({ ...product, isNew }),
    });
  }
  if (auth.currentUser?.emailVerified) {
    try {
      if (isNew) {
        await setDoc(doc(db, 'products', product.id), {
          ...product,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      } else {
        await updateDoc(doc(db, 'products', product.id), {
          productCode: product.productCode,
          nameEn: product.nameEn,
          nameAr: product.nameAr,
          descriptionEn: product.descriptionEn,
          descriptionAr: product.descriptionAr,
          category: product.category,
          softwareCompatibility: product.softwareCompatibility,
          fileFormats: product.fileFormats,
          fileSize: product.fileSize,
          priceEgp: product.priceEgp,
          available: product.available,
          published: product.published,
          featured: product.featured,
          previewImages: product.previewImages,
          screenshots: product.screenshots,
          downloadInfoEn: product.downloadInfoEn || '',
          downloadInfoAr: product.downloadInfoAr || '',
          updatedAt: serverTimestamp(),
        });
      }
    } catch (error) {
      if (!getSessionCsrfToken()) {
        handleFirestoreError(error, isNew ? OperationType.CREATE : OperationType.UPDATE, `products/${product.id}`);
      }
    }
  }
}

export async function deleteProduct(productId: string): Promise<void> {
  if (getSessionCsrfToken()) {
    await apiJson(`/api/admin/products/${encodeURIComponent(productId)}`, {
      method: 'DELETE',
    });
  }
  if (auth.currentUser?.emailVerified) {
    try {
      await deleteDoc(doc(db, 'products', productId));
    } catch (error) {
      if (!getSessionCsrfToken()) {
        handleFirestoreError(error, OperationType.DELETE, `products/${productId}`);
      }
    }
  }
}

export async function saveProductAsset(
  asset: Omit<ProductAsset, 'updatedAt'>,
): Promise<void> {
  if (getSessionCsrfToken()) {
    await apiJson('/api/admin/product-assets', {
      method: 'POST',
      body: JSON.stringify(asset),
    });
  }
  if (auth.currentUser?.emailVerified) {
    try {
      const existing = await getDoc(doc(db, 'productAssets', asset.productId));
      if (existing.exists()) {
        await updateDoc(doc(db, 'productAssets', asset.productId), {
          storagePath: asset.storagePath || '',
          downloadUrl: asset.downloadUrl || '',
          fileName: asset.fileName,
          fileSize: asset.fileSize,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'productAssets', asset.productId), {
          ...asset,
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      if (!getSessionCsrfToken()) {
        throw new Error('Failed to save product asset.');
      }
    }
  }
}

export async function fetchProtectedProductAsset(productId: string): Promise<ProductAsset | null> {
  try {
    const res = await apiJson<{ asset?: ProductAsset }>(
      `/api/products/${encodeURIComponent(productId)}/asset`,
    );
    if (res.asset) return res.asset;
  } catch {
    // Fallback to Firestore
  }
  if (auth.currentUser?.emailVerified) {
    try {
      const snap = await getDoc(doc(db, 'productAssets', productId));
      if (snap.exists()) return snap.data() as ProductAsset;
    } catch {
      return null;
    }
  }
  return null;
}

export async function uploadMarketplaceFile(
  file: File,
  kind: 'preview' | 'archive',
  productId: string,
): Promise<{ downloadUrl: string; storagePath: string; fileName: string; sizeText: string }> {
  const sizeMb = file.size / (1024 * 1024);
  const sizeText =
    sizeMb >= 1024 ? `${(sizeMb / 1024).toFixed(2)} GB` : `${Math.max(0.01, sizeMb).toFixed(2)} MB`;

  // If authenticated via Firebase Google OAuth, try Firebase Storage first
  if (auth.currentUser?.emailVerified) {
    try {
      const folder = kind === 'preview' ? 'products/previews' : `products/archives/${productId}`;
      const storagePath = `${folder}/${Date.now()}_${file.name.replace(/[^a-zA-Z0-9._\-]/g, '_')}`;
      const storageRef = ref(storage, storagePath);
      await uploadBytes(storageRef, file);
      const downloadUrl = await getDownloadURL(storageRef);
      return { downloadUrl, storagePath, fileName: file.name, sizeText };
    } catch {
      // Fallback to authenticated Express endpoint
    }
  }

  const headers: Record<string, string> = {
    'x-file-name': file.name,
    'x-upload-kind': kind,
    'x-product-id': productId,
    'Content-Type': file.type || 'application/octet-stream',
  };
  const csrf = getSessionCsrfToken();
  if (csrf) {
    headers['x-csrf-token'] = csrf;
  } else {
    const idToken = await auth.currentUser?.getIdToken();
    if (!idToken) {
      throw new Error('Authentication required for file upload.');
    }
    headers.Authorization = `Bearer ${idToken}`;
  }

  const response = await fetch('/api/upload', {
    method: 'POST',
    credentials: 'include',
    headers,
    body: file,
  });
  if (!response.ok) {
    const errData = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(errData.error || 'File upload failed.');
  }
  const data = (await response.json()) as {
    downloadUrl: string;
    storagePath?: string;
    fileName: string;
  };
  return {
    downloadUrl: data.downloadUrl,
    storagePath: data.storagePath || data.downloadUrl,
    fileName: data.fileName,
    sizeText,
  };
}

export async function createTestModeOrder(params: {
  userId: string;
  customerName: string;
  items: OrderItem[];
  notes?: string;
}): Promise<OrderRecord> {
  if (getSessionCsrfToken()) {
    const res = await apiJson<{ order: OrderRecord }>('/api/orders', {
      method: 'POST',
      body: JSON.stringify({
        customerName: params.customerName,
        items: params.items,
        notes: params.notes,
      }),
    });
    return res.order;
  }

  const orderId = `ord_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const orderNumber = generateOrderNumber();
  const totalEgp = params.items.reduce((sum, i) => sum + i.priceEgp, 0);

  const payload: Record<string, unknown> = {
    id: orderId,
    orderNumber,
    userId: params.userId,
    customerName: params.customerName.trim().slice(0, 120),
    items: params.items,
    totalEgp,
    currency: 'EGP',
    paymentMode: 'test_mode',
    paymentStatus: 'pending_test',
    orderStatus: 'pending',
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
  };
  if (params.notes?.trim()) {
    payload.notes = params.notes.trim().slice(0, 500);
  }

  try {
    await setDoc(doc(db, 'orders', orderId), payload);
    return {
      id: orderId,
      orderNumber,
      userId: params.userId,
      customerName: payload.customerName as string,
      items: params.items,
      totalEgp,
      currency: 'EGP',
      paymentMode: 'test_mode',
      paymentStatus: 'pending_test',
      orderStatus: 'pending',
      notes: payload.notes as string | undefined,
    };
  } catch (error) {
    handleFirestoreError(error, OperationType.CREATE, `orders/${orderId}`);
  }
}

export function subscribeCustomerOrders(
  userId: string,
  onData: (orders: OrderRecord[]) => void,
): Unsubscribe {
  let firestoreOrders: OrderRecord[] = [];
  let serverOrders: OrderRecord[] = [];

  const emitMerged = () => {
    onData(mergeById(serverOrders, firestoreOrders));
  };

  fetch('/api/orders', { credentials: 'include' })
    .then((r) => (r.ok ? r.json() : { orders: [] }))
    .then((d: { orders?: OrderRecord[] }) => {
      serverOrders = Array.isArray(d.orders) ? d.orders : [];
      emitMerged();
    })
    .catch(() => emitMerged());

  let unsub: Unsubscribe = () => {};
  if (auth.currentUser?.emailVerified) {
    const q = query(collection(db, 'orders'), where('userId', '==', userId));
    unsub = onSnapshot(
      q,
      (snapshot) => {
        firestoreOrders = snapshot.docs.map((d) => d.data() as OrderRecord);
        emitMerged();
      },
      () => emitMerged(),
    );
  }
  return () => unsub();
}

export function subscribeAllOrdersAdmin(
  onData: (orders: OrderRecord[]) => void,
): Unsubscribe {
  let firestoreOrders: OrderRecord[] = [];
  let serverOrders: OrderRecord[] = [];

  const emitMerged = () => {
    onData(mergeById(serverOrders, firestoreOrders));
  };

  apiJson<{ orders: OrderRecord[] }>('/api/admin/orders')
    .then((d) => {
      serverOrders = Array.isArray(d.orders) ? d.orders : [];
      emitMerged();
    })
    .catch(() => emitMerged());

  let unsub: Unsubscribe = () => {};
  if (auth.currentUser?.emailVerified) {
    const q = query(collection(db, 'orders'), orderBy('createdAt', 'desc'));
    unsub = onSnapshot(
      q,
      (snapshot) => {
        firestoreOrders = snapshot.docs.map((d) => d.data() as OrderRecord);
        emitMerged();
      },
      () => emitMerged(),
    );
  }
  return () => unsub();
}

export async function fetchStaffOrdersAndPermissions(): Promise<{
  orders: OrderRecord[];
  permissions: DownloadPermission[];
}> {
  return apiJson<{ orders: OrderRecord[]; permissions: DownloadPermission[] }>('/api/admin/orders');
}

export async function cancelPendingOrder(orderId: string): Promise<void> {
  if (getSessionCsrfToken()) {
    await apiJson(`/api/orders/${encodeURIComponent(orderId)}/cancel`, { method: 'POST' });
    return;
  }
  try {
    await updateDoc(doc(db, 'orders', orderId), {
      paymentStatus: 'cancelled',
      orderStatus: 'cancelled',
      updatedAt: serverTimestamp(),
    });
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, `orders/${orderId}`);
  }
}

export async function updateOrderStatusAdmin(params: {
  orderId: string;
  paymentStatus: PaymentStatus;
  orderStatus: OrderStatus;
  notes?: string;
}): Promise<void> {
  if (getSessionCsrfToken()) {
    await apiJson(`/api/admin/orders/${encodeURIComponent(params.orderId)}`, {
      method: 'PATCH',
      body: JSON.stringify({
        paymentStatus: params.paymentStatus,
        orderStatus: params.orderStatus,
        notes: params.notes,
      }),
    });
  }
  if (auth.currentUser?.emailVerified) {
    try {
      const updateData: Record<string, unknown> = {
        paymentStatus: params.paymentStatus,
        orderStatus: params.orderStatus,
        updatedAt: serverTimestamp(),
      };
      if (params.notes !== undefined) {
        updateData.notes = params.notes.slice(0, 500);
      }
      await updateDoc(doc(db, 'orders', params.orderId), updateData);
    } catch {
      if (!getSessionCsrfToken()) throw new Error('Order update failed.');
    }
  }
}

export function subscribeCustomerPermissions(
  userId: string,
  onData: (perms: DownloadPermission[]) => void,
): Unsubscribe {
  let firestorePerms: DownloadPermission[] = [];
  let serverPerms: DownloadPermission[] = [];

  const emitMerged = () => {
    onData(mergeById(serverPerms, firestorePerms));
  };

  fetch('/api/downloads', { credentials: 'include' })
    .then((r) => (r.ok ? r.json() : { permissions: [] }))
    .then((d: { permissions?: DownloadPermission[] }) => {
      serverPerms = Array.isArray(d.permissions) ? d.permissions : [];
      emitMerged();
    })
    .catch(() => emitMerged());

  let unsub: Unsubscribe = () => {};
  if (auth.currentUser?.emailVerified) {
    const q = query(collection(db, 'downloadPermissions'), where('userId', '==', userId));
    unsub = onSnapshot(
      q,
      (snapshot) => {
        firestorePerms = snapshot.docs.map((d) => d.data() as DownloadPermission);
        emitMerged();
      },
      () => emitMerged(),
    );
  }
  return () => unsub();
}

export function subscribeAllPermissionsAdmin(
  onData: (perms: DownloadPermission[]) => void,
): Unsubscribe {
  let firestorePerms: DownloadPermission[] = [];
  let serverPerms: DownloadPermission[] = [];

  const emitMerged = () => {
    onData(mergeById(serverPerms, firestorePerms));
  };

  apiJson<{ permissions: DownloadPermission[] }>('/api/admin/orders')
    .then((d) => {
      serverPerms = Array.isArray(d.permissions) ? d.permissions : [];
      emitMerged();
    })
    .catch(() => emitMerged());

  let unsub: Unsubscribe = () => {};
  if (auth.currentUser?.emailVerified) {
    const q = query(collection(db, 'downloadPermissions'), orderBy('updatedAt', 'desc'));
    unsub = onSnapshot(
      q,
      (snapshot) => {
        firestorePerms = snapshot.docs.map((d) => d.data() as DownloadPermission);
        emitMerged();
      },
      () => emitMerged(),
    );
  }
  return () => unsub();
}

export async function setDownloadPermissionAdmin(params: {
  userId: string;
  productId: string;
  productCode?: string;
  productNameEn?: string;
  productNameAr?: string;
  orderId?: string;
  enabled: boolean;
  grantedBy: string;
}): Promise<void> {
  if (getSessionCsrfToken()) {
    await apiJson('/api/admin/permissions', {
      method: 'POST',
      body: JSON.stringify(params),
    });
  }
  if (auth.currentUser?.emailVerified) {
    const permissionId = `${params.userId}_${params.productId}`;
    try {
      const existing = await getDoc(doc(db, 'downloadPermissions', permissionId));
      if (existing.exists()) {
        await updateDoc(doc(db, 'downloadPermissions', permissionId), {
          enabled: params.enabled,
          orderId: params.orderId || '',
          grantedBy: params.grantedBy,
          updatedAt: serverTimestamp(),
        });
      } else {
        await setDoc(doc(db, 'downloadPermissions', permissionId), {
          id: permissionId,
          userId: params.userId,
          productId: params.productId,
          productCode: params.productCode || '',
          productNameEn: params.productNameEn || '',
          productNameAr: params.productNameAr || '',
          orderId: params.orderId || '',
          enabled: params.enabled,
          grantedBy: params.grantedBy,
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        });
      }
    } catch {
      if (!getSessionCsrfToken()) throw new Error('Failed to set download permission.');
    }
  }
}

export async function fetchAllCustomersAdmin(): Promise<
  Array<{ publicProfile: CustomerPublic; privateProfile: CustomerPrivate | null }>
> {
  const results: Array<{ publicProfile: CustomerPublic; privateProfile: CustomerPrivate | null }> = [];
  const seen = new Set<string>();

  if (getSessionCsrfToken()) {
    try {
      const res = await apiJson<{
        customers: Array<{
          user: RbacUser;
          extra?: { company?: string; phone?: string; city?: string; country?: string; preferredLanguage?: 'ar' | 'en' };
        }>;
      }>('/api/admin/customers');
      for (const entry of res.customers) {
        seen.add(entry.user.id);
        results.push({
          publicProfile: {
            uid: entry.user.id,
            displayName: entry.user.display_name,
            company: entry.extra?.company || entry.user.company || '',
            preferredLanguage: entry.extra?.preferredLanguage || 'ar',
            status: entry.user.account_status === 'suspended' ? 'suspended' : 'active',
          },
          privateProfile: {
            uid: entry.user.id,
            email: entry.user.email || entry.user.phone || entry.user.username,
            phone: entry.extra?.phone || entry.user.phone || '',
            city: entry.extra?.city,
            country: entry.extra?.country,
          },
        });
      }
    } catch {
      // continue
    }
  }

  if (auth.currentUser?.emailVerified) {
    try {
      const usersSnap = await getDocs(collection(db, 'users'));
      for (const uDoc of usersSnap.docs) {
        if (seen.has(uDoc.id)) continue;
        const publicProfile = uDoc.data() as CustomerPublic;
        let privateProfile: CustomerPrivate | null = null;
        try {
          const privSnap = await getDoc(doc(db, 'users', uDoc.id, 'private', 'profile'));
          if (privSnap.exists()) privateProfile = privSnap.data() as CustomerPrivate;
        } catch {
          privateProfile = null;
        }
        results.push({ publicProfile, privateProfile });
      }
    } catch {
      // ignore if Firebase client is unauthenticated
    }
  }

  return results;
}

export async function toggleCustomerStatusAdmin(
  userId: string,
  status: 'active' | 'suspended',
): Promise<void> {
  if (getSessionCsrfToken()) {
    await apiJson(`/api/admin/customers/${encodeURIComponent(userId)}/status`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }
  if (auth.currentUser?.emailVerified) {
    try {
      await updateDoc(doc(db, 'users', userId), {
        status,
        updatedAt: serverTimestamp(),
      });
    } catch {
      if (!getSessionCsrfToken()) throw new Error('Failed to update customer status.');
    }
  }
}

export async function submitContactInquiry(params: {
  name: string;
  email: string;
  subject: string;
  message: string;
  userId?: string;
  emailVerified?: boolean;
}): Promise<string> {
  if (params.userId && params.emailVerified && auth.currentUser?.emailVerified) {
    const messageId = `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`;
    try {
      await setDoc(doc(db, 'contactMessages', messageId), {
        id: messageId,
        name: params.name.trim().slice(0, 120),
        email: params.email.trim().slice(0, 254),
        subject: params.subject.trim().slice(0, 160),
        message: params.message.trim().slice(0, 3000),
        userId: params.userId,
        status: 'new',
        createdAt: serverTimestamp(),
      });
    } catch {
      // also persist to server endpoint below
    }
  }

  const response = await fetch('/api/contact', {
    method: 'POST',
    credentials: 'include',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    const err = (await response.json().catch(() => ({}))) as { error?: string };
    throw new Error(err.error || 'Failed to submit contact inquiry.');
  }
  const data = (await response.json()) as { id: string };
  return data.id;
}

export function subscribeContactMessagesAdmin(
  onData: (messages: ContactMessage[]) => void,
): Unsubscribe {
  let firestoreMsgs: ContactMessage[] = [];
  let serverMsgs: ContactMessage[] = [];

  const emitMerged = () => {
    onData(mergeById(serverMsgs, firestoreMsgs));
  };

  apiJson<{ messages: ContactMessage[] }>('/api/admin/inquiries')
    .then((d) => {
      serverMsgs = Array.isArray(d.messages) ? d.messages : [];
      emitMerged();
    })
    .catch(() => emitMerged());

  let unsub: Unsubscribe = () => {};
  if (auth.currentUser?.emailVerified) {
    const q = query(collection(db, 'contactMessages'), orderBy('createdAt', 'desc'));
    unsub = onSnapshot(
      q,
      (snapshot) => {
        firestoreMsgs = snapshot.docs.map((d) => d.data() as ContactMessage);
        emitMerged();
      },
      () => emitMerged(),
    );
  }
  return () => unsub();
}

export async function updateContactMessageStatusAdmin(
  messageId: string,
  status: 'new' | 'reviewed' | 'resolved',
): Promise<void> {
  if (getSessionCsrfToken()) {
    await apiJson(`/api/admin/inquiries/${encodeURIComponent(messageId)}`, {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    });
  }
  if (auth.currentUser?.emailVerified) {
    try {
      await updateDoc(doc(db, 'contactMessages', messageId), { status });
    } catch {
      if (!getSessionCsrfToken()) throw new Error('Failed to update message status.');
    }
  }
}

export async function updateCustomerProfile(params: {
  uid: string;
  displayName: string;
  company: string;
  phone: string;
  city: string;
  country: string;
  preferredLanguage: 'ar' | 'en';
}): Promise<void> {
  if (getSessionCsrfToken()) {
    await apiJson('/api/account/profile', {
      method: 'PATCH',
      body: JSON.stringify({
        company: params.company,
        phone: params.phone,
        city: params.city,
        country: params.country,
        preferredLanguage: params.preferredLanguage,
      }),
    });
  }
  if (auth.currentUser?.emailVerified) {
    await updateDoc(doc(db, 'users', params.uid), {
      displayName: params.displayName.trim().slice(0, 120),
      company: params.company.trim().slice(0, 120),
      preferredLanguage: params.preferredLanguage,
      updatedAt: serverTimestamp(),
    });
    await updateDoc(doc(db, 'users', params.uid, 'private', 'profile'), {
      phone: params.phone.trim().slice(0, 40),
      city: params.city.trim().slice(0, 80),
      country: params.country.trim().slice(0, 80),
      updatedAt: serverTimestamp(),
    });
  }
}

export async function triggerProtectedDownload(productId: string): Promise<void> {
  const asset = await fetchProtectedProductAsset(productId);
  if (!asset || !asset.downloadUrl) {
    throw new Error('Download package is not attached to this asset yet.');
  }

  if (asset.downloadUrl.startsWith('/api/download-archive/')) {
    const headers: Record<string, string> = {};
    if (!getSessionCsrfToken() && auth.currentUser) {
      const idToken = await auth.currentUser.getIdToken();
      headers.Authorization = `Bearer ${idToken}`;
    }
    const response = await fetch(asset.downloadUrl, {
      credentials: 'include',
      headers,
    });
    if (!response.ok) {
      const errData = (await response.json().catch(() => ({}))) as { error?: string };
      throw new Error(errData.error || 'Download authorization failed.');
    }
    const blob = await response.blob();
    const blobUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = blobUrl;
    link.download = asset.fileName || `${productId}.zip`;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(blobUrl);
    return;
  }

  const link = document.createElement('a');
  link.href = asset.downloadUrl;
  link.download = asset.fileName || `${productId}.zip`;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  document.body.appendChild(link);
  link.click();
  link.remove();
}

// --- RBAC Announcements, Overview, Users, Roles, Security Settings, Activity Logs ---

export async function fetchActiveAnnouncements(): Promise<AnnouncementRecord[]> {
  try {
    const res = await fetch('/api/announcements', { credentials: 'include' });
    if (!res.ok) return [];
    const data = (await res.json()) as { announcements?: AnnouncementRecord[] };
    return Array.isArray(data.announcements) ? data.announcements : [];
  } catch {
    return [];
  }
}

export async function fetchStaffAnnouncements(): Promise<AnnouncementRecord[]> {
  const res = await apiJson<{ announcements: AnnouncementRecord[] }>('/api/admin/announcements');
  return res.announcements;
}

export async function createStaffAnnouncement(params: {
  titleEn: string;
  titleAr: string;
  bodyEn: string;
  bodyAr: string;
  active: boolean;
}): Promise<AnnouncementRecord> {
  const res = await apiJson<{ announcement: AnnouncementRecord }>('/api/admin/announcements', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  return res.announcement;
}

export async function deleteStaffAnnouncement(id: string): Promise<void> {
  await apiJson(`/api/admin/announcements/${encodeURIComponent(id)}`, { method: 'DELETE' });
}

export async function fetchStaffOverviewStats(): Promise<StaffOverviewStats> {
  const res = await apiJson<{ stats: StaffOverviewStats }>('/api/admin/overview');
  return res.stats;
}

export async function fetchAllUsersSuperAdmin(): Promise<RbacUser[]> {
  const res = await apiJson<{ users: RbacUser[] }>('/api/admin/users');
  return res.users;
}

export async function createAssistantAdminAccount(params: {
  displayName: string;
  username: string;
  email?: string;
  password: string;
}): Promise<RbacUser> {
  const res = await apiJson<{ user: RbacUser }>('/api/admin/assistants', {
    method: 'POST',
    body: JSON.stringify(params),
  });
  return res.user;
}

export async function updateUserRoleSuperAdmin(userId: string, role: UserRole): Promise<RbacUser> {
  const res = await apiJson<{ user: RbacUser }>(`/api/admin/users/${encodeURIComponent(userId)}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ role }),
  });
  return res.user;
}

export async function updateUserStatusStaff(
  userId: string,
  status: AccountStatus,
): Promise<RbacUser> {
  const res = await apiJson<{ user: RbacUser }>(
    `/api/admin/customers/${encodeURIComponent(userId)}/status`,
    {
      method: 'PATCH',
      body: JSON.stringify({ status }),
    },
  );
  return res.user;
}

export async function fetchSecuritySettingsSuperAdmin(): Promise<SecuritySettings> {
  const res = await apiJson<{ settings: SecuritySettings }>('/api/admin/security-settings');
  return res.settings;
}

export async function updateSecuritySettingsSuperAdmin(
  updates: Partial<SecuritySettings>,
): Promise<SecuritySettings> {
  const res = await apiJson<{ settings: SecuritySettings }>('/api/admin/security-settings', {
    method: 'PUT',
    body: JSON.stringify(updates),
  });
  return res.settings;
}

export async function fetchActivityLogsSuperAdmin(): Promise<ActivityLogEntry[]> {
  const res = await apiJson<{ logs: ActivityLogEntry[] }>('/api/admin/activity-logs');
  return res.logs;
}
