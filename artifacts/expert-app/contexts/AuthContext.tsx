import React, { createContext, useContext, useEffect, useState } from "react";
import * as SecureStore from "expo-secure-store";
import { Platform } from "react-native";

const TOKEN_KEY = "expert_auth_token";
const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

interface Expert {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  approvalStatus: string;
}

interface AuthContextType {
  token: string | null;
  user: Expert | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, phone: string, password: string, shopId?: number) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

async function getStoredToken(): Promise<string | null> {
  if (Platform.OS === "web") {
    return localStorage.getItem(TOKEN_KEY);
  }
  return SecureStore.getItemAsync(TOKEN_KEY);
}

async function storeToken(token: string): Promise<void> {
  if (Platform.OS === "web") {
    localStorage.setItem(TOKEN_KEY, token);
    return;
  }
  await SecureStore.setItemAsync(TOKEN_KEY, token);
}

async function removeToken(): Promise<void> {
  if (Platform.OS === "web") {
    localStorage.removeItem(TOKEN_KEY);
    return;
  }
  await SecureStore.deleteItemAsync(TOKEN_KEY);
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<Expert | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const t = await getStoredToken();
        if (t) {
          const res = await fetch(`${BASE_URL}/expert/me`, {
            headers: { Authorization: `Bearer ${t}` },
          });
          if (res.ok) {
            const data = await res.json() as Expert;
            setToken(t);
            setUser(data);
          } else {
            await removeToken();
          }
        }
      } catch {
        // ignore
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const login = async (email: string, password: string) => {
    const res = await fetch(`${BASE_URL}/auth/expert/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({})) as { error?: string };
      throw new Error(err.error || "로그인에 실패했습니다.");
    }
    const data = await res.json() as { token: string; expert: Expert };
    await storeToken(data.token);
    setToken(data.token);
    setUser(data.expert);
  };

  const register = async (name: string, email: string, phone: string, password: string, shopId?: number) => {
    const res = await fetch(`${BASE_URL}/auth/expert/register`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ name, email, phone, password, shopId: shopId ?? null }),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({})) as { error?: string };
      throw new Error(err.error || "회원가입에 실패했습니다.");
    }
    const data = await res.json() as { token: string; expert: Expert };
    await storeToken(data.token);
    setToken(data.token);
    setUser(data.expert);
  };

  const logout = async () => {
    await removeToken();
    setToken(null);
    setUser(null);
  };

  return (
    <AuthContext.Provider value={{ token, user, isLoading, login, register, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be inside AuthProvider");
  return ctx;
}
