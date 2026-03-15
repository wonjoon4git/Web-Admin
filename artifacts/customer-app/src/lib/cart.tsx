import { createContext, useContext, useState, useCallback, type ReactNode } from "react";

export interface CartItem {
  serviceId: number;
  serviceTitle: string;
  price: number;
  expertId: number;
  expertName: string;
  shopId: number | null;
  shopName: string | null;
}

interface CartContextType {
  items: CartItem[];
  addItem: (item: CartItem) => void;
  removeItem: (serviceId: number) => void;
  clearCart: () => void;
  hasItem: (serviceId: number) => boolean;
  itemCount: number;
}

const STORAGE_KEY = "customer_cart";

function loadCart(): CartItem[] {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    return stored ? JSON.parse(stored) : [];
  } catch {
    return [];
  }
}

function saveCart(items: CartItem[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
}

const CartContext = createContext<CartContextType | null>(null);

export function CartProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<CartItem[]>(loadCart);

  const addItem = useCallback((item: CartItem) => {
    setItems((prev) => {
      if (prev.some((i) => i.serviceId === item.serviceId)) return prev;
      const next = [...prev, item];
      saveCart(next);
      return next;
    });
  }, []);

  const removeItem = useCallback((serviceId: number) => {
    setItems((prev) => {
      const next = prev.filter((i) => i.serviceId !== serviceId);
      saveCart(next);
      return next;
    });
  }, []);

  const clearCart = useCallback(() => {
    setItems([]);
    localStorage.removeItem(STORAGE_KEY);
  }, []);

  const hasItem = useCallback(
    (serviceId: number) => items.some((i) => i.serviceId === serviceId),
    [items],
  );

  return (
    <CartContext.Provider
      value={{ items, addItem, removeItem, clearCart, hasItem, itemCount: items.length }}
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
