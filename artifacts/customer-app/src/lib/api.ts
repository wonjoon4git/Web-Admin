const API_BASE = "/api/app";

function getToken(): string | null {
  return localStorage.getItem("customer_token");
}

export function setToken(token: string) {
  localStorage.setItem("customer_token", token);
}

export function clearToken() {
  localStorage.removeItem("customer_token");
}

export async function apiFetch<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {
    "Content-Type": "application/json",
    ...(options.headers as Record<string, string>),
  };
  if (token) {
    headers["Authorization"] = `Bearer ${token}`;
  }

  const res = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers,
  });

  if (res.status === 401) {
    clearToken();
    localStorage.removeItem("customer_user");
    window.location.href = import.meta.env.BASE_URL + "login";
    throw new Error("Unauthorized");
  }

  if (!res.ok) {
    const body = await res.json().catch(() => ({}));
    throw new Error(body.error || `HTTP ${res.status}`);
  }

  if (res.status === 204) {
    return undefined as T;
  }

  return res.json();
}
