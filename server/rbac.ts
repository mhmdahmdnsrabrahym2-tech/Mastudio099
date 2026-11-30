import bcrypt from 'bcryptjs';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export type UserRole = 'super_admin' | 'assistant_admin' | 'customer';
export type AccountStatus = 'active' | 'suspended' | 'locked';

export interface RbacUserRecord {
  id: string;
  display_name: string;
  email: string;
  username: string;
  phone: string;
  company?: string;
  password_hash: string;
  role: UserRole;
  account_status: AccountStatus;
  created_at: string;
  last_login: string | null;
  failed_attempts: number;
  locked_until: string | null;
}

export interface SafeUserView {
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

export interface SessionRecord {
  token: string;
  userId: string;
  role: UserRole;
  csrfToken: string;
  rememberMe: boolean;
  createdAt: number;
  expiresAt: number;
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

export interface RbacDatabaseShape {
  users: RbacUserRecord[];
  sessions: SessionRecord[];
  activityLogs: ActivityLogEntry[];
  announcements: AnnouncementRecord[];
  securitySettings: SecuritySettings;
}

export interface ProvisionConfig {
  superAdminPassword?: string;
  superAdminPasswordHash?: string;
  assistantAdminPassword?: string;
  assistantAdminPasswordHash?: string;
  adminSecurityPin?: string;
}

const DEFAULT_SECURITY_SETTINGS: SecuritySettings = {
  maxFailedAttempts: 5,
  lockoutMinutes: 15,
  rateLimitMaxPer5Min: 20,
  adminSessionHours: 8,
  customerSessionDays: 14,
  requireAdminPin: false,
  paymentProviderConfigured: false,
  paymentProviderName: '',
};

export function sanitizeUser(user: RbacUserRecord): SafeUserView {
  return {
    id: user.id,
    display_name: user.display_name,
    email: user.email,
    username: user.username,
    phone: user.phone,
    company: user.company,
    role: user.role,
    account_status: user.account_status,
    created_at: user.created_at,
    last_login: user.last_login,
  };
}

export function getRoleRedirectPath(role: UserRole): string {
  switch (role) {
    case 'super_admin':
      return '/admin/dashboard';
    case 'assistant_admin':
      return '/assistant/dashboard';
    case 'customer':
    default:
      return '/account';
  }
}

export function normalizePhone(raw: string): string {
  return raw.replace(/[\s\-()]/g, '').trim();
}

export class RbacService {
  private readonly dbPath: string;
  private state: RbacDatabaseShape;
  private rateLimitBuckets = new Map<string, number[]>();
  private adminSecurityPin: string;

  constructor(storageFilePath: string, provision?: ProvisionConfig) {
    this.dbPath = storageFilePath;
    fs.mkdirSync(path.dirname(this.dbPath), { recursive: true });
    this.state = this.loadState();
    this.adminSecurityPin = provision?.adminSecurityPin || process.env.ADMIN_SECURITY_PIN || '';
    this.provisionPrivilegedAccounts(provision);
  }

  private loadState(): RbacDatabaseShape {
    try {
      if (fs.existsSync(this.dbPath)) {
        const raw = fs.readFileSync(this.dbPath, 'utf-8');
        const parsed = JSON.parse(raw) as Partial<RbacDatabaseShape>;
        return {
          users: Array.isArray(parsed.users) ? parsed.users : [],
          sessions: Array.isArray(parsed.sessions) ? parsed.sessions : [],
          activityLogs: Array.isArray(parsed.activityLogs) ? parsed.activityLogs : [],
          announcements: Array.isArray(parsed.announcements) ? parsed.announcements : [],
          securitySettings: {
            ...DEFAULT_SECURITY_SETTINGS,
            ...(parsed.securitySettings || {}),
          },
        };
      }
    } catch {
      // Fall back to fresh state if file is unreadable
    }
    return {
      users: [],
      sessions: [],
      activityLogs: [],
      announcements: [],
      securitySettings: { ...DEFAULT_SECURITY_SETTINGS },
    };
  }

  private saveState(): void {
    fs.writeFileSync(this.dbPath, JSON.stringify(this.state, null, 2), 'utf-8');
  }

