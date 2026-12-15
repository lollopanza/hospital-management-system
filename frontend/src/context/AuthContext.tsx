import React, { createContext, useState, useCallback, useEffect } from 'react';
import apiClient from '../services/api.service';
import { UserRole } from '../config/roleAccess';

export interface User {
  id: number;
  email: string;
  name: string;
  role: UserRole | string;
  specialization?: string;
  status?: 'active' | 'inactive' | 'suspended';
  isInactiveDoctor?: boolean;
  doctorId?: number;
}

export interface AuthContextType {
  user: User | null;
  token: string | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  setUser: (user: User | null) => void;
  setToken: (token: string | null) => void;
}

const defaultAuthContext: AuthContextType = {
  user: null,
  token: null,
  isLoading: true,
  isAuthenticated: false,
  login: async () => {},
  logout: () => {},
  setUser: () => {},
  setToken: () => {}
};

export const AuthContext = createContext<AuthContextType>(defaultAuthContext);

interface AuthProviderProps {
  children: React.ReactNode;
}

export const AuthProvider: React.FC<AuthProviderProps> = ({ children }) => {
  const [user, setUser] = useState<User | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  // Initialize auth state and refresh restrictions from the server so that a
  // doctor deactivated during an existing session is restricted immediately.
  useEffect(() => {
    const storedToken = localStorage.getItem('accessToken');
    const storedUser = localStorage.getItem('user');

    if (storedToken && storedUser) {
      try {
        const parsedUser = JSON.parse(storedUser);
        setToken(storedToken);
        setUser(parsedUser);
        apiClient.get('/api/auth/me').then((response) => {
          const current = response.data?.data;
          if (!current) return;
          const refreshedUser = {
            ...parsedUser,
            id: current.userId ?? parsedUser.id,
            email: current.email ?? parsedUser.email,
            role: current.role ?? parsedUser.role,
            status: current.status,
            isInactiveDoctor: Boolean(current.isInactiveDoctor),
            doctorId: current.doctorId ?? parsedUser.doctorId
          };
          localStorage.setItem('user', JSON.stringify(refreshedUser));
          setUser(refreshedUser);
        }).catch(() => {
          // The response interceptor clears invalid sessions.
        });
      } catch (error) {
        console.error('Failed to parse stored user:', error);
        localStorage.removeItem('accessToken');
        localStorage.removeItem('user');
      }
    }

    setIsLoading(false);
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    try {
      const response = await apiClient.post('/api/auth/login', { email, password });

      // Store token and user in localStorage
      localStorage.setItem('accessToken', response.data.data.accessToken);
      localStorage.setItem('user', JSON.stringify(response.data.data.user));

      // Update state
      setToken(response.data.data.accessToken);
      setUser(response.data.data.user);
    } catch (error) {
      console.error('Login error:', error);
      throw error;
    }
  }, []);

  const logout = useCallback(() => {
    // Clear localStorage
    localStorage.removeItem('accessToken');
    localStorage.removeItem('user');

    // Clear state
    setToken(null);
    setUser(null);
  }, []);

  const value: AuthContextType = {
    user,
    token,
    isLoading,
    isAuthenticated: !!token && !!user,
    login,
    logout,
    setUser,
    setToken
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
