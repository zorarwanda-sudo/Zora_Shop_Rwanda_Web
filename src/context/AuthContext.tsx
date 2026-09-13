'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '@/types';

interface AuthContextType {
  user: User | null;
  role: UserRole | null;
  loading: boolean;
  login: (email: string, passwordOrRole?: string | UserRole, forcedRole?: UserRole) => User;
  loginWithServer: (email: string, password: string) => Promise<{ success: boolean; error?: string; user?: User }>;
  logout: () => void;
  isAdmin: boolean;
  isStoreManager: boolean;
  isRider: boolean;
  isAuthenticated: boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    try {
      const saved = localStorage.getItem('zora_auth');
      if (saved) {
        setUser(JSON.parse(saved));
      }
    } catch {
      // ignore
    } finally {
      setLoading(false);
    }
  }, []);

  const loginWithServer = async (email: string, password: string): Promise<{ success: boolean; error?: string; user?: User }> => {
    try {
      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (data.status === 'success' && data.user) {
        const u = data.user as User;
        setUser(u);
        localStorage.setItem('zora_auth', JSON.stringify(u));
        return { success: true, user: u };
      }
      return { success: false, error: data.message || 'Invalid email or password.' };
    } catch (err: any) {
      return { success: false, error: err.message || 'Authentication error.' };
    }
  };

  const login = (email: string, passwordOrRole?: string | UserRole, forcedRole?: UserRole): User => {
    let role: UserRole =
      forcedRole ||
      (['user', 'admin', 'store_manager', 'rider'].includes(passwordOrRole as string)
        ? (passwordOrRole as UserRole)
        : 'user');
    let firstName = 'Customer';
    let lastName = 'User';

    if (email.includes('admin')) {
      role = 'admin';
      firstName = 'Admin';
      lastName = 'User';
    } else if (email.includes('manager')) {
      role = 'store_manager';
      firstName = 'Store';
      lastName = 'Manager';
    } else if (email.includes('rider')) {
      role = 'rider';
      firstName = 'Eric';
      lastName = 'Rider';
    }

    const newUser: User = {
      id: role === 'admin' ? 1 : role === 'store_manager' ? 2 : role === 'rider' ? 3 : 4,
      first_name: firstName,
      last_name: lastName,
      email,
      phone: '+250788123456',
      role,
      created_at: new Date().toISOString(),
    };

    setUser(newUser);
    localStorage.setItem('zora_auth', JSON.stringify(newUser));
    return newUser;
  };

  const logout = () => {
    setUser(null);
    localStorage.removeItem('zora_auth');
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role || null,
        loading,
        login,
        loginWithServer,
        logout,
        isAdmin: user?.role === 'admin',
        isStoreManager: user?.role === 'store_manager' || user?.role === 'admin',
        isRider: user?.role === 'rider',
        isAuthenticated: !!user,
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
