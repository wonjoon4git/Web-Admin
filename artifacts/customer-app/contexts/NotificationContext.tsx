import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { AppState, Platform } from "react-native";
import { apiFetch } from "@/lib/api";
import { useAuth } from "./AuthContext";

export interface PushNotification {
  id: number;
  type: string;
  title: string;
  body: string;
  relatedId?: number | null;
  isRead: boolean;
  createdAt: string;
}

interface NotificationContextValue {
  unreadCount: number;
  chatUnreadCount: number;
  hasAnyUnread: boolean;
  refresh: () => void;
  markRead: () => Promise<void>;
  lastPush: PushNotification | null;
  clearLastPush: () => void;
}

const NotificationContext = createContext<NotificationContextValue>({
  unreadCount: 0,
  chatUnreadCount: 0,
  hasAnyUnread: false,
  refresh: () => {},
  markRead: async () => {},
  lastPush: null,
  clearLastPush: () => {},
});

import { getOrigin } from "@/lib/api";
const BASE_URL = `${getOrigin()}/api/app`;

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [chatUnreadCount, setChatUnreadCount] = useState(0);
  const [lastPush, setLastPush] = useState<PushNotification | null>(null);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const sseAbortRef = useRef<AbortController | null>(null);

  const clearLastPush = useCallback(() => setLastPush(null), []);

  const fetchCount = useCallback(async () => {
    if (!token) {
      setUnreadCount(0);
      setChatUnreadCount(0);
      return;
    }
    try {
      const [notifData, chatData] = await Promise.all([
        apiFetch<{ count: number }>("/notifications/unread-count"),
        apiFetch<{ count: number }>("/chat/unread-count"),
      ]);
      setUnreadCount(notifData.count ?? 0);
      setChatUnreadCount(chatData.count ?? 0);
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
          const es = new EventSource(`${BASE_URL}/notifications/stream?token=${encodeURIComponent(token)}`);
          es.addEventListener("message", (e) => {
            try {
              const msg = JSON.parse(e.data) as { type: string; data?: PushNotification };
              if (msg.type === "NOTIFICATION") {
                setUnreadCount(prev => prev + 1);
                if (msg.data) setLastPush(msg.data);
              }
              if (msg.type === "CHAT_MESSAGE") {
                setChatUnreadCount(prev => prev + 1);
              }
            } catch {
              // ignore
            }
          });
          controller.signal.addEventListener("abort", () => es.close());
        } else {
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
                  const msg = JSON.parse(line.slice(6)) as { type: string; data?: PushNotification };
                  if (msg.type === "NOTIFICATION") {
                    setUnreadCount(prev => prev + 1);
                    if (msg.data) setLastPush(msg.data);
                  }
                  if (msg.type === "CHAT_MESSAGE") {
                    setChatUnreadCount(prev => prev + 1);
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
        if (active) setTimeout(connectSse, 5000);
      }
    };

    connectSse();

    return () => {
      active = false;
      controller.abort();
    };
  }, [token]);

  // Polling fallback + initial count (30초 간격으로 채팅 미읽음도 갱신)
  useEffect(() => {
    fetchCount();
    intervalRef.current = setInterval(fetchCount, 30_000);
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

  const hasAnyUnread = unreadCount > 0 || chatUnreadCount > 0;

  return (
    <NotificationContext.Provider value={{ unreadCount, chatUnreadCount, hasAnyUnread, refresh: fetchCount, markRead, lastPush, clearLastPush }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  return useContext(NotificationContext);
}