  public logActivity(entry: Omit<ActivityLogEntry, 'id' | 'createdAt'>): void {
    const record: ActivityLogEntry = {
      id: `log_${Date.now()}_${crypto.randomBytes(3).toString('hex')}`,
      createdAt: new Date().toISOString(),
      ...entry,
    };
    this.state.activityLogs.unshift(record);
    if (this.state.activityLogs.length > 500) {
      this.state.activityLogs = this.state.activityLogs.slice(0, 500);
    }
    this.saveState();
  }

  public provisionPrivilegedAccounts(config?: ProvisionConfig): void {
    const superPass = config?.superAdminPassword ?? process.env.SUPER_ADMIN_PASSWORD ?? '';
    const superHashEnv =
      config?.superAdminPasswordHash ?? process.env.SUPER_ADMIN_PASSWORD_HASH ?? '';
    const assistantPass =
      config?.assistantAdminPassword ?? process.env.ASSISTANT_ADMIN_PASSWORD ?? '';
    const assistantHashEnv =
      config?.assistantAdminPasswordHash ?? process.env.ASSISTANT_ADMIN_PASSWORD_HASH ?? '';

    const now = new Date().toISOString();

    // 1. General Administrator: MOHAMMED AHMED (mastudio@gmail.com)
    let superAdmin = this.state.users.find((u) => u.id === 'admin_super_mohammed');
    const resolvedSuperHash = superHashEnv || (superPass ? bcrypt.hashSync(superPass, 10) : '');

    if (!superAdmin) {
      superAdmin = {
        id: 'admin_super_mohammed',
        display_name: 'MOHAMMED AHMED',
        email: 'mastudio@gmail.com',
        username: 'mastudio',
        phone: '',
        password_hash: resolvedSuperHash,
        role: 'super_admin',
        account_status: 'active',
        created_at: now,
        last_login: null,
        failed_attempts: 0,
        locked_until: null,
      };
      this.state.users.push(superAdmin);
    } else {
      superAdmin.display_name = 'MOHAMMED AHMED';
      superAdmin.email = 'mastudio@gmail.com';
      superAdmin.username = 'mastudio';
      superAdmin.role = 'super_admin';
      if (resolvedSuperHash) {
        superAdmin.password_hash = resolvedSuperHash;
      }
    }

    // 2. Assistant Administrator: CEO ASSISTANT (ceomastudio)
    let assistantAdmin = this.state.users.find((u) => u.id === 'admin_assistant_ceo');
    const resolvedAssistantHash =
      assistantHashEnv || (assistantPass ? bcrypt.hashSync(assistantPass, 10) : '');

    if (!assistantAdmin) {
      assistantAdmin = {
        id: 'admin_assistant_ceo',
        display_name: 'CEO ASSISTANT',
        email: '',
        username: 'ceomastudio',
        phone: '',
        password_hash: resolvedAssistantHash,
        role: 'assistant_admin',
        account_status: 'active',
        created_at: now,
        last_login: null,
        failed_attempts: 0,
        locked_until: null,
      };
      this.state.users.push(assistantAdmin);
    } else {
      assistantAdmin.display_name = 'CEO ASSISTANT';
      assistantAdmin.username = 'ceomastudio';
      assistantAdmin.role = 'assistant_admin';
      if (resolvedAssistantHash) {
        assistantAdmin.password_hash = resolvedAssistantHash;
      }
    }

    this.saveState();
  }

  public checkRateLimit(key: string): boolean {
    const now = Date.now();
    const windowMs = 5 * 60 * 1000;
    const maxAttempts = this.state.securitySettings.rateLimitMaxPer5Min;
    const timestamps = (this.rateLimitBuckets.get(key) || []).filter((t) => now - t < windowMs);
    if (timestamps.length >= maxAttempts) {
      this.rateLimitBuckets.set(key, timestamps);
      return false;
    }
    timestamps.push(now);
    this.rateLimitBuckets.set(key, timestamps);
    return true;
  }

