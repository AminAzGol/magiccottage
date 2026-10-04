import { create } from "zustand";
import { persist } from "zustand/middleware";
import { useEffect, useState } from "react";
import type { CreateOrderItemInput } from "@magic-cottage/shared";

/**
 * `crafting` (on non-collection lines) marks a sold-out item the shop makes after payment.
 * Any crafted line turns the whole order into a crafting order that ships once crafting is done.
 */
export type CartLine = CreateOrderItemInput;

/** Crafted items are made one batch at a time, so cap how many a shopper can ask for in one line. */
export const CRAFTING_MAX_QTY = 10;

export function cartLineKey(line: CartLine) {
  const prefix = isCraftingLine(line) ? "k" : "";
  if (line.kind === "STANDARD") return `${prefix}s:${line.skuId}`;
  if (line.kind === "VARIANT") return `${prefix}v:${line.pieceId}`;
  if (line.kind === "UNIQUE") return `${prefix}u:${line.productId}`;
  return `c:${line.collectionId}`;
}

export function isCraftingLine(line: CartLine) {
  return line.kind !== "COLLECTION" && line.crafting === true;
}

export function cartLineQty(line: CartLine) {
  return line.kind === "STANDARD" ? line.quantity : 1;
}

export function cartProductIds(items: CartLine[]) {
  return [...new Set(items.flatMap((line) => (line.kind === "COLLECTION" ? [] : [line.productId])))];
}

export function cartCollectionIds(items: CartLine[]) {
  return [...new Set(items.flatMap((line) => (line.kind === "COLLECTION" ? [line.collectionId] : [])))];
}

type CartState = {
  items: CartLine[];
  add: (line: CartLine) => void;
  setQty: (key: string, quantity: number) => void;
  remove: (key: string) => void;
  clear: () => void;
  count: () => number;
};

export const useCart = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],
      add: (line) => {
        const items = [...get().items];
        const key = cartLineKey(line);
        const index = items.findIndex((item) => cartLineKey(item) === key);
        if (index < 0) {
          items.push(line);
          set({ items });
          return;
        }
        const current = items[index];
        if (current.kind === "STANDARD" && line.kind === "STANDARD") {
          items[index] = { ...current, quantity: Math.min(99, current.quantity + line.quantity) };
          set({ items });
        }
      },
      setQty: (key, quantity) => {
        if (quantity < 1) {
          set({ items: get().items.filter((item) => cartLineKey(item) !== key) });
          return;
        }
        set({
          items: get().items.map((item) =>
            cartLineKey(item) === key && item.kind === "STANDARD" ? { ...item, quantity } : item,
          ),
        });
      },
      remove: (key) => set({ items: get().items.filter((item) => cartLineKey(item) !== key) }),
      clear: () => set({ items: [] }),
      count: () => get().items.reduce((sum, item) => sum + cartLineQty(item), 0),
    }),
    {
      name: "cottage-cart-v2",
      skipHydration: true,
      merge: (persisted, current) => {
        const raw = persisted as { items?: unknown } | undefined;
        const items = Array.isArray(raw?.items)
          ? raw.items.filter((item): item is CartLine => Boolean(item && typeof item === "object" && "kind" in item))
          : [];
        return { ...current, items };
      },
    },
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
