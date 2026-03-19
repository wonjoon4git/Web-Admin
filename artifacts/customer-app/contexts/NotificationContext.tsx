import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import { AppState } from "react-native";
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

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const fetchCount = useCallback(async () => {
    if (!token) {
      setUnreadCount(0);
      return;
    }
    try {
      const data = await apiFetch<{ count: number }>("/app/notifications/unread-count");
      setUnreadCount(data.count ?? 0);
    } catch {
      // silent
    }
  }, [token]);

  const markRead = useCallback(async () => {
    if (!token) return;
    try {
      await apiFetch("/app/notifications/mark-read", { method: "POST" });
      setUnreadCount(0);
    } catch {
      // silent
    }
  }, [token]);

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

  return (
    <NotificationContext.Provider value={{ unreadCount, refresh: fetchCount, markRead }}>
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotification() {
  return useContext(NotificationContext);
}
