import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import { getSecureItem, setSecureItem, deleteSecureItem } from "@/lib/secure-storage";
import { apiFetch } from "@/lib/api";

const AUTH_TOKEN_KEY = "customer_auth_token";
const AUTH_USER_KEY = "customer_auth_data";

export interface UserData {
  id: number;
  name: string;
  email: string;
  profileImageUrl?: string | null;
}

interface AuthContextType {
  token: string | null;
  user: UserData | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (user: UserData) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [savedToken, savedUser] = await Promise.all([
          getSecureItem(AUTH_TOKEN_KEY),
          getSecureItem(AUTH_USER_KEY),
        ]);
        if (savedToken) {
          setToken(savedToken);
          if (savedUser) setUser(JSON.parse(savedUser));
        }
      } catch (e) {
        console.error("Failed to load auth state", e);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const login = useCallback(async (email: string, password: string) => {
    const data = await apiFetch<{ token: string; user: UserData }>("/auth/login", {
      method: "POST",
      body: JSON.stringify({ email, password }),
    });
    setToken(data.token);
    setUser(data.user);
    await Promise.all([
      setSecureItem(AUTH_TOKEN_KEY, data.token),
      setSecureItem(AUTH_USER_KEY, JSON.stringify(data.user)),
    ]);
  }, []);

  const register = useCallback(async (name: string, email: string, password: string) => {
    const data = await apiFetch<{ token: string; user: UserData }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({ name, email, password }),
    });
    setToken(data.token);
    setUser(data.user);
    await Promise.all([
      setSecureItem(AUTH_TOKEN_KEY, data.token),
      setSecureItem(AUTH_USER_KEY, JSON.stringify(data.user)),
    ]);
  }, []);

  const logout = useCallback(async () => {
    setToken(null);
    setUser(null);
    await Promise.all([
      deleteSecureItem(AUTH_TOKEN_KEY),
      deleteSecureItem(AUTH_USER_KEY),
    ]);
  }, []);

  const updateUser = useCallback(async (userData: UserData) => {
    setUser(userData);
    await setSecureItem(AUTH_USER_KEY, JSON.stringify(userData));
  }, []);

  return (
    <AuthContext.Provider value={{ token, user, isLoading, login, register, logout, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
