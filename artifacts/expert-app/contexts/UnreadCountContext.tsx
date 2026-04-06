import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from "react";
import { useAuth } from "./AuthContext";
import { getApiBaseUrl } from "@/utils/api";

interface UnreadCountContextValue {
  totalUnread: number;
  refresh: () => void;
}

const UnreadCountContext = createContext<UnreadCountContextValue>({ totalUnread: 0, refresh: () => {} });

const POLL_MS = 3000;

export function UnreadCountProvider({ children }: { children: React.ReactNode }) {
  const { token } = useAuth();
  const [totalUnread, setTotalUnread] = useState(0);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const BASE_URL = getApiBaseUrl();

  const fetchUnread = useCallback(async () => {
    if (!token) { setTotalUnread(0); return; }
    try {
      const res = await fetch(`${BASE_URL}/expert/chat/rooms`, {
        headers: { Authorization: `Bearer ${token}` },
      });
      if (!res.ok) return;
      const data = await res.json();
      const rooms: { expertUnreadCount: number }[] = data.chatRooms ?? [];
      const total = rooms.reduce((sum, r) => sum + (r.expertUnreadCount ?? 0), 0);
      setTotalUnread(total);
    } catch {
      // ignore
    }
  }, [token, BASE_URL]);

  useEffect(() => {
    fetchUnread();
    pollRef.current = setInterval(fetchUnread, POLL_MS);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, [fetchUnread]);

  return (
    <UnreadCountContext.Provider value={{ totalUnread, refresh: fetchUnread }}>
      {children}
    </UnreadCountContext.Provider>
  );
}

export function useUnreadCount() {
  return useContext(UnreadCountContext);
}
