import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

const AUTH_TOKEN_KEY = "expert_auth_token";
const AUTH_EXPERT_KEY = "expert_auth_data";

export interface ExpertData {
  id: number;
  name: string;
  email: string;
  phone: string | null;
  approvalStatus: string;
  profileImageUrl: string | null;
  specialties: string[];
  serviceCategories: string[];
  shopId: number | null;
}

interface AuthContextType {
  token: string | null;
  expert: ExpertData | null;
  isLoading: boolean;
  login: (token: string, expert: ExpertData) => Promise<void>;
  logout: () => Promise<void>;
  updateExpert: (expert: ExpertData) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [expert, setExpert] = useState<ExpertData | null>(null);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    (async () => {
      try {
        const [savedToken, savedExpert] = await Promise.all([
          AsyncStorage.getItem(AUTH_TOKEN_KEY),
          AsyncStorage.getItem(AUTH_EXPERT_KEY),
        ]);
        if (savedToken) {
          setToken(savedToken);
          if (savedExpert) setExpert(JSON.parse(savedExpert));
        }
      } catch (e) {
        console.error("Failed to load auth state", e);
      } finally {
        setIsLoading(false);
      }
    })();
  }, []);

  const login = useCallback(async (newToken: string, expertData: ExpertData) => {
    setToken(newToken);
    setExpert(expertData);
    await Promise.all([
      AsyncStorage.setItem(AUTH_TOKEN_KEY, newToken),
      AsyncStorage.setItem(AUTH_EXPERT_KEY, JSON.stringify(expertData)),
    ]);
  }, []);

  const logout = useCallback(async () => {
    setToken(null);
    setExpert(null);
    await Promise.all([
      AsyncStorage.removeItem(AUTH_TOKEN_KEY),
      AsyncStorage.removeItem(AUTH_EXPERT_KEY),
    ]);
  }, []);

  const updateExpert = useCallback(async (expertData: ExpertData) => {
    setExpert(expertData);
    await AsyncStorage.setItem(AUTH_EXPERT_KEY, JSON.stringify(expertData));
  }, []);

  return (
    <AuthContext.Provider value={{ token, expert, isLoading, login, logout, updateExpert }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
