import React, { createContext, useContext, useState, useEffect, useCallback, ReactNode } from 'react';
import { User } from '../types/auth';
import { api, tokenStorage, setUnauthorizedHandler } from '../services/api';

interface AuthContextType {
  user: User | null;
  isAuthenticated: boolean;
  isLoading: boolean;
  isSessionExpired: boolean;
  login: (email: string, password: string) => Promise<User>;
  register: (name: string, email: string, password: string) => Promise<User>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  dismissSessionExpired: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export const AuthProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [isSessionExpired, setIsSessionExpired] = useState<boolean>(false);

  const handleUnauthorized = useCallback(() => {
    if (user) {
      setUser(null);
      tokenStorage.clear();
      setIsSessionExpired(true);
    }
  }, [user]);

  useEffect(() => {
    setUnauthorizedHandler(handleUnauthorized);
    return () => {
      setUnauthorizedHandler(null);
    };
  }, [handleUnauthorized]);

  const refreshUser = useCallback(async () => {
    try {
      const data = await api.auth.me();
      if (data && data.user) {
        setUser(data.user);
      } else {
        setUser(null);
        tokenStorage.clear();
      }
    } catch {
      setUser(null);
      tokenStorage.clear();
    }
  }, []);

  // Restore session on initial application load
  useEffect(() => {
    const initializeAuth = async () => {
      setIsLoading(true);
      try {
        // Both token in localStorage and/or HttpOnly cookie are verified by /api/v1/auth/me
        const data = await api.auth.me();
        if (data?.user) {
          setUser(data.user);
        } else {
          setUser(null);
        }
      } catch {
        setUser(null);
      } finally {
        setIsLoading(false);
      }
    };

    initializeAuth();
  }, []);

  const login = async (email: string, password: string): Promise<User> => {
    setIsLoading(true);
    try {
      const data = await api.auth.login({ email, password });
      setUser(data.user);
      setIsSessionExpired(false);
      return data.user;
    } finally {
      setIsLoading(false);
    }
  };

  const register = async (name: string, email: string, password: string): Promise<User> => {
    setIsLoading(true);
    try {
      const data = await api.auth.register({ name, email, password });
      setUser(data.user);
      setIsSessionExpired(false);
      return data.user;
    } finally {
      setIsLoading(false);
    }
  };

  const logout = async (): Promise<void> => {
    setIsLoading(true);
    try {
      await api.auth.logout();
    } catch {
      // Ignore network errors on logout to guarantee local sign-out
    } finally {
      setUser(null);
      tokenStorage.clear();
      setIsLoading(false);
    }
  };

  const dismissSessionExpired = () => {
    setIsSessionExpired(false);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: Boolean(user),
        isLoading,
        isSessionExpired,
        login,
        register,
        logout,
        refreshUser,
        dismissSessionExpired,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

export const useAuth = (): AuthContextType => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
