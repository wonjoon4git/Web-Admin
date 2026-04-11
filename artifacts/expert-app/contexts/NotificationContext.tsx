import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useAuth } from "./AuthContext";
import { getApiBaseUrl } from "@/utils/api";

export interface ExpertNotification {
  id: number;
  type: "NEW_RESERVATION" | "RESERVATION_CANCELED" | "NEW_MESSAGE" | "NEW_REVIEW" | "PAYMENT_COMPLETED";
  title: string;
  body: string;
  relatedId: number | null;
  isRead: boolean;
  createdAt: string;
}

interface NotificationContextValue {
  unreadCount: number;
  notifications: ExpertNotification[];
  isLoading: boolean;
  fetchNotifications: () => Promise<void>;
  markRead: (id: number) => Promise<void>;
  markAllRead: () => Promise<void>;
  deleteNotification: (id: number) => Promise<void>;
}

const NotificationContext = createContext<NotificationContextValue>({
  unreadCount: 0,
  notifications: [],
  isLoading: false,
  fetchNotifications: async () => {},
  markRead: async () => {},
  markAllRead: async () => {},
  deleteNotification: async () => {},
});

const BASE_URL = getApiBaseUrl();

const RECONNECT_BASE_MS = 2000;
const RECONNECT_MAX_MS = 30000;

const POLL_INTERVAL_MS = 15000;

export function NotificationProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [notifications, setNotifications] = useState<ExpertNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [isLoading, setIsLoading] = useState(false);
  const abortRef = useRef<AbortController | null>(null);
  const reconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const pollTimerRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectAttemptsRef = useRef(0);
  const isMountedRef = useRef(true);
  const tokenRef = useRef(token);
  tokenRef.current = token;

  const fetchUnreadCount = useCallback(async () => {
    const t = tokenRef.current;
    if (!t) return;
    try {
      const res = await fetch(`${BASE_URL}/expert/notifications/unread-count`, {
        headers: { Authorization: `Bearer ${t}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      setUnreadCount(Number(data.count ?? 0));
    } catch {}
  }, []);

  const fetchNotifications = useCallback(async () => {
    if (!token) return;
    setIsLoading(true);
    try {
      const res = await fetch(`${BASE_URL}/expert/notifications`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const list: ExpertNotification[] = (data.notifications ?? []).filter(
        (n: ExpertNotification) => n.type !== "NEW_MESSAGE"
      );
      setNotifications(list);
      setUnreadCount(list.filter((n) => !n.isRead).length);
    } catch {
    } finally {
      setIsLoading(false);
    }
  }, [token]);

  const markRead = useCallback(async (id: number) => {
    if (!token) return;
    try {
      await fetch(`${BASE_URL}/expert/notifications/${id}/read`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications((prev) =>
        prev.map((n) => (n.id === id ? { ...n, isRead: true } : n))
      );
      setUnreadCount((prev) => Math.max(0, prev - 1));
    } catch {}
  }, [token]);

  const markAllRead = useCallback(async () => {
    if (!token) return;
    try {
      await fetch(`${BASE_URL}/expert/notifications/read-all`, {
        method: "PATCH",
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
      setUnreadCount(0);
    } catch {}
  }, [token]);

  const deleteNotification = useCallback(async (id: number) => {
    if (!token) return;
    try {
      await fetch(`${BASE_URL}/expert/notifications/${id}`, {
        method: "DELETE",
        headers: { Authorization: `Bearer ${token}` },
      });
      setNotifications((prev) => {
        const next = prev.filter((n) => n.id !== id);
        setUnreadCount(next.filter((n) => !n.isRead).length);
        return next;
      });
    } catch {}
  }, [token]);

  const connectSse = useCallback((currentToken: string) => {
    if (!isMountedRef.current) return;

    const controller = new AbortController();
    abortRef.current = controller;

    const run = async () => {
      try {
        const res = await fetch(`${BASE_URL}/expert/notifications/stream`, {
          headers: { Authorization: `Bearer ${currentToken}` },
          signal: controller.signal,
        });

        if (!res.ok || !res.body) throw new Error(`SSE error: ${res.status}`);

        reconnectAttemptsRef.current = 0;

        const reader = res.body.getReader();
        const decoder = new TextDecoder();
        let buffer = "";

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;

          buffer += decoder.decode(value, { stream: true });
          const lines = buffer.split("\n");
          buffer = lines.pop() ?? "";

          for (const line of lines) {
            if (line.startsWith("data: ")) {
              try {
                const msg = JSON.parse(line.slice(6));
                if (msg.type === "NOTIFICATION") {
                  const notif: ExpertNotification = msg.data;
                  if (notif.type === "NEW_MESSAGE") continue;
                  setNotifications((prev) => [notif, ...prev]);
                  setUnreadCount((prev) => prev + 1);
                }
              } catch {}
            }
          }
        }
      } catch (err: unknown) {
        if (err instanceof Error && err.name === "AbortError") return;
        if (!isMountedRef.current) return;
        if (!tokenRef.current) return;

        const attempts = reconnectAttemptsRef.current;
        const delay = Math.min(RECONNECT_BASE_MS * Math.pow(1.5, attempts), RECONNECT_MAX_MS);
        reconnectAttemptsRef.current += 1;

        reconnectTimerRef.current = setTimeout(() => {
          if (isMountedRef.current && tokenRef.current) {
            connectSse(tokenRef.current);
          }
        }, delay);
      }
    };

    void run();
  }, []);

  useEffect(() => {
    isMountedRef.current = true;

    if (!token) {
      setNotifications([]);
      setUnreadCount(0);
      abortRef.current?.abort();
      abortRef.current = null;
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      return;
    }

    fetchNotifications();
    reconnectAttemptsRef.current = 0;
    connectSse(token);

    pollTimerRef.current = setInterval(() => {
      void fetchUnreadCount();
    }, POLL_INTERVAL_MS);

    return () => {
      isMountedRef.current = false;
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
        reconnectTimerRef.current = null;
      }
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      abortRef.current?.abort();
      abortRef.current = null;
    };
  }, [token, fetchNotifications, fetchUnreadCount, connectSse]);

  return (
    <NotificationContext.Provider
      value={{ unreadCount, notifications, isLoading, fetchNotifications, markRead, markAllRead, deleteNotification }}
    >
      {children}
    </NotificationContext.Provider>
  );
}

export function useNotifications() {
  return useContext(NotificationContext);
}
