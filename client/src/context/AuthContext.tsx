import React, { createContext, useContext, useState, useEffect, useCallback } from 'react';
import { io, Socket } from 'socket.io-client';
import { api } from '@/api/client';
import { toast } from 'sonner';

export interface RolePermission {
  module: string;
  actions: string[];
}

export interface UserRole {
  _id: string;
  name: string;
  slug: string;
  permissions: RolePermission[];
}

export interface AuthUser {
  _id: string;
  name: string;
  email: string;
  avatar?: string;
  phone?: string;
  employee?: string;
  role: UserRole;
}

interface AuthContextValue {
  user: AuthUser | null;
  loading: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  hasPermission: (module: string, action?: string) => boolean;
  refreshUser: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [loading, setLoading] = useState(true);
  const [, setSocket] = useState<Socket | null>(null);

  const fetchMe = useCallback(async () => {
    const token = localStorage.getItem('hb_access_token');
    if (!token) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await api.get('/auth/me');
      setUser(res.data.data);
    } catch {
      localStorage.removeItem('hb_access_token');
      localStorage.removeItem('hb_refresh_token');
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchMe();
  }, [fetchMe]);

  useEffect(() => {
    if (!user) return;
    const token = localStorage.getItem('hb_access_token');
    const socketUrl = import.meta.env.VITE_SOCKET_URL || 'http://localhost:5000';
    const s = io(socketUrl, { auth: { token } });

    s.on('notification:new', (notif: { title: string; message: string }) => {
      toast.info(notif.title, { description: notif.message });
    });

    setSocket(s);
    return () => {
      s.disconnect();
    };
  }, [user?._id]);

  const login = async (email: string, password: string) => {
    const res = await api.post('/auth/login', { email, password });
    const { accessToken, refreshToken, user: userData } = res.data.data;
    localStorage.setItem('hb_access_token', accessToken);
    if (refreshToken) localStorage.setItem('hb_refresh_token', refreshToken);
    setUser(userData);
  };

  const logout = async () => {
    try {
      const refreshToken = localStorage.getItem('hb_refresh_token');
      await api.post('/auth/logout', { refreshToken });
    } catch {
      // ignore
    } finally {
      localStorage.removeItem('hb_access_token');
      localStorage.removeItem('hb_refresh_token');
      setUser(null);
    }
  };

  const hasPermission = useCallback(
    (module: string, action = 'view') => {
      if (!user || !user.role) return false;
      if (user.role.slug === 'super_admin') return true;
      const mod = user.role.permissions?.find((p) => p.module === module);
      if (!mod) return false;
      return mod.actions.includes(action);
    },
    [user]
  );

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, hasPermission, refreshUser: fetchMe }}>
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider');
  return ctx;
};
