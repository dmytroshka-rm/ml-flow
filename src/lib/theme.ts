import { create } from 'zustand'

export type Theme = 'dark' | 'light'

const STORAGE_KEY = 'mlflow:theme'

function readInitial(): Theme {
  if (typeof window === 'undefined') return 'dark'
  const stored = window.localStorage.getItem(STORAGE_KEY)
  return stored === 'light' ? 'light' : 'dark'
}

/** Синхронізує клас на <html> для Tailwind dark:. */
function applyToDom(theme: Theme) {
  if (typeof document === 'undefined') return
  document.documentElement.classList.toggle('dark', theme === 'dark')
}

interface ThemeStore {
  theme: Theme
  toggle: () => void
  set: (t: Theme) => void
}

export const useThemeStore = create<ThemeStore>((set) => ({
  theme: readInitial(),
  toggle: () => set((s) => persist(s.theme === 'dark' ? 'light' : 'dark')),
  set: (t) => set(persist(t)),
}))

function persist(theme: Theme): { theme: Theme } {
  if (typeof window !== 'undefined') window.localStorage.setItem(STORAGE_KEY, theme)
  applyToDom(theme)
  return { theme }
}

// Ініціалізуємо DOM-клас одразу при завантаженні модуля (до першого рендеру).
applyToDom(readInitial())
