import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  sendEmailVerification,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import { doc, getDoc, serverTimestamp, setDoc } from 'firebase/firestore';
import {
  auth,
  db,
  googleProvider,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from '../lib/firebase';
import type {
  CustomerPrivate,
  CustomerPublic,
  Language,
  RbacUser,
  UserRole,
} from '../types/marketplace';

export class PinRequiredError extends Error {
  public requiresAdminPin = true;
  constructor(message: string) {
    super(message);
    this.name = 'PinRequiredError';
  }
}

interface AuthContextValue {
  user: User | null;
  rbacUser: RbacUser | null;
  csrfToken: string;
  authReady: boolean;
  role: UserRole | null;
  isAuthenticated: boolean;
  isVerifiedAccount: boolean;
  isSuperAdmin: boolean;
  isAssistantAdmin: boolean;
  isStaff: boolean;
  isAdmin: boolean;
  activeUserId: string | null;
  activeDisplayName: string;
  activeIdentifier: string;
  customerPublic: CustomerPublic | null;
  customerPrivate: CustomerPrivate | null;
  connectionOk: boolean;
  loginWithCredentials: (params: {
    identifier: string;
    password: string;
    rememberMe?: boolean;
    adminPin?: string;
  }) => Promise<{ user: RbacUser; redirectTo: string }>;
  registerWithCredentials: (params: {
    displayName: string;
    email?: string;
    phone?: string;
    password: string;
    company?: string;
  }) => Promise<{ user: RbacUser; redirectTo: string }>;
  requestPasswordReset: (identifier: string) => Promise<string>;
  signInWithGoogle: () => Promise<{ redirectTo: string }>;
  resendVerification: () => Promise<void>;
  logout: () => Promise<void>;
  refreshProfile: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

const BOOTSTRAPPED_ADMIN_EMAIL = 'mhmdahmdnsrabrahym2@gmail.com';

// Module-level CSRF cache so service helpers can attach header on mutating API calls
let currentCsrfToken = '';
export function getSessionCsrfToken(): string {
  return currentCsrfToken;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [rbacUser, setRbacUser] = useState<RbacUser | null>(null);
  const [csrfToken, setCsrfToken] = useState('');
  const [firebaseAdmin, setFirebaseAdmin] = useState(false);
  const [serverReady, setServerReady] = useState(false);
  const [firebaseReady, setFirebaseReady] = useState(false);
  const [customerPublic, setCustomerPublic] = useState<CustomerPublic | null>(null);
  const [customerPrivate, setCustomerPrivate] = useState<CustomerPrivate | null>(null);
  const [connectionOk, setConnectionOk] = useState(true);

  const updateCsrf = useCallback((token: string) => {
    currentCsrfToken = token;
    setCsrfToken(token);
  }, []);

  const fetchServerSession = useCallback(async () => {
    try {
      const res = await fetch('/api/auth/me', { credentials: 'include' });
      if (res.ok) {
        const data = (await res.json()) as {
          authenticated?: boolean;
          user?: RbacUser | null;
          csrfToken?: string;
        };
        if (data.authenticated && data.user) {
          setRbacUser(data.user);
          updateCsrf(data.csrfToken || '');
          // Sync customer profile fields for dashboard if customer
          const profRes = await fetch('/api/account/profile', { credentials: 'include' });
          if (profRes.ok) {
            const profData = (await profRes.json()) as {
              extra?: {
                company?: string;
                phone?: string;
                city?: string;
                country?: string;
                preferredLanguage?: Language;
              };
            };
            setCustomerPublic({
              uid: data.user.id,
              displayName: data.user.display_name,
              company: profData.extra?.company || data.user.company || '',
              preferredLanguage: profData.extra?.preferredLanguage || 'ar',
              status: data.user.account_status === 'suspended' ? 'suspended' : 'active',
            });
            setCustomerPrivate({
              uid: data.user.id,
              email: data.user.email || '',
              phone: profData.extra?.phone || data.user.phone || '',
              city: profData.extra?.city || '',
              country: profData.extra?.country || '',
            });
          }
          return data.user;
        }
      }
    } catch {
      // Server session lookup failed silently
    }
    setRbacUser(null);
    updateCsrf('');
    return null;
  }, [updateCsrf]);

  const syncUserDocuments = useCallback(async (firebaseUser: User) => {
    let adminFlag =
      firebaseUser.emailVerified && firebaseUser.email === BOOTSTRAPPED_ADMIN_EMAIL;

    if (!adminFlag && firebaseUser.emailVerified) {
      try {
        const adminSnap = await getDoc(doc(db, 'admins', firebaseUser.uid));
        if (adminSnap.exists()) {
          adminFlag = true;
        }
      } catch {
        adminFlag = false;
      }
    }
    setFirebaseAdmin(adminFlag);

    if (!firebaseUser.emailVerified) {
      setCustomerPublic(null);
      setCustomerPrivate(null);
      return;
    }

    const publicPath = `users/${firebaseUser.uid}`;
    const privatePath = `users/${firebaseUser.uid}/private/profile`;

    try {
      const publicRef = doc(db, 'users', firebaseUser.uid);
      const publicSnap = await getDoc(publicRef);

      if (!publicSnap.exists()) {
        const displayName = (
          firebaseUser.displayName ||
          firebaseUser.email?.split('@')[0] ||
          'Customer'
        ).slice(0, 120);
        const newPublic: Record<string, unknown> = {
          uid: firebaseUser.uid,
          displayName,
          preferredLanguage: document.documentElement.lang === 'en' ? 'en' : 'ar',
          status: 'active',
          createdAt: serverTimestamp(),
          updatedAt: serverTimestamp(),
        };
        await setDoc(publicRef, newPublic);
        setCustomerPublic({
          uid: firebaseUser.uid,
          displayName,
          preferredLanguage: newPublic.preferredLanguage as Language,
          status: 'active',
        });
      } else {
        setCustomerPublic(publicSnap.data() as CustomerPublic);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, publicPath);
    }

    try {
      const privateRef = doc(db, 'users', firebaseUser.uid, 'private', 'profile');
      const privateSnap = await getDoc(privateRef);
      if (!privateSnap.exists()) {
        const email = firebaseUser.email || 'user@example.com';
        await setDoc(privateRef, {
          uid: firebaseUser.uid,
          email,
          updatedAt: serverTimestamp(),
        });
        setCustomerPrivate({
          uid: firebaseUser.uid,
          email,
        });
      } else {
        setCustomerPrivate(privateSnap.data() as CustomerPrivate);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, privatePath);
    }
  }, []);

  useEffect(() => {
    testFirestoreConnection().then(setConnectionOk);

    fetchServerSession().finally(() => {
      setServerReady(true);
    });

    const unsubscribe = onAuthStateChanged(auth, async (nextUser) => {
      setUser(nextUser);
      if (nextUser) {
        try {
          await syncUserDocuments(nextUser);
          if (nextUser.emailVerified) {
            const idToken = await nextUser.getIdToken();
            const exchRes = await fetch('/api/auth/google-exchange', {
              method: 'POST',
              credentials: 'include',
              headers: {
                Authorization: `Bearer ${idToken}`,
                'Content-Type': 'application/json',
              },
            });
            if (exchRes.ok) {
              const exchData = (await exchRes.json()) as {
                user?: RbacUser;
                csrfToken?: string;
              };
              if (exchData.user) {
                setRbacUser(exchData.user);
                updateCsrf(exchData.csrfToken || '');
              }
            }
          }
        } catch (err) {
          console.error('Auth profile sync error:', err);
        }
      } else {
        setFirebaseAdmin(false);
      }
      setFirebaseReady(true);
    });

    return () => unsubscribe();
  }, [fetchServerSession, syncUserDocuments, updateCsrf]);

  const loginWithCredentials = async (params: {
    identifier: string;
    password: string;
    rememberMe?: boolean;
    adminPin?: string;
  }) => {
    const res = await fetch('/api/auth/login', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      user?: RbacUser;
      csrfToken?: string;
      redirectTo?: string;
      error?: string;
      requiresAdminPin?: boolean;
    };
    if (!res.ok || !data.ok || !data.user) {
      if (data.requiresAdminPin) {
        throw new PinRequiredError(data.error || 'Administrator security PIN is required.');
      }
      throw new Error(data.error || 'Authentication failed.');
    }
    setRbacUser(data.user);
    updateCsrf(data.csrfToken || '');
    await fetchServerSession();
    return {
      user: data.user,
      redirectTo: data.redirectTo || '/account',
    };
  };

  const registerWithCredentials = async (params: {
    displayName: string;
    email?: string;
    phone?: string;
    password: string;
    company?: string;
  }) => {
    const res = await fetch('/api/auth/register', {
      method: 'POST',
      credentials: 'include',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(params),
    });
    const data = (await res.json().catch(() => ({}))) as {
      ok?: boolean;
      user?: RbacUser;
      csrfToken?: string;
      redirectTo?: string;
      error?: string;
    };
    if (!res.ok || !data.ok || !data.user) {
      throw new Error(data.error || 'Registration failed.');
    }
    setRbacUser(data.user);
    updateCsrf(data.csrfToken || '');
    await fetchServerSession();
    return {
      user: data.user,
      redirectTo: data.redirectTo || '/account',
    };
  };

  const requestPasswordReset = async (identifier: string) => {
    const res = await fetch('/api/auth/forgot-password', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ identifier }),
    });
    const data = (await res.json().catch(() => ({}))) as { message?: string; error?: string };
    if (!res.ok) {
      throw new Error(data.error || 'Password recovery request failed.');
    }
    return data.message || 'Password recovery request logged.';
  };

  const signInWithGoogle = async () => {
    const cred = await signInWithPopup(auth, googleProvider);
    const idToken = await cred.user.getIdToken();
    const res = await fetch('/api/auth/google-exchange', {
      method: 'POST',
      credentials: 'include',
      headers: {
        Authorization: `Bearer ${idToken}`,
        'Content-Type': 'application/json',
      },
    });
    if (res.ok) {
      const data = (await res.json()) as {
        user?: RbacUser;
        csrfToken?: string;
        redirectTo?: string;
      };
      if (data.user) {
        setRbacUser(data.user);
        updateCsrf(data.csrfToken || '');
        return { redirectTo: data.redirectTo || '/account' };
      }
    }
    return { redirectTo: '/account' };
  };

  const resendVerification = async () => {
    if (auth.currentUser && !auth.currentUser.emailVerified) {
      await sendEmailVerification(auth.currentUser);
    }
  };

  const logout = async () => {
    try {
      await fetch('/api/auth/logout', {
        method: 'POST',
        credentials: 'include',
      });
    } catch {
      // ignore network error on logout cleanup
    }
    setRbacUser(null);
    updateCsrf('');
    setCustomerPublic(null);
    setCustomerPrivate(null);
    if (auth.currentUser) {
      await signOut(auth);
    }
  };

  const refreshProfile = async () => {
    await fetchServerSession();
    if (auth.currentUser) {
      await auth.currentUser.reload();
      setUser({ ...auth.currentUser } as User);
      await syncUserDocuments(auth.currentUser);
    }
  };

  const role: UserRole | null =
    rbacUser?.role || (firebaseAdmin ? 'super_admin' : user ? 'customer' : null);
  const isAuthenticated = Boolean(rbacUser || user);
  const isVerifiedAccount = Boolean(rbacUser || user?.emailVerified);
  const isSuperAdmin = role === 'super_admin';
  const isAssistantAdmin = role === 'assistant_admin';
  const isStaff = isSuperAdmin || isAssistantAdmin;
  const activeUserId = rbacUser?.id || user?.uid || null;
  const activeDisplayName =
    rbacUser?.display_name || customerPublic?.displayName || user?.displayName || '';
  const activeIdentifier =
    rbacUser?.email || rbacUser?.phone || rbacUser?.username || user?.email || '';

  return (
    <AuthContext.Provider
      value={{
        user,
        rbacUser,
        csrfToken,
        authReady: serverReady && firebaseReady,
        role,
        isAuthenticated,
        isVerifiedAccount,
        isSuperAdmin,
        isAssistantAdmin,
        isStaff,
        isAdmin: isSuperAdmin,
        activeUserId,
        activeDisplayName,
        activeIdentifier,
        customerPublic,
        customerPrivate,
        connectionOk,
        loginWithCredentials,
        registerWithCredentials,
        requestPasswordReset,
        signInWithGoogle,
        resendVerification,
        logout,
        refreshProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return ctx;
}
