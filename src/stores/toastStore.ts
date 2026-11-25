import { create } from 'zustand';

export interface ToastItem {
  id: number;
  message: string;
}

interface ToastStore {
  items: ToastItem[];
  show: (message: string) => void;
  dismiss: (id: number) => void;
}

let nextId = 1;

export const useToastStore = create<ToastStore>((set, get) => ({
  items: [],
  show: (message) => {
    const id = nextId++;
    set({ items: [...get().items, { id, message }] });
    window.setTimeout(() => get().dismiss(id), 2600);
  },
  dismiss: (id) => set({ items: get().items.filter((item) => item.id !== id) }),
}));