  public registerCustomer(params: {
    displayName: string;
    email?: string;
    phone?: string;
    password: string;
    company?: string;
    ip?: string;
  }): { ok: true; user: SafeUserView; session: SessionRecord } | { ok: false; status: number; error: string } {
    const displayName = params.displayName.trim();
    const email = (params.email || '').trim().toLowerCase();
    const phone = normalizePhone(params.phone || '');
    const password = params.password || '';

    if (displayName.length < 2 || displayName.length > 120) {
      return { ok: false, status: 400, error: 'Display name must be between 2 and 120 characters.' };
    }
    if (!email && !phone) {
      return { ok: false, status: 400, error: 'Provide either an email address or a phone number.' };
    }
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      return { ok: false, status: 400, error: 'Please provide a valid email address.' };
    }
    if (phone && !/^\+?[0-9]{8,16}$/.test(phone)) {
      return { ok: false, status: 400, error: 'Please provide a valid phone number (8-16 digits).' };
    }
    if (password.length < 8) {
      return { ok: false, status: 400, error: 'Password must be at least 8 characters long.' };
    }

    // Never allow registering with an existing or privileged identifier
    const conflict = this.state.users.find(
      (u) =>
        (email && (u.email.toLowerCase() === email || u.username.toLowerCase() === email)) ||
        (phone && u.phone === phone),
    );
    if (conflict) {
      return { ok: false, status: 409, error: 'An account with this email or phone already exists.' };
    }

    const now = new Date().toISOString();
    const newUser: RbacUserRecord = {
      id: `usr_${crypto.randomBytes(8).toString('hex')}`,
      display_name: displayName,
      email,
      username: email ? email.split('@')[0] : phone,
      phone,
      company: params.company?.trim().slice(0, 120) || '',
      password_hash: bcrypt.hashSync(password, 10),
      role: 'customer',
      account_status: 'active',
      created_at: now,
      last_login: now,
      failed_attempts: 0,
      locked_until: null,
    };

    this.state.users.push(newUser);
    const session = this.createSession(newUser, false);
    this.logActivity({
      actorId: newUser.id,
      actorName: newUser.display_name,
      actorRole: 'customer',
      action: 'CUSTOMER_REGISTERED',
      severity: 'info',
      detail: `Customer registered via ${email ? 'email' : 'phone'}.`,
      ip: params.ip,
    });
    return { ok: true, user: sanitizeUser(newUser), session };
  }

