import { Platform } from "react-native";
import { router } from "expo-router";
import { getSecureItem, deleteSecureItem } from "@/lib/secure-storage";

const AUTH_TOKEN_KEY = "customer_auth_token";

function getBaseUrl(): string {
  if (Platform.OS === "web") return window.location.origin;
  const domain = process.env.EXPO_PUBLIC_DOMAIN;
  if (domain && domain !== "YOUR_API_SERVER_DOMAIN" && domain !== "YOUR_PRODUCTION_API_DOMAIN") {
    return `https://${domain}`;
  }
  throw new Error(
    `EXPO_PUBLIC_DOMAIN이 설정되지 않았습니다.\n` +
    `Replit 셸에서 'pnpm tunnel' 또는 'pnpm lan'으로 실행하세요.\n` +
    `현재 값: ${domain ?? "(없음)"}`
  );
}

export function getOrigin(): string {
  return getBaseUrl();
}

async function clearAuthAndRedirect() {
  await deleteSecureItem(AUTH_TOKEN_KEY);
  await deleteSecureItem("customer_auth_data");
  try {
    router.replace("/login");
  } catch (_) {}
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await getSecureItem(AUTH_TOKEN_KEY);
  const url = `${getBaseUrl()}/api/app${path}`;
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string> || {}),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(url, { ...options, headers });

  if (res.status === 401) {
    const isAuthPath = path.includes("/auth/");
    if (!isAuthPath && token) {
      await clearAuthAndRedirect();
      throw new Error("인증이 만료되었습니다. 다시 로그인해주세요.");
    }
  }

  if (res.status === 204) return undefined as T;

  const contentType = res.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    const text = await res.text();
    if (!res.ok) throw new Error(text || `HTTP ${res.status}`);
    throw new Error(`Unexpected response format: ${contentType}`);
  }

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error || data.message || `HTTP ${res.status}`);
  }
  return data as T;
}
