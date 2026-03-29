import React, { createContext, useContext, useState, useEffect, useCallback } from "react";
import AsyncStorage from "@react-native-async-storage/async-storage";

export interface CartItemOption {
  title: string;
  price: number;
}

export type QuoteState = "REQUESTED" | "NEGOTIATING" | "ACCEPTED" | "EXPIRED" | null;

export interface CartItem {
  serviceId: number;
  serviceTitle: string;
  category?: string;
  basePrice: number;
  price: number;
  priceType: "FIXED" | "QUOTE";
  expertId: number;
  expertName: string;
  expertProfileImageUrl?: string | null;
  shopId: number | null;
  shopName: string | null;
  imageUrl?: string | null;
  options: CartItemOption[];
  quoteStatus?: QuoteState;
  quotedPrice?: number | null;
  chatRoomId?: number | null;
  offerId?: number | null;
}

interface CartContextType {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  removeItem: (serviceId: number) => void;
  updateItemQuote: (serviceId: number, quoteState: QuoteState, quotedPrice?: number | null, chatRoomId?: number | null, offerId?: number | null) => void;
  clearCart: () => void;
  hasItem: (serviceId: number) => boolean;
  itemCount: number;
}

const STORAGE_KEY = "customer_cart_v3";

const CartContext = createContext<CartContextType | null>(null);

export function CartProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<CartItem[]>([]);

  useEffect(() => {
    (async () => {
      try {
        const stored = await AsyncStorage.getItem(STORAGE_KEY);
        if (stored) setItems(JSON.parse(stored));
      } catch {}
    })();
  }, []);

  const persist = useCallback(async (next: CartItem[]) => {
    try {
      await AsyncStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {}
  }, []);

  const addItem = useCallback(
    (item: CartItem) => {
      setItems((prev) => {
        if (prev.some((i) => i.serviceId === item.serviceId)) return prev;
        const next = [...prev, item];
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const removeItem = useCallback(
    (serviceId: number) => {
      setItems((prev) => {
        const next = prev.filter((i) => i.serviceId !== serviceId);
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const updateItemQuote = useCallback(
    (serviceId: number, quoteState: QuoteState, quotedPrice?: number | null, chatRoomId?: number | null, offerId?: number | null) => {
      setItems((prev) => {
        const next = prev.map((i) => {
          if (i.serviceId !== serviceId) return i;
          return {
            ...i,
            quoteStatus: quoteState,
            quotedPrice: quoteState === "ACCEPTED" ? (quotedPrice ?? i.quotedPrice) : null,
            chatRoomId: chatRoomId !== undefined ? chatRoomId : i.chatRoomId,
            offerId: offerId !== undefined ? offerId : i.offerId,
          };
        });
        persist(next);
        return next;
      });
    },
    [persist],
  );

  const clearCart = useCallback(() => {
    setItems([]);
    AsyncStorage.removeItem(STORAGE_KEY).catch(() => {});
  }, []);

  const hasItem = useCallback(
    (serviceId: number) => items.some((i) => i.serviceId === serviceId),
    [items],
  );

  return (
    <CartContext.Provider
      value={{
        items,
        addItem,
        removeItem,
        updateItemQuote,
        clearCart,
        hasItem,
        itemCount: items.length,
      }}
    >
      {children}
    </CartContext.Provider>
  );
}

export function useCart() {
  const ctx = useContext(CartContext);
  if (!ctx) throw new Error("useCart must be used inside CartProvider");
  return ctx;
}
