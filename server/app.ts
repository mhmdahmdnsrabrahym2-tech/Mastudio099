import express from 'express';
import type { NextFunction, Request, Response } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import JSZip from 'jszip';
import {
  getRoleRedirectPath,
  RbacService,
  type AccountStatus,
  type ProvisionConfig,
  type SafeUserView,
  type SessionRecord,
  type UserRole,
} from './rbac.ts';
import {
  MarketplaceStore,
  type OrderStatus,
  type PaymentStatus,
  type StoredCategory,
  type StoredProduct,
} from './marketplaceStore.ts';

export const SESSION_COOKIE_NAME = 'ma_session';

interface FirebaseConfigFile {
  projectId: string;
  apiKey: string;
  firestoreDatabaseId?: string;
}

interface VerifiedFirebaseUser {
  uid: string;
  email: string;
  emailVerified: boolean;
  displayName?: string;
}

interface AuthenticatedRequest extends Request {
  authSession?: {
    user: SafeUserView;
    session: SessionRecord;
  };
  clientIp?: string;
}

export interface CreateAppOptions {
  rootDir?: string;
  dataDir?: string;
  uploadsDir?: string;
  provision?: ProvisionConfig;
}

function readFirebaseConfig(rootDir: string): FirebaseConfigFile | null {
  try {
    const raw = fs.readFileSync(path.join(rootDir, 'firebase-applet-config.json'), 'utf-8');
    return JSON.parse(raw) as FirebaseConfigFile;
  } catch {
    return null;
  }
}

async function verifyFirebaseToken(
  rootDir: string,
  authHeader: string | undefined,
): Promise<VerifiedFirebaseUser | null> {
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return null;
  }
  const idToken = authHeader.slice(7).trim();
  if (!idToken) return null;

  const fbConfig = readFirebaseConfig(rootDir);
  if (!fbConfig?.apiKey) return null;

  try {
    const response = await fetch(
      `https://identitytoolkit.googleapis.com/v1/accounts:lookup?key=${encodeURIComponent(fbConfig.apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ idToken }),
      },
    );
    if (!response.ok) return null;
    const data = (await response.json()) as {
      users?: Array<{
        localId?: string;
        email?: string;
        emailVerified?: boolean;
        displayName?: string;
      }>;
    };
    const user = data.users?.[0];
    if (!user?.localId || !user?.email) return null;
    return {
      uid: user.localId,
      email: user.email,
      emailVerified: Boolean(user.emailVerified),
      displayName: user.displayName,
    };
  } catch {
    return null;
  }
}

async function checkFirestoreAdminOrPermission(
  rootDir: string,
  idToken: string,
  uid: string,
  email: string,
  emailVerified: boolean,
  productId?: string,
): Promise<{ isAdmin: boolean; hasPermission: boolean }> {
  if (emailVerified && email === 'mhmdahmdnsrabrahym2@gmail.com') {
    return { isAdmin: true, hasPermission: true };
  }
  const fbConfig = readFirebaseConfig(rootDir);
  if (!fbConfig?.projectId) {
    return { isAdmin: false, hasPermission: false };
  }
  const databaseId = fbConfig.firestoreDatabaseId || '(default)';
  const baseUrl = `https://firestore.googleapis.com/v1/projects/${fbConfig.projectId}/databases/${encodeURIComponent(databaseId)}/documents`;

  let isAdmin = false;
  try {
    const adminRes = await fetch(`${baseUrl}/admins/${encodeURIComponent(uid)}`, {
      headers: { Authorization: `Bearer ${idToken}` },
    });
    if (adminRes.ok && emailVerified) {
      isAdmin = true;
    }
  } catch {
    isAdmin = false;
  }

  if (isAdmin) {
    return { isAdmin: true, hasPermission: true };
  }

  if (!productId || !emailVerified) {
    return { isAdmin: false, hasPermission: false };
  }

  try {
    const permRes = await fetch(
      `${baseUrl}/downloadPermissions/${encodeURIComponent(`${uid}_${productId}`)}`,
      {
        headers: { Authorization: `Bearer ${idToken}` },
      },
    );
    if (!permRes.ok) return { isAdmin: false, hasPermission: false };
    const permDoc = (await permRes.json()) as {
      fields?: { enabled?: { booleanValue?: boolean } };
    };
    const enabled = permDoc.fields?.enabled?.booleanValue === true;
    return { isAdmin: false, hasPermission: enabled };
  } catch {
    return { isAdmin: false, hasPermission: false };
  }
}

function parseCookies(headerValue: string | undefined): Record<string, string> {
  const cookies: Record<string, string> = {};
  if (!headerValue) return cookies;
  for (const part of headerValue.split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) {
      try {
        cookies[key] = decodeURIComponent(val);
      } catch {
        cookies[key] = val;
      }
    }
  }
  return cookies;
}

