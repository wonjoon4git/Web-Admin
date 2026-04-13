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
  phone?: string | null;
}

interface MarketingConsent {
  agreedMarketingSms: boolean;
  agreedMarketingEmail: boolean;
}

interface AuthContextType {
  token: string | null;
  user: UserData | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  register: (name: string, email: string, password: string, phone?: string, marketing?: MarketingConsent) => Promise<void>;
  loginWithKakaoCode: (code: string, redirectUri: string) => Promise<{ isNewUser: boolean }>;
  loginWithNaverCode: (code: string, state: string, redirectUri: string) => Promise<{ isNewUser: boolean }>;
  confirmSocialConsent: (phone: string, source: "kakao" | "naver", marketing?: MarketingConsent) => Promise<void>;
  confirmKakaoConsent: (phone: string, marketing?: MarketingConsent) => Promise<void>;
  sendOtp: (phone: string, options?: { checkDuplicate?: boolean }) => Promise<{ devCode?: string }>;
  verifyOtp: (phone: string, code: string) => Promise<void>;
  updatePhone: (phone: string) => Promise<void>;
  logout: () => Promise<void>;
  updateUser: (user: UserData) => Promise<void>;
}

const AuthContext = createContext<AuthContextType | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [token, setToken] = useState<string | null>(null);
  const [user, setUser] = useState<UserData | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [kakaoTempToken, setKakaoTempToken] = useState<string | null>(null);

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

  const register = useCallback(async (name: string, email: string, password: string, phone?: string, marketing?: MarketingConsent) => {
    const data = await apiFetch<{ token: string; user: UserData }>("/auth/register", {
      method: "POST",
      body: JSON.stringify({
        name, email, password, phone, agreedToPrivacy: true,
        agreedMarketingSms: marketing?.agreedMarketingSms ?? false,
        agreedMarketingEmail: marketing?.agreedMarketingEmail ?? false,
      }),
    });
    setToken(data.token);
    setUser(data.user);
    await Promise.all([
      setSecureItem(AUTH_TOKEN_KEY, data.token),
      setSecureItem(AUTH_USER_KEY, JSON.stringify(data.user)),
    ]);
  }, []);

  const loginWithKakaoCode = useCallback(async (code: string, redirectUri: string): Promise<{ isNewUser: boolean }> => {
    const data = await apiFetch<
      | { token: string; user: UserData; isNewUser: false }
      | { tempToken: string; isNewUser: true }
    >("/auth/kakao", {
      method: "POST",
      body: JSON.stringify({ code, redirectUri }),
    });

    if (!data.isNewUser) {
      const existing = data as { token: string; user: UserData; isNewUser: false };
      setToken(existing.token);
      setUser(existing.user);
      await Promise.all([
        setSecureItem(AUTH_TOKEN_KEY, existing.token),
        setSecureItem(AUTH_USER_KEY, JSON.stringify(existing.user)),
      ]);
    } else {
      const pending = data as { tempToken: string; isNewUser: true };
      setKakaoTempToken(pending.tempToken);
    }

    return { isNewUser: data.isNewUser };
  }, []);

  const loginWithNaverCode = useCallback(async (code: string, state: string, redirectUri: string): Promise<{ isNewUser: boolean }> => {
    const data = await apiFetch<
      | { token: string; user: UserData; isNewUser: false }
      | { tempToken: string; isNewUser: true }
    >("/auth/naver", {
      method: "POST",
      body: JSON.stringify({ code, state, redirectUri }),
    });

    if (!data.isNewUser) {
      const existing = data as { token: string; user: UserData; isNewUser: false };
      setToken(existing.token);
      setUser(existing.user);
      await Promise.all([
        setSecureItem(AUTH_TOKEN_KEY, existing.token),
        setSecureItem(AUTH_USER_KEY, JSON.stringify(existing.user)),
      ]);
    } else {
      const pending = data as { tempToken: string; isNewUser: true };
      setKakaoTempToken(pending.tempToken);
    }

    return { isNewUser: data.isNewUser };
  }, []);

  const confirmSocialConsent = useCallback(async (phone: string, source: "kakao" | "naver", marketing?: MarketingConsent) => {
    if (!kakaoTempToken) throw new Error("임시 토큰이 없습니다.");
    const endpoint = source === "naver" ? "/auth/naver/confirm" : "/auth/kakao/confirm";
    const data = await apiFetch<{ token: string; user: UserData }>(endpoint, {
      method: "POST",
      body: JSON.stringify({
        tempToken: kakaoTempToken,
        agreedToPrivacy: true,
        phone,
        agreedMarketingSms: marketing?.agreedMarketingSms ?? false,
        agreedMarketingEmail: marketing?.agreedMarketingEmail ?? false,
      }),
    });
    setKakaoTempToken(null);
    setToken(data.token);
    setUser(data.user);
    await Promise.all([
      setSecureItem(AUTH_TOKEN_KEY, data.token),
      setSecureItem(AUTH_USER_KEY, JSON.stringify(data.user)),
    ]);
  }, [kakaoTempToken]);

  const confirmKakaoConsent = useCallback(async (phone: string, marketing?: MarketingConsent) => {
    await confirmSocialConsent(phone, "kakao", marketing);
  }, [confirmSocialConsent]);

  const sendOtp = useCallback(async (phone: string, options?: { checkDuplicate?: boolean }): Promise<{ devCode?: string }> => {
    return apiFetch<{ success: boolean; devCode?: string }>("/auth/send-otp", {
      method: "POST",
      body: JSON.stringify({ phone, checkDuplicate: options?.checkDuplicate }),
    });
  }, []);

  const verifyOtp = useCallback(async (phone: string, code: string): Promise<void> => {
    await apiFetch<{ success: boolean }>("/auth/verify-otp", {
      method: "POST",
      body: JSON.stringify({ phone, code }),
    });
  }, []);

  const updatePhone = useCallback(async (phone: string): Promise<void> => {
    await apiFetch<{ success: boolean }>("/auth/update-phone", {
      method: "POST",
      body: JSON.stringify({ phone }),
    });
    if (user) {
      const updated = { ...user, phone };
      setUser(updated);
      await setSecureItem(AUTH_USER_KEY, JSON.stringify(updated));
    }
  }, [token, user]);

  const logout = useCallback(async () => {
    setToken(null);
    setUser(null);
    setKakaoTempToken(null);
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
    <AuthContext.Provider value={{
      token, user, isLoading,
      login, register, loginWithKakaoCode, loginWithNaverCode,
      confirmSocialConsent, confirmKakaoConsent,
      sendOtp, verifyOtp, updatePhone,
      logout, updateUser,
    }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}
