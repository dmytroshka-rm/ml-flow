import { create } from 'zustand'

export interface Toast {
  id: number
  title: string
  body?: string
}

interface ToastStore {
  toasts: Toast[]
  push: (title: string, body?: string) => void
  dismiss: (id: number) => void
}

let counter = 0

// 🔻 Власний мінімальний toast (без @radix-ui/react-toast). deviations.md.
export const useToastStore = create<ToastStore>((set) => ({
  toasts: [],
  push: (title, body) =>
    set((s) => ({ toasts: [...s.toasts, { id: ++counter, title, body }] })),
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}))
