import React, { createContext, useContext, useState, useEffect } from 'react';
import { User, UserRole } from '../types';
import { api, setAuthToken, clearAuthToken, getAuthToken } from '../services/api';

interface AuthContextType {
  user: User | null;
  role: UserRole;
  isAuthenticated: boolean;
  isLoading: boolean;
  login: (username: string, password: string) => Promise<void>;
  logout: () => void;
  switchRole: (role: UserRole) => Promise<void>;
  hasRole: (allowedRoles: UserRole[]) => boolean;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);

  const fetchUser = async () => {
    try {
      const data = await api.getMe();
      setUser(data);
    } catch {
      // If no valid session, default to admin for smooth demo experience
      try {
        const switchRes = await api.switchDemoRole('Administrator');
        setAuthToken(switchRes.access_token);
        const me = await api.getMe();
        setUser(me);
      } catch {
        setUser(null);
      }
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchUser();
  }, []);

  const login = async (username: string, password: string) => {
    const res = await api.login(username, password);
    setAuthToken(res.access_token);
    const me = await api.getMe();
    setUser(me);
  };

  const logout = () => {
    clearAuthToken();
    setUser(null);
  };

  const switchRole = async (newRole: UserRole) => {
    try {
      const res = await api.switchDemoRole(newRole);
      setAuthToken(res.access_token);
      const me = await api.getMe();
      setUser(me);
    } catch (err) {
      console.error('Failed to switch demo role:', err);
    }
  };

  const hasRole = (allowedRoles: UserRole[]): boolean => {
    if (!user) return false;
    if (user.role === 'Administrator') return true; // Superuser
    return allowedRoles.includes(user.role);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: (user?.role as UserRole) || 'Operator',
        isAuthenticated: !!user,
        isLoading,
        login,
        logout,
        switchRole,
        hasRole
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

