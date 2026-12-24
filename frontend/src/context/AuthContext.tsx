'use client';

import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '@/types';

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
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    fetch('/api/auth/session')
      .then(async response => {
        const data = await response.json();
        if (!response.ok || data.status !== 'success') {
          throw new Error(data.message || 'Unable to restore your sign-in session.');
        }
        if (active) setUser(data.user ?? null);
      })
      .catch(error => {
        console.error('Unable to restore sign-in session:', error);
        if (active) setUser(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ first_name: firstName, last_name: lastName, email, password })
      });
      const data = await res.json();
      if (!res.ok || data.status !== 'success' || !data.user) {
        return { success: false, error: data.message || 'Unable to create your account.' };
      }
      const u = data.user as User;
      setUser(u);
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
      const response = await fetch('/api/upload/profile-picture', { method: 'POST', body });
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
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ confirm_password: confirmPassword }),
      });
      const data = await response.json();
      if (!response.ok || data.status !== 'success') {
        return { success: false, error: data.message || 'Unable to delete your account.' };
      }
      setUser(null);
      return { success: true };
    } catch (error) {
      console.error('Account deletion failed:', error);
      return { success: false, error: error instanceof Error ? error.message : 'Unable to delete your account.' };
    }
  };

  const logout = async () => {
    try {
      const response = await fetch('/api/auth/session', { method: 'DELETE' });
      if (!response.ok) throw new Error('The server could not end your session.');
      setUser(null);
    } catch (error) {
      console.error('Sign-out request failed:', error);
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