function setSessionCookie(req: Request, res: Response, session: SessionRecord): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const maxAgeSec = Math.max(60, Math.floor((session.expiresAt - Date.now()) / 1000));
  const parts = [
    `${SESSION_COOKIE_NAME}=${encodeURIComponent(session.token)}`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    `Max-Age=${maxAgeSec}`,
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function clearSessionCookie(req: Request, res: Response): void {
  const isHttps = req.secure || req.headers['x-forwarded-proto'] === 'https';
  const parts = [
    `${SESSION_COOKIE_NAME}=`,
    'Path=/',
    'HttpOnly',
    'SameSite=Lax',
    'Max-Age=0',
  ];
  if (isHttps) {
    parts.push('Secure');
  }
  res.setHeader('Set-Cookie', parts.join('; '));
}

function sanitizeFileName(raw: string): string {
  return raw.replace(/[^a-zA-Z0-9._\-]/g, '_').slice(0, 140) || 'asset';
}

const EXCLUDED_EXPORT_DIRS = new Set([
  'node_modules',
  'dist',
  '.git',
  '.playwright-cli',
  'uploads',
  'server-data',
  '.aistudio',
]);

const EXCLUDED_EXPORT_FILES = new Set([
  '.env',
  '.env.local',
  '.env.production',
  'firebase-applet-config.json',
  'rbac.db.json',
  'marketplace.db.json',
]);

function addDirectoryToZip(zip: JSZip, dirPath: string, zipPrefix: string): void {
  const entries = fs.readdirSync(dirPath, { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isDirectory()) {
      if (EXCLUDED_EXPORT_DIRS.has(entry.name)) continue;
      addDirectoryToZip(
        zip,
        path.join(dirPath, entry.name),
        zipPrefix ? `${zipPrefix}/${entry.name}` : entry.name,
      );
    } else if (entry.isFile()) {
      if (EXCLUDED_EXPORT_FILES.has(entry.name)) continue;
      if (
        entry.name.endsWith('.log') ||
        entry.name.endsWith('.pid') ||
        entry.name.endsWith('.db.json')
      ) {
        continue;
      }
      const fullPath = path.join(dirPath, entry.name);
      const zipPath = zipPrefix ? `${zipPrefix}/${entry.name}` : entry.name;
      zip.file(zipPath, fs.readFileSync(fullPath));
    }
  }
}

export function createMarketplaceApp(options: CreateAppOptions = {}) {
  const ROOT_DIR = options.rootDir || process.cwd();
  const DATA_DIR = options.dataDir || path.join(ROOT_DIR, 'server-data');
  const UPLOADS_DIR = options.uploadsDir || path.join(ROOT_DIR, 'uploads');
  const PREVIEWS_DIR = path.join(UPLOADS_DIR, 'previews');
  const ARCHIVES_DIR = path.join(UPLOADS_DIR, 'archives');

  fs.mkdirSync(DATA_DIR, { recursive: true });
  fs.mkdirSync(PREVIEWS_DIR, { recursive: true });
  fs.mkdirSync(ARCHIVES_DIR, { recursive: true });

  const rbac = new RbacService(path.join(DATA_DIR, 'rbac.db.json'), options.provision);
  const store = new MarketplaceStore(path.join(DATA_DIR, 'marketplace.db.json'));

  const app = express();
  app.set('trust proxy', 1);

  const jsonBody = express.json({ limit: '2mb' });

  const extractSession = (req: AuthenticatedRequest, _res: Response, next: NextFunction) => {
    req.clientIp =
      (typeof req.headers['x-forwarded-for'] === 'string'
        ? req.headers['x-forwarded-for'].split(',')[0]?.trim()
        : undefined) ||
      req.ip ||
      'unknown';

    const cookies = parseCookies(req.headers.cookie);
    const token = cookies[SESSION_COOKIE_NAME];
    const active = rbac.getSession(token);
    if (active) {
      req.authSession = active;
    }
    next();
  };

  app.use(extractSession);

  const requireAuth = (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
    if (!req.authSession) {
      res.status(401).json({ error: 'Authentication required.' });
      return;
    }
    const method = req.method.toUpperCase();
    if (['POST', 'PUT', 'PATCH', 'DELETE'].includes(method)) {
      const csrfHeader = String(req.headers['x-csrf-token'] || '');
      if (!csrfHeader || csrfHeader !== req.authSession.session.csrfToken) {
        rbac.logActivity({
          actorId: req.authSession.user.id,
          actorName: req.authSession.user.display_name,
          actorRole: req.authSession.user.role,
          action: 'CSRF_VALIDATION_FAILED',
          severity: 'security',
          detail: `Blocked ${method} ${req.originalUrl} due to invalid or missing CSRF token.`,
          ip: req.clientIp,
        });
        res.status(403).json({ error: 'Invalid or missing CSRF security token.' });
        return;
      }
    }
    next();
  };

  const requireRoles = (allowedRoles: UserRole[]) => {
    return (req: AuthenticatedRequest, res: Response, next: NextFunction) => {
      if (!req.authSession) {
        res.status(401).json({ error: 'Authentication required.' });
        return;
      }
      if (!allowedRoles.includes(req.authSession.user.role)) {
        rbac.logActivity({
          actorId: req.authSession.user.id,
          actorName: req.authSession.user.display_name,
          actorRole: req.authSession.user.role,
          action: 'SECURITY_VIOLATION',
          severity: 'security',
          detail: `Unauthorized ${req.method} ${req.originalUrl} attempt by role ${req.authSession.user.role}.`,
          ip: req.clientIp,
        });
        res.status(403).json({ error: 'Insufficient role permissions for this resource.' });
        return;
      }
      next();
    };
  };

  const isPaymentConfigured = () =>
    Boolean(process.env.PAYMOB_API_KEY && process.env.PAYMOB_INTEGRATION_ID) ||
    Boolean(process.env.STRIPE_SECRET_KEY);

  // --- Health & Public Payment Config ---
  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      status: 'ok',
      brand: 'MA BUILDING',
      studio: 'MA STUDIO',
      founder: 'Mohamed Ahmed',
      timestamp: new Date().toISOString(),
    });
  });

  app.get('/api/payment-config', (_req: Request, res: Response) => {
    const paymobConfigured = Boolean(
      process.env.PAYMOB_API_KEY && process.env.PAYMOB_INTEGRATION_ID,
    );
    const stripeConfigured = Boolean(process.env.STRIPE_SECRET_KEY);
    const configured = paymobConfigured || stripeConfigured;
    const provider = paymobConfigured ? 'Paymob Egypt' : stripeConfigured ? 'Stripe' : null;
    res.json({
      configured,
      provider,
      testMode: !configured,
    });
  });

  // --- Unified RBAC Authentication Endpoints ---
  app.post('/api/auth/register', jsonBody, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const displayName = String(body.displayName || body.name || '');
    const email = typeof body.email === 'string' ? body.email : undefined;
    const phone = typeof body.phone === 'string' ? body.phone : undefined;
    const password = typeof body.password === 'string' ? body.password : '';
    const company = typeof body.company === 'string' ? body.company : undefined;

    // Never trust client-supplied role — RbacService always enforces role: 'customer'
    const result = rbac.registerCustomer({
      displayName,
      email,
      phone,
      password,
      company,
      ip: req.clientIp,
    });

    if (result.ok === false) {
      res.status(result.status).json({ error: result.error });
      return;
    }

    setSessionCookie(req, res, result.session);
    res.status(201).json({
      ok: true,
      user: result.user,
      csrfToken: result.session.csrfToken,
      redirectTo: getRoleRedirectPath(result.user.role),
    });
  });

  app.post('/api/auth/login', jsonBody, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const identifier = typeof body.identifier === 'string' ? body.identifier : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const rememberMe = Boolean(body.rememberMe);
    const adminPin = typeof body.adminPin === 'string' ? body.adminPin : undefined;

    const result = rbac.authenticate({
      identifier,
      password,
      rememberMe,
      adminPin,
      ip: req.clientIp,
    });

    if (result.ok === false) {
      res.status(result.status).json({
        error: result.error,
        requiresAdminPin: result.requiresAdminPin || false,
      });
      return;
    }

    setSessionCookie(req, res, result.session);
    res.json({
      ok: true,
      user: result.user,
      csrfToken: result.session.csrfToken,
      redirectTo: result.redirectTo,
    });
  });

  app.post('/api/auth/google-exchange', jsonBody, async (req: AuthenticatedRequest, res: Response) => {
    const verified = await verifyFirebaseToken(ROOT_DIR, req.headers.authorization);
    if (!verified || !verified.emailVerified) {
      res.status(401).json({ error: 'Verified Google / Firebase token required.' });
      return;
    }
    const result = rbac.authenticateExternalGoogleOwner({
      uid: verified.uid,
      email: verified.email,
      displayName: verified.displayName || verified.email.split('@')[0],
      ip: req.clientIp,
    });
    setSessionCookie(req, res, result.session);
    res.json({
      ok: true,
      user: result.user,
      csrfToken: result.session.csrfToken,
      redirectTo: result.redirectTo,
    });
  });

  app.get('/api/auth/me', (req: AuthenticatedRequest, res: Response) => {
    if (!req.authSession) {
      res.json({ authenticated: false, user: null });
      return;
    }
    res.json({
      authenticated: true,
      user: req.authSession.user,
      csrfToken: req.authSession.session.csrfToken,
      redirectTo: getRoleRedirectPath(req.authSession.user.role),
    });
  });

  app.post('/api/auth/logout', (req: AuthenticatedRequest, res: Response) => {
    const cookies = parseCookies(req.headers.cookie);
    rbac.invalidateSession(cookies[SESSION_COOKIE_NAME], req.clientIp);
    clearSessionCookie(req, res);
    res.json({ ok: true });
  });

  app.post('/api/auth/forgot-password', jsonBody, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as Record<string, unknown>;
    const identifier = typeof body.identifier === 'string' ? body.identifier : '';
    if (!identifier.trim()) {
      res.status(400).json({ error: 'Please provide your email address, username, or phone number.' });
      return;
    }
    rbac.requestPasswordReset(identifier, req.clientIp);
    res.json({
      ok: true,
      message:
        'If an eligible customer account matches this identifier, password recovery instructions have been logged for verification. Privileged studio accounts must be reset via server administration.',
    });
  });

  // Explicitly block any self-role modification endpoint attempts
  app.patch('/api/account/role', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    rbac.logActivity({
      actorId: req.authSession!.user.id,
      actorName: req.authSession!.user.display_name,
      actorRole: req.authSession!.user.role,
      action: 'SECURITY_VIOLATION',
      severity: 'security',
      detail: 'Blocked attempt to self-modify role via /api/account/role.',
      ip: req.clientIp,
    });
    res.status(403).json({ error: 'Users cannot modify their own role.' });
  });

  // --- Public Marketplace Catalog & Announcements ---
  app.get('/api/announcements', (_req: Request, res: Response) => {
    res.json({ announcements: rbac.getAnnouncements(true) });
  });

  app.get('/api/categories', (_req: Request, res: Response) => {
    res.json({ categories: store.getCategories(false) });
  });

  app.get('/api/products', (_req: Request, res: Response) => {
    res.json({ products: store.getProducts(false) });
  });

  app.get('/api/products/:id', (req: AuthenticatedRequest, res: Response) => {
    const product = store.getProductById(req.params.id);
    if (!product) {
      res.status(404).json({ error: 'Product not found.' });
      return;
    }
    const isStaff =
      req.authSession?.user.role === 'super_admin' ||
      req.authSession?.user.role === 'assistant_admin';
    if (!product.published && !isStaff) {
      res.status(404).json({ error: 'Product not published.' });
      return;
    }
    res.json({ product });
  });

  // --- Contact Inquiry Submission (Public or Authenticated) ---
  app.post('/api/contact', jsonBody, (req: AuthenticatedRequest, res: Response) => {
    const { name, email, subject, message } = (req.body || {}) as Record<string, unknown>;
    if (
      typeof name !== 'string' ||
      name.trim().length < 2 ||
      typeof email !== 'string' ||
      !email.includes('@') ||
      typeof subject !== 'string' ||
      subject.trim().length < 2 ||
      typeof message !== 'string' ||
      message.trim().length < 10
    ) {
      res.status(400).json({ error: 'Please complete all required inquiry fields.' });
      return;
    }

    const saved = store.saveContactMessage({
      name,
      email,
      subject,
      message,
      userId: req.authSession?.user.id,
    });
    res.status(201).json({
      ok: true,
      id: saved.id,
      receivedAt: saved.createdAt,
    });
  });

  // --- Customer Protected Portal Endpoints ---
  app.get('/api/account/profile', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.authSession!.user;
    const extra = store.getCustomerProfileExtra(user.id);
    res.json({ user, extra });
  });

  app.patch(
    '/api/account/profile',
    requireAuth,
    jsonBody,
    (req: AuthenticatedRequest, res: Response) => {
      const user = req.authSession!.user;
      const body = (req.body || {}) as Record<string, unknown>;
      // Explicitly block any role escalation payload
      if ('role' in body && body.role !== user.role) {
        rbac.logActivity({
          actorId: user.id,
          actorName: user.display_name,
          actorRole: user.role,
          action: 'SECURITY_VIOLATION',
          severity: 'security',
          detail: 'Attempted to include disallowed role field in profile update.',
          ip: req.clientIp,
        });
        res.status(403).json({ error: 'Users cannot modify their own role.' });
        return;
      }
      const saved = store.saveCustomerProfileExtra({
        uid: user.id,
        company: typeof body.company === 'string' ? body.company.trim().slice(0, 120) : undefined,
        phone: typeof body.phone === 'string' ? body.phone.trim().slice(0, 40) : undefined,
        city: typeof body.city === 'string' ? body.city.trim().slice(0, 80) : undefined,
        country: typeof body.country === 'string' ? body.country.trim().slice(0, 80) : undefined,
        preferredLanguage: body.preferredLanguage === 'en' ? 'en' : 'ar',
      });
      res.json({ ok: true, extra: saved });
    },
  );

  app.get('/api/orders', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ orders: store.getOrdersForUser(req.authSession!.user.id) });
  });

  app.post('/api/orders', requireAuth, jsonBody, (req: AuthenticatedRequest, res: Response) => {
    const user = req.authSession!.user;
    const body = (req.body || {}) as Record<string, unknown>;
    const items = Array.isArray(body.items) ? body.items : [];
    const customerName =
      typeof body.customerName === 'string' && body.customerName.trim().length >= 2
        ? body.customerName.trim()
        : user.display_name;

    if (items.length === 0) {
      res.status(400).json({ error: 'Cart is empty.' });
      return;
    }

    const sanitizedItems = items.map((item: Record<string, unknown>) => ({
      productId: String(item.productId || ''),
      productCode: String(item.productCode || ''),
      nameEn: String(item.nameEn || ''),
      nameAr: String(item.nameAr || ''),
      priceEgp: Math.max(0, Number(item.priceEgp) || 0),
    }));

    const order = store.createOrder({
      userId: user.id,
      customerName,
      items: sanitizedItems,
      notes: typeof body.notes === 'string' ? body.notes : undefined,
      paymentConfigured: isPaymentConfigured(),
    });
    res.status(201).json({ ok: true, order });
  });

  app.post('/api/orders/:id/cancel', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const cancelled = store.cancelUserOrder(req.params.id, req.authSession!.user.id);
    if (!cancelled) {
      res.status(404).json({ error: 'Pending order not found for your account.' });
      return;
    }
    res.json({ ok: true, order: cancelled });
  });

  app.get('/api/downloads', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    res.json({ permissions: store.getPermissionsForUser(req.authSession!.user.id) });
  });

  app.get('/api/products/:id/asset', requireAuth, (req: AuthenticatedRequest, res: Response) => {
    const user = req.authSession!.user;
    const isStaff = user.role === 'super_admin' || user.role === 'assistant_admin';
    if (!isStaff && !store.hasActivePermission(user.id, req.params.id)) {
      res.status(403).json({ error: 'No active download license for this asset.' });
      return;
    }
    const asset = store.getProductAsset(req.params.id);
    if (!asset) {
      res.status(404).json({ error: 'Asset package not attached yet.' });
      return;
    }
    res.json({ asset });
  });

  // --- Shared Staff Router (Super Admin + Assistant Admin) ---
  // Customers attempting any /api/admin/* or /api/assistant/* get 403 + SECURITY_VIOLATION log
  const staffGuard = [requireAuth, requireRoles(['super_admin', 'assistant_admin'])];
  const superAdminGuard = [requireAuth, requireRoles(['super_admin'])];

  const handleStaffOverview = (_req: AuthenticatedRequest, res: Response) => {
    const products = store.getProducts(true);
    const orders = store.getAllOrders();
    const permissions = store.getAllPermissions();
    const inquiries = store.getContactMessages();
    const announcements = rbac.getAnnouncements(false);
    const customers = rbac.listUsersForRole('assistant_admin');
    res.json({
      stats: {
        totalProducts: products.length,
        publishedProducts: products.filter((p) => p.published).length,
        totalOrders: orders.length,
        pendingOrders: orders.filter((o) => o.orderStatus === 'pending').length,
        paidRevenueEgp: orders
          .filter((o) => o.paymentStatus === 'paid')
          .reduce((sum, o) => sum + o.totalEgp, 0),
        activeLicenses: permissions.filter((p) => p.enabled).length,
        totalCustomers: customers.length,
        openInquiries: inquiries.filter((m) => m.status !== 'resolved').length,
        activeAnnouncements: announcements.filter((a) => a.active).length,
      },
    });
  };

  app.get('/api/admin/overview', ...staffGuard, handleStaffOverview);
  app.get('/api/assistant/overview', ...staffGuard, handleStaffOverview);

  // Products management (Super Admin & Assistant Admin)
  const listProductsStaff = (_req: Request, res: Response) => {
    res.json({ products: store.getProducts(true) });
  };
  const upsertProductStaff = (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as StoredProduct & { isNew?: boolean };
    if (!body.id || !body.productCode || !body.nameEn || !body.nameAr) {
      res.status(400).json({ error: 'Missing required product fields.' });
      return;
    }
    const saved = store.saveProduct(body, Boolean(body.isNew));
    rbac.logActivity({
      actorId: req.authSession!.user.id,
      actorName: req.authSession!.user.display_name,
      actorRole: req.authSession!.user.role,
      action: body.isNew ? 'PRODUCT_CREATED' : 'PRODUCT_UPDATED',
      severity: 'info',
      detail: `Saved product ${saved.productCode} (${saved.nameEn}).`,
      ip: req.clientIp,
    });
    res.json({ ok: true, product: saved });
  };
  const deleteProductStaff = (req: AuthenticatedRequest, res: Response) => {
    store.deleteProduct(req.params.id);
    rbac.logActivity({
      actorId: req.authSession!.user.id,
      actorName: req.authSession!.user.display_name,
      actorRole: req.authSession!.user.role,
      action: 'PRODUCT_DELETED',
      severity: 'warning',
      detail: `Deleted product ${req.params.id}.`,
      ip: req.clientIp,
    });
    res.json({ ok: true });
  };

  app.get('/api/admin/products', ...staffGuard, listProductsStaff);
  app.get('/api/assistant/products', ...staffGuard, listProductsStaff);
  app.post('/api/admin/products', ...staffGuard, jsonBody, upsertProductStaff);
  app.post('/api/assistant/products', ...staffGuard, jsonBody, upsertProductStaff);
  app.delete('/api/admin/products/:id', ...staffGuard, deleteProductStaff);
  app.delete('/api/assistant/products/:id', ...staffGuard, deleteProductStaff);

  app.post('/api/admin/product-assets', ...staffGuard, jsonBody, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as {
      productId: string;
      fileName: string;
      fileSize: string;
      storagePath?: string;
      downloadUrl?: string;
    };
    if (!body.productId || !body.fileName) {
      res.status(400).json({ error: 'productId and fileName are required.' });
      return;
    }
    const asset = store.saveProductAsset(body);
    res.json({ ok: true, asset });
  });

  // Categories management
  app.get('/api/admin/categories', ...staffGuard, (_req: Request, res: Response) => {
    res.json({ categories: store.getCategories(true) });
  });
  app.post('/api/admin/categories/init', ...staffGuard, (_req: Request, res: Response) => {
    res.json({ ok: true, categories: store.initDefaultCategories() });
  });
  app.post('/api/admin/categories', ...staffGuard, jsonBody, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as StoredCategory & { isNew?: boolean };
    if (!body.id || !body.slug || !body.nameEn || !body.nameAr) {
      res.status(400).json({ error: 'Missing required category fields.' });
      return;
    }
    const category = store.saveCategory(body, Boolean(body.isNew));
    res.json({ ok: true, category });
  });
  app.delete('/api/admin/categories/:id', ...staffGuard, (req: Request, res: Response) => {
    store.deleteCategory(req.params.id);
    res.json({ ok: true });
  });

  // Orders & Permissions management
  const listOrdersStaff = (_req: Request, res: Response) => {
    res.json({ orders: store.getAllOrders(), permissions: store.getAllPermissions() });
  };
  const updateOrderStaff = (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as {
      paymentStatus: PaymentStatus;
      orderStatus: OrderStatus;
      notes?: string;
    };
    const updated = store.updateOrderStatus({
      orderId: req.params.id,
      paymentStatus: body.paymentStatus,
      orderStatus: body.orderStatus,
      notes: body.notes,
    });
    if (!updated) {
      res.status(404).json({ error: 'Order not found.' });
      return;
    }
    rbac.logActivity({
      actorId: req.authSession!.user.id,
      actorName: req.authSession!.user.display_name,
      actorRole: req.authSession!.user.role,
      action: 'ORDER_UPDATED',
      severity: 'info',
      detail: `Updated order ${updated.orderNumber} (${body.paymentStatus} / ${body.orderStatus}).`,
      ip: req.clientIp,
    });
    res.json({ ok: true, order: updated });
  };
  const setPermissionStaff = (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as {
      userId: string;
      productId: string;
      productCode?: string;
      productNameEn?: string;
      productNameAr?: string;
      orderId?: string;
      enabled: boolean;
    };
    if (!body.userId || !body.productId) {
      res.status(400).json({ error: 'userId and productId are required.' });
      return;
    }
    const permission = store.setDownloadPermission({
      ...body,
      grantedBy: req.authSession!.user.id,
    });
    rbac.logActivity({
      actorId: req.authSession!.user.id,
      actorName: req.authSession!.user.display_name,
      actorRole: req.authSession!.user.role,
      action: body.enabled ? 'LICENSE_GRANTED' : 'LICENSE_REVOKED',
      severity: 'info',
      detail: `${body.enabled ? 'Granted' : 'Revoked'} download permission for user ${body.userId} / product ${body.productId}.`,
      ip: req.clientIp,
    });
    res.json({ ok: true, permission });
  };

  app.get('/api/admin/orders', ...staffGuard, listOrdersStaff);
  app.get('/api/assistant/orders', ...staffGuard, listOrdersStaff);
  app.patch('/api/admin/orders/:id', ...staffGuard, jsonBody, updateOrderStaff);
  app.patch('/api/assistant/orders/:id', ...staffGuard, jsonBody, updateOrderStaff);
  app.post('/api/admin/permissions', ...staffGuard, jsonBody, setPermissionStaff);
  app.post('/api/assistant/permissions', ...staffGuard, jsonBody, setPermissionStaff);

  // Inquiries & Announcements
  const listInquiriesStaff = (_req: Request, res: Response) => {
    res.json({ messages: store.getContactMessages() });
  };
  const updateInquiryStaff = (req: Request, res: Response) => {
    const body = (req.body || {}) as { status: 'new' | 'reviewed' | 'resolved' };
    const updated = store.updateContactMessageStatus(req.params.id, body.status);
    if (!updated) {
      res.status(404).json({ error: 'Inquiry not found.' });
      return;
    }
    res.json({ ok: true, message: updated });
  };
  const listAnnouncementsStaff = (_req: Request, res: Response) => {
    res.json({ announcements: rbac.getAnnouncements(false) });
  };
  const createAnnouncementStaff = (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as {
      titleEn: string;
      titleAr: string;
      bodyEn: string;
      bodyAr: string;
      active?: boolean;
    };
    if (!body.titleEn?.trim() || !body.bodyEn?.trim()) {
      res.status(400).json({ error: 'Announcement title and body are required.' });
      return;
    }
    const announcement = rbac.saveAnnouncement({
      actorId: req.authSession!.user.id,
      actorName: req.authSession!.user.display_name,
      actorRole: req.authSession!.user.role,
      titleEn: body.titleEn,
      titleAr: body.titleAr || body.titleEn,
      bodyEn: body.bodyEn,
      bodyAr: body.bodyAr || body.bodyEn,
      active: body.active !== false,
    });
    res.status(201).json({ ok: true, announcement });
  };
  const deleteAnnouncementStaff = (req: AuthenticatedRequest, res: Response) => {
    rbac.deleteAnnouncement({
      actorId: req.authSession!.user.id,
      actorName: req.authSession!.user.display_name,
      actorRole: req.authSession!.user.role,
      id: req.params.id,
    });
    res.json({ ok: true });
  };

  app.get('/api/admin/inquiries', ...staffGuard, listInquiriesStaff);
  app.get('/api/assistant/inquiries', ...staffGuard, listInquiriesStaff);
  app.patch('/api/admin/inquiries/:id', ...staffGuard, jsonBody, updateInquiryStaff);
  app.patch('/api/assistant/inquiries/:id', ...staffGuard, jsonBody, updateInquiryStaff);
  app.get('/api/admin/announcements', ...staffGuard, listAnnouncementsStaff);
  app.get('/api/assistant/announcements', ...staffGuard, listAnnouncementsStaff);
  app.post('/api/admin/announcements', ...staffGuard, jsonBody, createAnnouncementStaff);
  app.post('/api/assistant/announcements', ...staffGuard, jsonBody, createAnnouncementStaff);
  app.delete('/api/admin/announcements/:id', ...staffGuard, deleteAnnouncementStaff);
  app.delete('/api/assistant/announcements/:id', ...staffGuard, deleteAnnouncementStaff);

  // Customers listing & status management (RbacService restricts assistant to customers only)
  const listCustomersStaff = (req: AuthenticatedRequest, res: Response) => {
    const users = rbac.listUsersForRole(req.authSession!.user.role).filter(
      (u) => u.role === 'customer',
    );
    const enriched = users.map((u) => ({
      user: u,
      extra: store.getCustomerProfileExtra(u.id),
    }));
    res.json({ customers: enriched });
  };
  const updateCustomerStatusStaff = (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as { status: AccountStatus };
    const result = rbac.updateUserStatus({
      actorId: req.authSession!.user.id,
      actorName: req.authSession!.user.display_name,
      actorRole: req.authSession!.user.role,
      targetUserId: req.params.id,
      status: body.status,
      ip: req.clientIp,
    });
    if (result.ok === false) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, user: result.user });
  };

  app.get('/api/admin/customers', ...staffGuard, listCustomersStaff);
  app.get('/api/assistant/customers', ...staffGuard, listCustomersStaff);
  app.patch('/api/admin/customers/:id/status', ...staffGuard, jsonBody, updateCustomerStatusStaff);
  app.patch('/api/assistant/customers/:id/status', ...staffGuard, jsonBody, updateCustomerStatusStaff);

  // --- SUPER ADMIN ONLY Endpoints (403 + SECURITY_VIOLATION for assistant_admin & customer) ---
  app.get('/api/admin/users', ...superAdminGuard, (_req: Request, res: Response) => {
    res.json({ users: rbac.listUsersForRole('super_admin') });
  });

  app.post('/api/admin/assistants', ...superAdminGuard, jsonBody, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as {
      displayName: string;
      username: string;
      email?: string;
      password: string;
    };
    const result = rbac.createAssistantAdmin({
      actorId: req.authSession!.user.id,
      actorName: req.authSession!.user.display_name,
      actorRole: req.authSession!.user.role,
      displayName: body.displayName || '',
      username: body.username || '',
      email: body.email,
      password: body.password || '',
      ip: req.clientIp,
    });
    if (result.ok === false) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.status(201).json({ ok: true, user: result.user });
  });

  app.patch('/api/admin/users/:id/role', ...superAdminGuard, jsonBody, (req: AuthenticatedRequest, res: Response) => {
    const body = (req.body || {}) as { role: UserRole };
    if (!['super_admin', 'assistant_admin', 'customer'].includes(body.role)) {
      res.status(400).json({ error: 'Invalid target role.' });
      return;
    }
    const result = rbac.updateUserRole({
      actorId: req.authSession!.user.id,
      actorName: req.authSession!.user.display_name,
      actorRole: req.authSession!.user.role,
      targetUserId: req.params.id,
      nextRole: body.role,
      ip: req.clientIp,
    });
    if (result.ok === false) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, user: result.user });
  });

  app.get('/api/admin/security-settings', ...superAdminGuard, (_req: Request, res: Response) => {
    res.json({ settings: rbac.getSecuritySettings() });
  });

  app.put('/api/admin/security-settings', ...superAdminGuard, jsonBody, (req: AuthenticatedRequest, res: Response) => {
    const result = rbac.updateSecuritySettings({
      actorId: req.authSession!.user.id,
      actorName: req.authSession!.user.display_name,
      actorRole: req.authSession!.user.role,
      updates: (req.body || {}) as Record<string, never>,
      ip: req.clientIp,
    });
    if (result.ok === false) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ ok: true, settings: result.settings });
  });

  app.get('/api/admin/activity-logs', ...superAdminGuard, (req: AuthenticatedRequest, res: Response) => {
    const result = rbac.getActivityLogs(
      req.authSession!.user.id,
      req.authSession!.user.display_name,
      req.authSession!.user.role,
      req.clientIp,
    );
    if (result.ok === false) {
      res.status(result.status).json({ error: result.error });
      return;
    }
    res.json({ logs: result.logs });
  });

  // --- Binary Upload Endpoint (Accepts RBAC Staff Session OR Firebase Admin Bearer Token) ---
  app.post(
    '/api/upload',
    express.raw({ type: '*/*', limit: '250mb' }),
    async (req: AuthenticatedRequest, res: Response) => {
      let authorized = false;

      if (req.authSession) {
        const csrfHeader = String(req.headers['x-csrf-token'] || '');
        if (!csrfHeader || csrfHeader !== req.authSession.session.csrfToken) {
          res.status(403).json({ error: 'Invalid CSRF token for upload.' });
          return;
        }
        if (
          req.authSession.user.role === 'super_admin' ||
          req.authSession.user.role === 'assistant_admin'
        ) {
          authorized = true;
        } else {
          res.status(403).json({ error: 'Administrator authorization required.' });
          return;
        }
      } else {
        const authHeader = req.headers.authorization;
        const verified = await verifyFirebaseToken(ROOT_DIR, authHeader);
        if (!verified) {
          res.status(401).json({ error: 'Authentication required for uploads.' });
          return;
        }
        const idToken = authHeader!.slice(7).trim();
        const access = await checkFirestoreAdminOrPermission(
          ROOT_DIR,
          idToken,
          verified.uid,
          verified.email,
          verified.emailVerified,
        );
        if (!access.isAdmin) {
          res.status(403).json({ error: 'Administrator authorization required.' });
          return;
        }
        authorized = true;
      }

      if (!authorized) {
        res.status(403).json({ error: 'Unauthorized.' });
        return;
      }

      const rawName = String(req.headers['x-file-name'] || 'asset.bin');
      const uploadKind = String(req.headers['x-upload-kind'] || 'preview');
      const productId = sanitizeFileName(String(req.headers['x-product-id'] || 'general'));
      const cleanName = `${Date.now()}_${sanitizeFileName(rawName)}`;
      const buffer = Buffer.isBuffer(req.body) ? req.body : Buffer.from(req.body || '');

      if (buffer.length === 0) {
        res.status(400).json({ error: 'Empty upload payload.' });
        return;
      }

      if (uploadKind === 'archive') {
        const targetDir = path.join(ARCHIVES_DIR, productId);
        fs.mkdirSync(targetDir, { recursive: true });
        const targetPath = path.join(targetDir, cleanName);
        fs.writeFileSync(targetPath, buffer);
        res.status(201).json({
          ok: true,
          fileName: cleanName,
          sizeBytes: buffer.length,
          storagePath: `local://archives/${productId}/${cleanName}`,
          downloadUrl: `/api/download-archive/${encodeURIComponent(productId)}/${encodeURIComponent(cleanName)}`,
        });
        return;
      }

      const targetPath = path.join(PREVIEWS_DIR, cleanName);
      fs.writeFileSync(targetPath, buffer);
      res.status(201).json({
        ok: true,
        fileName: cleanName,
        sizeBytes: buffer.length,
        downloadUrl: `/api/media/${encodeURIComponent(cleanName)}`,
      });
    },
  );

  // Public preview image delivery
  app.get('/api/media/:filename', (req: Request, res: Response) => {
    const safeName = sanitizeFileName(req.params.filename || '');
    const targetPath = path.join(PREVIEWS_DIR, safeName);
    if (!targetPath.startsWith(PREVIEWS_DIR) || !fs.existsSync(targetPath)) {
      res.status(404).json({ error: 'Media asset not found.' });
      return;
    }
    res.sendFile(targetPath);
  });

  // Protected 3D asset archive download (Accepts RBAC session OR Firebase Bearer token)
  app.get(
    '/api/download-archive/:productId/:filename',
    async (req: AuthenticatedRequest, res: Response) => {
      const productId = sanitizeFileName(req.params.productId || '');
      const filename = sanitizeFileName(req.params.filename || '');

      let allowed = false;
      if (req.authSession) {
        const role = req.authSession.user.role;
        allowed =
          role === 'super_admin' ||
          role === 'assistant_admin' ||
          store.hasActivePermission(req.authSession.user.id, productId);
      } else {
        const authHeader = req.headers.authorization;
        const verified = await verifyFirebaseToken(ROOT_DIR, authHeader);
        if (!verified) {
          res.status(401).json({ error: 'Authentication required to download licensed assets.' });
          return;
        }
        const idToken = authHeader!.slice(7).trim();
        const access = await checkFirestoreAdminOrPermission(
          ROOT_DIR,
          idToken,
          verified.uid,
          verified.email,
          verified.emailVerified,
          productId,
        );
        allowed = access.isAdmin || access.hasPermission;
      }

      if (!allowed) {
        res.status(403).json({ error: 'You do not have an active download license for this asset.' });
        return;
      }

      const targetPath = path.join(ARCHIVES_DIR, productId, filename);
      if (!targetPath.startsWith(ARCHIVES_DIR) || !fs.existsSync(targetPath)) {
        res.status(404).json({ error: 'Protected archive file not found on server.' });
        return;
      }

      res.download(targetPath, filename);
    },
  );

  // Complete sanitized Project Export ZIP archive (Super Admin only OR sanitized public export?Wait — keep sanitized without secrets; never leaks admin passwords/hashes/server-data!)
  app.get('/api/export-project', async (_req: Request, res: Response) => {
    try {
      const zip = new JSZip();
      addDirectoryToZip(zip, ROOT_DIR, 'ma-building-marketplace');

      const archiveBuffer = await zip.generateAsync({
        type: 'nodebuffer',
        compression: 'DEFLATE',
        compressionOptions: { level: 6 },
      });

      res.setHeader('Content-Type', 'application/zip');
      res.setHeader(
        'Content-Disposition',
        'attachment; filename="MA-BUILDING-Marketplace-Source.zip"',
      );
      res.send(archiveBuffer);
    } catch (error) {
      console.error('Export ZIP error:', error);
      res.status(500).json({ error: 'Failed to generate project export archive.' });
    }
  });

  return { app, rbac, store };
}