  public authenticate(params: {
    identifier: string;
    password: string;
    rememberMe?: boolean;
    adminPin?: string;
    ip?: string;
  }):
    | { ok: true; user: SafeUserView; session: SessionRecord; redirectTo: string }
    | { ok: false; status: number; error: string; requiresAdminPin?: boolean } {
    const rawIdentifier = params.identifier.trim();
    const lowerId = rawIdentifier.toLowerCase();
    const phoneId = normalizePhone(rawIdentifier);

    if (!rawIdentifier || !params.password) {
      return { ok: false, status: 400, error: 'Login identifier and password are required.' };
    }

    if (!this.checkRateLimit(params.ip || 'global')) {
      this.logActivity({
        actorId: lowerId,
        actorName: rawIdentifier,
        actorRole: 'anonymous',
        action: 'LOGIN_RATE_LIMITED',
        severity: 'security',
        detail: `Rate limit exceeded for identifier ${rawIdentifier}.`,
        ip: params.ip,
      });
      return { ok: false, status: 429, error: 'Too many login attempts. Please try again later.' };
    }

    const user = this.state.users.find(
      (u) =>
        (u.email && u.email.toLowerCase() === lowerId) ||
        (u.username && u.username.toLowerCase() === lowerId) ||
        (u.phone && phoneId && u.phone === phoneId),
    );

    if (!user) {
      this.logActivity({
        actorId: 'unknown',
        actorName: rawIdentifier,
        actorRole: 'anonymous',
        action: 'LOGIN_FAILED',
        severity: 'warning',
        detail: `Failed login for unknown identifier "${rawIdentifier}".`,
        ip: params.ip,
      });
      return { ok: false, status: 401, error: 'Invalid credentials.' };
    }

    if (user.account_status === 'suspended') {
      return { ok: false, status: 403, error: 'This account has been suspended.' };
    }

    if (user.locked_until && Date.parse(user.locked_until) > Date.now()) {
      return {
        ok: false,
        status: 423,
        error: 'Account temporarily locked due to repeated failed login attempts.',
      };
    } else if (user.locked_until && Date.parse(user.locked_until) <= Date.now()) {
      user.locked_until = null;
      user.failed_attempts = 0;
      if (user.account_status === 'locked') user.account_status = 'active';
    }

    if (!user.password_hash) {
      return {
        ok: false,
        status: 503,
        error:
          'Privileged account credentials are not configured on the server environment yet.',
      };
    }

    const passwordValid = bcrypt.compareSync(params.password, user.password_hash);
    if (!passwordValid) {
      user.failed_attempts += 1;
      if (user.failed_attempts >= this.state.securitySettings.maxFailedAttempts) {
        const lockUntil = new Date(
          Date.now() + this.state.securitySettings.lockoutMinutes * 60 * 1000,
        ).toISOString();
        user.locked_until = lockUntil;
        user.account_status = 'locked';
        this.logActivity({
          actorId: user.id,
          actorName: user.display_name,
          actorRole: user.role,
          action: 'ACCOUNT_LOCKED',
          severity: 'security',
          detail: `Account locked after ${user.failed_attempts} failed password attempts.`,
          ip: params.ip,
        });
      } else {
        this.logActivity({
          actorId: user.id,
          actorName: user.display_name,
          actorRole: user.role,
          action: 'LOGIN_FAILED',
          severity: 'warning',
          detail: `Invalid password attempt (${user.failed_attempts}).`,
          ip: params.ip,
        });
      }
      this.saveState();
      return { ok: false, status: 401, error: 'Invalid credentials.' };
    }

    // Stronger verification check for privileged accounts if configured in security settings
    if (
      (user.role === 'super_admin' || user.role === 'assistant_admin') &&
      this.state.securitySettings.requireAdminPin &&
      this.adminSecurityPin
    ) {
      if (!params.adminPin) {
        return {
          ok: false,
          status: 401,
          error: 'Secondary administrator security PIN is required.',
          requiresAdminPin: true,
        };
      }
      if (params.adminPin !== this.adminSecurityPin) {
        this.logActivity({
          actorId: user.id,
          actorName: user.display_name,
          actorRole: user.role,
          action: 'ADMIN_PIN_FAILED',
          severity: 'security',
          detail: 'Failed secondary security PIN check for privileged account.',
          ip: params.ip,
        });
        return { ok: false, status: 401, error: 'Invalid administrator security PIN.' };
      }
    }

    user.failed_attempts = 0;
    user.locked_until = null;
    if (user.account_status === 'locked') user.account_status = 'active';
    user.last_login = new Date().toISOString();

    const session = this.createSession(user, Boolean(params.rememberMe));
    this.logActivity({
      actorId: user.id,
      actorName: user.display_name,
      actorRole: user.role,
      action: user.role === 'customer' ? 'USER_LOGIN' : 'ADMIN_LOGIN',
      severity: 'info',
      detail: `${user.role} signed in successfully.`,
      ip: params.ip,
    });

    return {
      ok: true,
      user: sanitizeUser(user),
      session,
      redirectTo: getRoleRedirectPath(user.role),
    };
  }

  public authenticateExternalGoogleOwner(params: {
    uid: string;
    email: string;
    displayName: string;
    ip?: string;
  }): { user: SafeUserView; session: SessionRecord; redirectTo: string } {
    const emailLower = params.email.trim().toLowerCase();
    const isSuper =
      emailLower === 'mhmdahmdnsrabrahym2@gmail.com' || emailLower === 'mastudio@gmail.com';

    let user = this.state.users.find(
      (u) => u.id === params.uid || (u.email && u.email.toLowerCase() === emailLower),
    );
    const now = new Date().toISOString();

    if (!user) {
      user = {
        id: isSuper ? 'admin_super_mohammed' : params.uid,
        display_name: isSuper ? 'MOHAMMED AHMED' : params.displayName || emailLower,
        email: emailLower,
        username: emailLower.split('@')[0],
        phone: '',
        password_hash: '',
        role: isSuper ? 'super_admin' : 'customer',
        account_status: 'active',
        created_at: now,
        last_login: now,
        failed_attempts: 0,
        locked_until: null,
      };
      this.state.users.push(user);
    } else {
      user.last_login = now;
    }

    const session = this.createSession(user, true);
    this.logActivity({
      actorId: user.id,
      actorName: user.display_name,
      actorRole: user.role,
      action: 'OAUTH_LOGIN',
      severity: 'info',
      detail: `Authenticated via verified Google OAuth (${user.role}).`,
      ip: params.ip,
    });
    return {
      user: sanitizeUser(user),
      session,
      redirectTo: getRoleRedirectPath(user.role),
    };
  }

