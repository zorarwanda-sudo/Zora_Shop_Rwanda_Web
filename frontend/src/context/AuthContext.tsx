'use client';

import React, { createContext, useContext, useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import Swal from 'sweetalert2';
import { User, UserRole } from '@/types';

const SESSION_TOKEN_KEY = 'zora_session_token';

const ROLE_LABELS: Record<UserRole, string> = {
  user: 'Customer',
  admin: 'Administrator',
  store_manager: 'Store Manager',
  rider: 'Delivery Rider',
  data_entry: 'Data Entry',
};

function readStoredToken(): string | null {
  try {
    return window.localStorage.getItem(SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
}

function writeStoredToken(token: string | null) {
  try {
    if (token) {
      window.localStorage.setItem(SESSION_TOKEN_KEY, token);
    } else {
      window.localStorage.removeItem(SESSION_TOKEN_KEY);
    }
  } catch {
    // ignore storage errors
  }
}

function isSameOriginApi(input: RequestInfo | URL): boolean {
  const raw =
    typeof input === 'string'
      ? input
      : input instanceof URL
        ? input.href
        : input?.url || '';
  if (!raw) return false;
  if (raw.startsWith('/api/')) return true;
  try {
    const parsed = new URL(raw, window.location.href);
    return parsed.origin === window.location.origin && parsed.pathname.startsWith('/api/');
  } catch {
    return false;
  }
}

function showAuthPopup(options: { icon: 'success' | 'info' | 'warning' | 'error'; title: string; text: string }) {
  void Swal.fire({
    icon: options.icon,
    title: options.title,
    text: options.text,
    timer: 2600,
    timerProgressBar: true,
    showConfirmButton: true,
    confirmButtonColor: '#02387e',
    confirmButtonText: 'OK',
  });
}

interface AuthContextType {
  user: User | null;
  role: UserRole | null;
  loading: boolean;
  loginWithServer: (email: string, password: string) => Promise<{ success: boolean; error?: string; user?: User }>;
  registerWithServer: (firstName: string, lastName: string, email: string, password: string) => Promise<{ success: boolean; error?: string; user?: User }>;
  updateProfile: (firstName: string, lastName: string, phone: string) => Promise<{ success: boolean; error?: string }>;
  uploadProfilePicture: (file: File) => Promise<{ success: boolean; error?: string }>;
  changePassword: (newPassword: string) => Promise<{ success: boolean; error?: string }>;
  deleteAccount: (confirmPassword: string) => Promise<{ success: boolean; error?: string }>;
  logout: () => Promise<void>;
  isAdmin: boolean;
  isStoreManager: boolean;
  isRider: boolean;
  isAuthenticated: boolean;
  isLoggingOut: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isLoggingOut, setIsLoggingOut] = useState(false);
  const loggingOutRef = useRef(false);
  const activeUserRef = useRef<User | null>(null);

  useEffect(() => {
    activeUserRef.current = user;
  }, [user]);

  // Attach stored Bearer session token + credentials on same-origin /api/* requests so
  // sessions persist across storefront/admin navigation, reloads, and tabs even if a
  // browser restricts cross-site cookies.
  useEffect(() => {
    const previousFetch = window.fetch.bind(window);
    const authFetch: typeof fetch = (input, init) => {
      if (isSameOriginApi(input)) {
        const token = readStoredToken();
        const nextInit: RequestInit = {
          credentials: init?.credentials ?? 'include',
          ...init,
        };
        if (token) {
          const headers = new Headers(
            init?.headers || (input instanceof Request ? input.headers : undefined)
          );
          if (!headers.has('Authorization')) {
            headers.set('Authorization', `Bearer ${token}`);
          }
          nextInit.headers = headers;
        }
        return previousFetch(input, nextInit);
      }
      return previousFetch(input, init);
    };
    window.fetch = authFetch;
    return () => {
      if (window.fetch === authFetch) {
        window.fetch = previousFetch;
      }
    };
  }, []);

  const syncSession = useCallback(async (isInitial = false) => {
    if (loggingOutRef.current) return;
    const token = readStoredToken();
    const headers: Record<string, string> = {};
    if (token) headers['Authorization'] = `Bearer ${token}`;

    try {
      const response = await fetch('/api/auth/session', {
        credentials: 'include',
        cache: 'no-store',
        headers,
      });

      if (response.status === 401) {
        writeStoredToken(null);
        setUser(null);
        return;
      }

      const data = await response.json().catch(() => null);
      if (!response.ok || !data || data.status !== 'success') {
        // Keep current logged-in state on transient network/5xx errors; only clear on initial load.
        if (isInitial && !activeUserRef.current) setUser(null);
        return;
      }

      if (data.user) {
        setUser(data.user as User);
      } else {
        // Server explicitly confirmed the session expired or user logged out.
        writeStoredToken(null);
        setUser(null);
      }
    } catch (error) {
      console.error('Unable to verify sign-in session:', error);
      // Do not forcibly log out an active session on a temporary network hiccup.
      if (isInitial && !activeUserRef.current) setUser(null);
    } finally {
      if (isInitial) setLoading(false);
    }
  }, []);

  useEffect(() => {
    void syncSession(true);

    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        void syncSession(false);
      }
    };

    const onStorage = (e: StorageEvent) => {
      if (e.key !== SESSION_TOKEN_KEY) return;
      if (!e.newValue) {
        setUser(null);
      } else {
        void syncSession(false);
      }
    };

    window.addEventListener('focus', onVisibilityOrFocus);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    window.addEventListener('storage', onStorage);
    return () => {
      window.removeEventListener('focus', onVisibilityOrFocus);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      window.removeEventListener('storage', onStorage);
    };
  }, [syncSession]);

  const loginWithServer = async (email: string, password: string): Promise<{ success: boolean; error?: string; user?: User }> => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (data.status === 'success' && data.user) {
        if (typeof data.token === 'string' && data.token) {
          writeStoredToken(data.token);
        }
        const u = data.user as User;
        setUser(u);
        const displayName = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email;
        showAuthPopup({
          icon: 'success',
          title: `Welcome back, ${displayName}!`,
          text: `You are now logged in as ${ROLE_LABELS[u.role] || u.role}.`,
        });
        return { success: true, user: u };
      }
      return { success: false, error: data.message || 'Invalid email or password.' };
    } catch (error) {
      console.error('Sign-in request failed:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Authentication error.' };
    }
  };

  const registerWithServer = async (
    firstName: string,
    lastName: string,
    email: string,
    password: string
  ): Promise<{ success: boolean; error?: string; user?: User }> => {
    try {
      const res = await fetch('/api/auth/register', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ first_name: firstName, last_name: lastName, email, password })
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success' || !data.user) {
        return { success: false, error: data.message || 'Unable to create your account.' };
      }
      if (typeof data.token === 'string' && data.token) {
        writeStoredToken(data.token);
      }
      const u = data.user as User;
      setUser(u);
      const displayName = `${u.first_name || ''} ${u.last_name || ''}`.trim() || u.email;
      showAuthPopup({
        icon: 'success',
        title: `Welcome to Zora Shop, ${displayName}!`,
        text: 'Your account has been created and you are now logged in.',
      });
      return { success: true, user: u };
    } catch (error) {
      console.error('Registration request failed:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Registration error.' };
    }
  };

  const updateProfile = async (firstName: string, lastName: string, phone: string) => {
    try {
      const response = await fetch('/api/auth/profile', {
        method: 'PATCH',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ first_name: firstName, last_name: lastName, phone })
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success' || !data.user) {
        return { success: false, error: data.message || 'Unable to update your profile.' };
      }
      setUser(data.user as User);
      return { success: true };
    } catch (error) {
      console.error('Profile update failed:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unable to update your profile.' };
    }
  };

  const uploadProfilePicture = async (file: File) => {
    try {
      const body = new FormData();
      body.append('profile_picture', file);
      const response = await fetch('/api/upload/profile-picture', {
        method: 'POST',
        credentials: 'include',
        body,
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success' || !data.user) {
        return { success: false, error: data.message || 'Unable to update your profile picture.' };
      }
      setUser(data.user as User);
      return { success: true };
    } catch (error) {
      console.error('Profile picture update failed:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unable to update your profile picture.' };
    }
  };

  const changePassword = async (newPassword: string) => {
    try {
      const response = await fetch('/api/auth/change-password', {
        method: 'POST',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ new_password: newPassword }),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') {
        return { success: false, error: data.message || 'Unable to update your password.' };
      }
      return { success: true };
    } catch (error) {
      console.error('Password update failed:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unable to update your password.' };
    }
  };

  const deleteAccount = async (confirmPassword: string) => {
    try {
      const response = await fetch('/api/auth/account', {
        method: 'DELETE',
        credentials: 'include',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm_password: confirmPassword }),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') {
        return { success: false, error: data.message || 'Unable to delete your account.' };
      }
      writeStoredToken(null);
      setUser(null);
      return { success: true };
    } catch (error) {
      console.error('Account deletion failed:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unable to delete your account.' };
    }
  };

  const logout = async () => {
    const previousName = user ? (`${user.first_name || ''} ${user.last_name || ''}`.trim() || user.email) : '';
    loggingOutRef.current = true;
    setIsLoggingOut(true);
    try {
      const token = readStoredToken();
      const response = await fetch('/api/auth/session', {
        method: 'DELETE',
        credentials: 'include',
        headers: token ? { Authorization: `Bearer ${token}` } : undefined,
      });
      if (!response.ok) throw new Error('The server could not end your session.');
      writeStoredToken(null);
      setUser(null);
      router.replace('/');
      showAuthPopup({
        icon: 'success',
        title: 'Logged Out',
        text: previousName
          ? `Goodbye, ${previousName}! You have been signed out successfully.`
          : 'You have been signed out successfully.',
      });
      window.setTimeout(() => {
        loggingOutRef.current = false;
        setIsLoggingOut(false);
      }, 1200);
    } catch (error) {
      loggingOutRef.current = false;
      setIsLoggingOut(false);
      console.error('Sign-out request failed:', error);
      showAuthPopup({
        icon: 'error',
        title: 'Logout Failed',
        text: error instanceof Error ? error.message : 'Unable to sign you out right now.',
      });
    }
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || null,
        loading,
        loginWithServer,
        registerWithServer,
        updateProfile,
        uploadProfilePicture,
        changePassword,
        deleteAccount,
        logout,
        isAdmin: user?.role === 'admin',
        isStoreManager: user?.role === 'store_manager' || user?.role === 'admin',
        isRider: user?.role === 'rider',
        isAuthenticated: !!user,
        isLoggingOut,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
