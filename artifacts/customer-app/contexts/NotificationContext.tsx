import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { AppState, Platform } from "react-native";
import { apiFetch } from "@/lib/api";
import { useAuth } from "./AuthContext";

interface NotificationContextValue {
  unreadCount: number;
  refresh: () => void;
  markRead: () => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue>({
  unreadCount: 0,
  refresh: () => {},
  markRead: async () => {},
});

const BASE_URL = `https://${process.env.EXPO_PUBLIC_DOMAIN}/api/app`;

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sseAbortRef = useRef<AbortController | null>(null);

  const fetchCount = useCallback(async () => {
    if (!token) {
      setUnreadCount(0);
      return;
    }
    try {
      const data = await apiFetch<{ count: number }>("/notifications/unread-count");
      setUnreadCount(data.count ?? 0);
    } catch {
      // silent
    }
  }, [token]);

  const markRead = useCallback(async () => {
    if (!token) return;
    try {
      await apiFetch("/notifications/read-all", { method: "PATCH" });
      setUnreadCount(0);
    } catch {
      // silent
    }
  }, [token]);

  // SSE connection for real-time push
  useEffect(() => {
    if (!token) return;

    let active = true;
    const controller = new AbortController();
    sseAbortRef.current = controller;

    const connectSse = async () => {
      if (!active) return;
      try {
        if (Platform.OS === "web" && typeof EventSource !== "undefined") {
          const es = new EventSource(`${BASE_URL}/notifications/stream`, {
            // @ts-expect-error headers not in standard EventSource types
            headers: { Authorization: `Bearer ${token}` },
          } as EventSourceInit);
          es.addEventListener("message", (e) => {
            try {
              const msg = JSON.parse(e.data) as { type: string; data?: unknown };
              if (msg.type === "NOTIFICATION") {
                setUnreadCount(prev => prev + 1);
              }
            } catch {
              // ignore
            }
          });
          controller.signal.addEventListener("abort", () => es.close());
        } else {
          // Native: fetch-based SSE
          const response = await fetch(`${BASE_URL}/notifications/stream`, {
            headers: {
              Authorization: `Bearer ${token}`,
              Accept: "text/event-stream",
            },
            signal: controller.signal,
          });
          if (!response.ok || !response.body) return;

          const reader = response.body.getReader();
          const decoder = new TextDecoder();
          let buf = "";

          while (active) {
            const { done, value } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true });
            const lines = buf.split("\n");
            buf = lines.pop() ?? "";
            for (const line of lines) {
              if (line.startsWith("data: ")) {
                try {
                  const msg = JSON.parse(line.slice(6)) as { type: string; data?: unknown };
                  if (msg.type === "NOTIFICATION") {
                    setUnreadCount(prev => prev + 1);
                  }
                } catch {
                  // ignore
                }
              }
            }
          }
        }
      } catch (err: unknown) {
        if ((err as Error)?.name === "AbortError") return;
        // Reconnect after a delay on error
        if (active) setTimeout(connectSse, 5000);
      }
    };

    connectSse();

    return () => {
      active = false;
      controller.abort();
    };
  }, [token]);

  // Polling fallback + initial count
  useEffect(() => {
    fetchCount();
    intervalRef.current = setInterval(fetchCount, 60_000);
    return () => {
      if (intervalRef.current) clearInterval(intervalRef.current);
    };
  }, [fetchCount]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state === "active") fetchCount();
    });
    return () => sub.remove();
  }, [fetchCount]);

  return (
    <NotificationContext.Provider value={{ unreadCount, refresh: fetchCount, markRead }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  return useContext(NotificationContext);
}