  private createSession(user: RbacUserRecord, rememberMe: boolean): SessionRecord {
    const now = Date.now();
    const ttlMs =
      user.role === 'customer'
        ? (rememberMe ? this.state.securitySettings.customerSessionDays : 1) * 24 * 60 * 60 * 1000
        : this.state.securitySettings.adminSessionHours * 60 * 60 * 1000;

    const session: SessionRecord = {
      token: crypto.randomBytes(32).toString('hex'),
      userId: user.id,
      role: user.role,
      csrfToken: crypto.randomBytes(24).toString('hex'),
      rememberMe,
      createdAt: now,
      expiresAt: now + ttlMs,
    };

    // Prune expired sessions before appending
    this.state.sessions = this.state.sessions.filter((s) => s.expiresAt > now);
    this.state.sessions.push(session);
    this.saveState();
    return session;
  }

  public getSession(token: string | undefined): { user: SafeUserView; session: SessionRecord } | null {
    if (!token) return null;
    const now = Date.now();
    const session = this.state.sessions.find((s) => s.token === token);
    if (!session || session.expiresAt <= now) {
      if (session) {
        this.state.sessions = this.state.sessions.filter((s) => s.token !== token);
        this.saveState();
      }
      return null;
    }
    const user = this.state.users.find((u) => u.id === session.userId);
    if (!user || user.account_status !== 'active') {
      return null;
    }
    return { user: sanitizeUser(user), session };
  }

  public invalidateSession(token: string | undefined, ip?: string): void {
    if (!token) return;
    const session = this.state.sessions.find((s) => s.token === token);
    if (session) {
      const user = this.state.users.find((u) => u.id === session.userId);
      this.state.sessions = this.state.sessions.filter((s) => s.token !== token);
      this.logActivity({
        actorId: session.userId,
        actorName: user?.display_name || session.userId,
        actorRole: session.role,
        action: 'LOGOUT',
        severity: 'info',
        detail: 'Session invalidated on logout.',
        ip,
      });
    }
  }

  public listUsersForRole(actorRole: UserRole): SafeUserView[] {
    if (actorRole === 'super_admin') {
      return this.state.users.map(sanitizeUser);
    }
    if (actorRole === 'assistant_admin') {
      // Assistant can only review customer accounts — never super_admin credentials/management
      return this.state.users.filter((u) => u.role === 'customer').map(sanitizeUser);
    }
    return [];
  }

  public updateUserStatus(params: {
    actorId: string;
    actorName: string;
    actorRole: UserRole;
    targetUserId: string;
    status: AccountStatus;
    ip?: string;
  }): { ok: true; user: SafeUserView } | { ok: false; status: number; error: string } {
    const target = this.state.users.find((u) => u.id === params.targetUserId);
    if (!target) {
      return { ok: false, status: 404, error: 'Target user not found.' };
    }
    if (params.actorRole === 'customer') {
      return { ok: false, status: 403, error: 'Forbidden.' };
    }
    if (params.actorRole === 'assistant_admin' && target.role !== 'customer') {
      this.logActivity({
        actorId: params.actorId,
        actorName: params.actorName,
        actorRole: params.actorRole,
        action: 'SECURITY_VIOLATION',
        severity: 'security',
        detail: `Assistant admin attempted to modify privileged user ${target.id} (${target.role}).`,
        ip: params.ip,
      });
      return {
        ok: false,
        status: 403,
        error: 'Assistant administrators cannot modify administrator accounts.',
      };
    }
    if (target.role === 'super_admin' && params.status !== 'active') {
      return { ok: false, status: 400, error: 'Super administrator cannot be suspended.' };
    }

    target.account_status = params.status;
    if (params.status === 'active') {
      target.failed_attempts = 0;
      target.locked_until = null;
    } else {
      // Revoke active sessions for suspended user
      this.state.sessions = this.state.sessions.filter((s) => s.userId !== target.id);
    }
    this.logActivity({
      actorId: params.actorId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: 'USER_STATUS_UPDATED',
      severity: 'info',
      detail: `Updated ${target.display_name} status to ${params.status}.`,
      ip: params.ip,
    });
    return { ok: true, user: sanitizeUser(target) };
  }

