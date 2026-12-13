import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import {
  apiRequest,
  clearStoredAuth,
  loadStoredAuth,
  saveStoredAuth,
  setUnauthorizedHandler,
} from '../api/client.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [auth, setAuth] = useState(() => loadStoredAuth());

  const logout = useCallback(() => {
    clearStoredAuth();
    setAuth(null);
  }, []);

  useEffect(() => {
    setUnauthorizedHandler(logout);
    return () => setUnauthorizedHandler(null);
  }, [logout]);

  const login = useCallback(async (credentials) => {
    const data = await apiRequest('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify(credentials),
    });
    if (credentials.accountType && data?.user?.role && data.user.role !== credentials.accountType) {
      const expectedTab = data.user.role === 'ADMIN' ? 'Admin' : 'User';
      throw new Error(
        `This account is registered as ${data.user.role}. Please sign in on the ${expectedTab} tab.`
      );
    }
    saveStoredAuth(data);
    setAuth(data);
    return data;
  }, []);

  const register = useCallback(async (payload) => {
    const data = await apiRequest('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
    saveStoredAuth(data);
    setAuth(data);
    return data;
  }, []);

  const value = useMemo(
    () => ({
      user: auth?.user ?? null,
      token: auth?.token ?? null,
      isAuthenticated: Boolean(auth?.token && auth?.user),
      isAdmin: auth?.user?.role === 'ADMIN',
      login,
      register,
      logout,
    }),
    [auth, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside AuthProvider');
  }
  return ctx;
}
