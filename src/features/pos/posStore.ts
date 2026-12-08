import { create } from 'zustand';

export interface PosCartItem {
  menuId: string;
  name: string;
  unitPrice: number;
  qty: number;
  maxStock: number;
}

interface PosCartState {
  items: PosCartItem[];
  addItem: (item: Omit<PosCartItem, 'qty'>) => void;
  increment: (menuId: string) => void;
  decrement: (menuId: string) => void;
  setQty: (menuId: string, qty: number) => void;
  removeItem: (menuId: string) => void;
  clearCart: () => void;
}

export const usePosStore = create<PosCartState>((set) => ({
  items: [],
  addItem: (incoming) =>
    set((state) => {
      if (incoming.maxStock <= 0) return state;
      const existing = state.items.find((i) => i.menuId === incoming.menuId);
      if (existing) {
        if (existing.qty >= incoming.maxStock) return state;
        return {
          items: state.items.map((i) =>
            i.menuId === incoming.menuId
              ? { ...i, qty: Math.min(i.qty + 1, incoming.maxStock), maxStock: incoming.maxStock }
              : i,
          ),
        };
      }
      return {
        items: [...state.items, { ...incoming, qty: 1 }],
      };
    }),
  increment: (menuId) =>
    set((state) => ({
      items: state.items.map((i) =>
        i.menuId === menuId && i.qty < i.maxStock ? { ...i, qty: i.qty + 1 } : i,
      ),
    })),
  decrement: (menuId) =>
    set((state) => ({
      items: state.items
        .map((i) => (i.menuId === menuId ? { ...i, qty: i.qty - 1 } : i))
        .filter((i) => i.qty > 0),
    })),
  setQty: (menuId, qty) =>
    set((state) => ({
      items: state.items
        .map((i) =>
          i.menuId === menuId
            ? { ...i, qty: Math.max(0, Math.min(qty, i.maxStock)) }
            : i,
        )
        .filter((i) => i.qty > 0),
    })),
  removeItem: (menuId) =>
    set((state) => ({
      items: state.items.filter((i) => i.menuId !== menuId),
    })),
  clearCart: () => set({ items: [] }),
}));