  public updateUserRole(params: {
    actorId: string;
    actorName: string;
    actorRole: UserRole;
    targetUserId: string;
    nextRole: UserRole;
    ip?: string;
  }): { ok: true; user: SafeUserView } | { ok: false; status: number; error: string } {
    if (params.actorRole !== 'super_admin') {
      this.logActivity({
        actorId: params.actorId,
        actorName: params.actorName,
        actorRole: params.actorRole,
        action: 'SECURITY_VIOLATION',
        severity: 'security',
        detail: `Unauthorized role change attempt by ${params.actorRole} on ${params.targetUserId}.`,
        ip: params.ip,
      });
      return {
        ok: false,
        status: 403,
        error: 'Only the General Administrator (Super Admin) can modify account roles.',
      };
    }
    if (params.actorId === params.targetUserId) {
      return { ok: false, status: 400, error: 'Administrators cannot change their own role.' };
    }
    const target = this.state.users.find((u) => u.id === params.targetUserId);
    if (!target) {
      return { ok: false, status: 404, error: 'Target user not found.' };
    }
    target.role = params.nextRole;
    this.state.sessions = this.state.sessions.filter((s) => s.userId !== target.id);
    this.logActivity({
      actorId: params.actorId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: 'USER_ROLE_UPDATED',
      severity: 'warning',
      detail: `Changed role for ${target.display_name} to ${params.nextRole}.`,
      ip: params.ip,
    });
    return { ok: true, user: sanitizeUser(target) };
  }

  public createAssistantAdmin(params: {
    actorId: string;
    actorName: string;
    actorRole: UserRole;
    displayName: string;
    username: string;
    email?: string;
    password: string;
    ip?: string;
  }): { ok: true; user: SafeUserView } | { ok: false; status: number; error: string } {
    if (params.actorRole !== 'super_admin') {
      this.logActivity({
        actorId: params.actorId,
        actorName: params.actorName,
        actorRole: params.actorRole,
        action: 'SECURITY_VIOLATION',
        severity: 'security',
        detail: `Non-super-admin attempted to create assistant administrator account.`,
        ip: params.ip,
      });
      return { ok: false, status: 403, error: 'Super Admin authorization required.' };
    }

    const username = params.username.trim().toLowerCase();
    const email = (params.email || '').trim().toLowerCase();
    if (!/^[a-z0-9_\-]{3,40}$/.test(username)) {
      return { ok: false, status: 400, error: 'Username must be 3-40 alphanumeric/underscore characters.' };
    }
    if (params.password.length < 10) {
      return { ok: false, status: 400, error: 'Privileged password must be at least 10 characters.' };
    }
    if (this.state.users.some((u) => u.username.toLowerCase() === username || (email && u.email === email))) {
      return { ok: false, status: 409, error: 'Username or email is already in use.' };
    }

    const now = new Date().toISOString();
    const assistant: RbacUserRecord = {
      id: `asst_${crypto.randomBytes(6).toString('hex')}`,
      display_name: params.displayName.trim() || 'ASSISTANT ADMIN',
      email,
      username,
      phone: '',
      password_hash: bcrypt.hashSync(params.password, 10),
      role: 'assistant_admin',
      account_status: 'active',
      created_at: now,
      last_login: null,
      failed_attempts: 0,
      locked_until: null,
    };
    this.state.users.push(assistant);
    this.logActivity({
      actorId: params.actorId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: 'ASSISTANT_CREATED',
      severity: 'warning',
      detail: `Created assistant administrator account "${username}".`,
      ip: params.ip,
    });
    return { ok: true, user: sanitizeUser(assistant) };
  }

