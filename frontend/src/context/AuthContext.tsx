import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../services/api';

interface AuthContextType {
  token: string | null;
  login: (password: string) => Promise<void>;
  logout: () => void;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(
    localStorage.getItem('shiezen_token')
  );

  useEffect(() => {
    if (token) {
      api.setAuthToken(token);
    }
  }, [token]);

  const login = async (password: string) => {
    const response = await api.login(password);
    const newToken = response.token;
    localStorage.setItem('shiezen_token', newToken);
    setToken(newToken);
    api.setAuthToken(newToken);
  };

  const logout = () => {
    localStorage.removeItem('shiezen_token');
    setToken(null);
    api.setAuthToken(null);
  };

  return (
    <AuthContext.Provider value={{ token, login, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider');
  }
  return context;
}
