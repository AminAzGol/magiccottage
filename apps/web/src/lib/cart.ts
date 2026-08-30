import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useEffect, useState } from "react";

export type CartLine = { productId: string; quantity: number };

type CartState = {
  items: CartLine[];
  add: (productId: string, quantity?: number) => void;
  setQty: (productId: string, quantity: number) => void;
  remove: (productId: string) => void;
  clear: () => void;
  count: () => number;
};

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      add: (productId, quantity = 1) => {
        const items = [...get().items];
        const index = items.findIndex((item) => item.productId === productId);
        if (index >= 0) {
          items[index] = { ...items[index], quantity: items[index].quantity + quantity };
        } else {
          items.push({ productId, quantity });
        }
        set({ items });
      },
      setQty: (productId, quantity) => {
        if (quantity < 1) {
          set({ items: get().items.filter((item) => item.productId !== productId) });
          return;
        }
        set({
          items: get().items.map((item) =>
            item.productId === productId ? { ...item, quantity } : item,
          ),
        });
      },
      remove: (productId) => set({ items: get().items.filter((item) => item.productId !== productId) }),
      clear: () => set({ items: [] }),
      count: () => get().items.reduce((sum, item) => sum + item.quantity, 0),
    }),
    { name: "cottage-cart", skipHydration: true },
  ),
);

export function useCartReady() {
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const unsub = useCart.persist.onFinishHydration(() => setReady(true));
    if (useCart.persist.hasHydrated()) setReady(true);
    return unsub;
  }, []);

  return ready;
}