  public getSecuritySettings(): SecuritySettings {
    return { ...this.state.securitySettings };
  }

  public updateSecuritySettings(params: {
    actorId: string;
    actorName: string;
    actorRole: UserRole;
    updates: Partial<SecuritySettings>;
    ip?: string;
  }): { ok: true; settings: SecuritySettings } | { ok: false; status: number; error: string } {
    if (params.actorRole !== 'super_admin') {
      this.logActivity({
        actorId: params.actorId,
        actorName: params.actorName,
        actorRole: params.actorRole,
        action: 'SECURITY_VIOLATION',
        severity: 'security',
        detail: `${params.actorRole} attempted to access restricted security settings.`,
        ip: params.ip,
      });
      return { ok: false, status: 403, error: 'Super Admin authorization required.' };
    }
    this.state.securitySettings = {
      ...this.state.securitySettings,
      ...params.updates,
    };
    this.logActivity({
      actorId: params.actorId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: 'SECURITY_SETTINGS_UPDATED',
      severity: 'warning',
      detail: 'Updated platform security policy settings.',
      ip: params.ip,
    });
    return { ok: true, settings: { ...this.state.securitySettings } };
  }

  public getActivityLogs(actorId: string, actorName: string, actorRole: UserRole, ip?: string) {
    if (actorRole !== 'super_admin') {
      this.logActivity({
        actorId,
        actorName,
        actorRole,
        action: 'SECURITY_VIOLATION',
        severity: 'security',
        detail: `${actorRole} attempted to read restricted activity logs.`,
        ip,
      });
      return { ok: false as const, status: 403, error: 'Super Admin authorization required.' };
    }
    return { ok: true as const, logs: this.state.activityLogs };
  }

  public getAnnouncements(onlyActive: boolean): AnnouncementRecord[] {
    if (onlyActive) return this.state.announcements.filter((a) => a.active);
    return this.state.announcements;
  }

  public saveAnnouncement(params: {
    actorId: string;
    actorName: string;
    actorRole: UserRole;
    titleEn: string;
    titleAr: string;
    bodyEn: string;
    bodyAr: string;
    active: boolean;
  }): AnnouncementRecord {
    const now = new Date().toISOString();
    const record: AnnouncementRecord = {
      id: `ann_${Date.now()}`,
      titleEn: params.titleEn.trim().slice(0, 160),
      titleAr: params.titleAr.trim().slice(0, 160),
      bodyEn: params.bodyEn.trim().slice(0, 1000),
      bodyAr: params.bodyAr.trim().slice(0, 1000),
      active: params.active,
      createdBy: params.actorId,
      createdAt: now,
      updatedAt: now,
    };
    this.state.announcements.unshift(record);
    this.logActivity({
      actorId: params.actorId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: 'ANNOUNCEMENT_CREATED',
      severity: 'info',
      detail: `Published studio announcement "${record.titleEn}".`,
    });
    return record;
  }

  public deleteAnnouncement(params: {
    actorId: string;
    actorName: string;
    actorRole: UserRole;
    id: string;
  }): void {
    this.state.announcements = this.state.announcements.filter((a) => a.id !== params.id);
    this.logActivity({
      actorId: params.actorId,
      actorName: params.actorName,
      actorRole: params.actorRole,
      action: 'ANNOUNCEMENT_DELETED',
      severity: 'info',
      detail: `Deleted announcement ${params.id}.`,
    });
  }

  public requestPasswordReset(identifier: string, ip?: string): void {
    this.logActivity({
      actorId: 'reset_request',
      actorName: identifier.trim().slice(0, 120) || 'unknown',
      actorRole: 'anonymous',
      action: 'PASSWORD_RESET_REQUESTED',
      severity: 'info',
      detail: `Password reset initiated for identifier "${identifier.trim().slice(0, 120)}".`,
      ip,
    });
  }
}
