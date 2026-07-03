import { create } from 'zustand'
import { persist, createJSONStorage } from 'zustand/middleware'

export interface HistoryEntry {
  id: string
  version: 1
  ts: number
  algorithmId: string
  algorithmName: string
  datasetId: string
  datasetName: string
  datasetKind: 'builtin' | 'generator' | 'csv'
  csvFingerprint?: string
  qs: string
  metrics: Record<string, number>
  primaryMetricKey: string
  primaryMetricValue: number
  pinned: boolean
}

// Вхід від викликача (usePlayground) — без id/ts/pinned/version.
export type HistoryInput = Omit<HistoryEntry, 'id' | 'ts' | 'pinned' | 'version'>

const MAX_UNPINNED = 200
const MAX_PINNED = 50
let idCounter = 0

// Куленепробивне сховище: no-op у не-браузерному оточенні (тести/воркер).
const safeStorage = {
  getItem: (name: string): string | null => {
    try {
      return globalThis.localStorage?.getItem(name) ?? null
    } catch {
      return null
    }
  },
  setItem: (name: string, value: string): void => {
    try {
      globalThis.localStorage?.setItem(name, value)
    } catch {
      /* ignore */
    }
  },
  removeItem: (name: string): void => {
    try {
      globalThis.localStorage?.removeItem(name)
    } catch {
      /* ignore */
    }
  },
}

interface HistoryState {
  entries: HistoryEntry[]
  record: (input: HistoryInput) => void
  togglePin: (id: string) => void
  remove: (id: string) => void
  clear: () => void
}

export function dedupKey(e: Pick<HistoryEntry, 'algorithmId' | 'datasetKind' | 'csvFingerprint' | 'datasetId' | 'qs'>): string {
  return `${e.algorithmId}|${e.datasetKind}|${e.csvFingerprint ?? e.datasetId}|${e.qs}`
}

/** URL для відновлення стану у плейграунді (стор НЕ навігує — рев'ю B5). */
export function buildRestoreUrl(entry: Pick<HistoryEntry, 'algorithmId' | 'qs'>): string {
  return entry.qs ? `/playground/${entry.algorithmId}?${entry.qs}` : `/playground/${entry.algorithmId}`
}

/** Викид найстаріших НЕзакріплених, доки їх >200 (pinned недоторканні). */
function enforceCaps(entries: HistoryEntry[]): HistoryEntry[] {
  const unpinned = entries.filter((e) => !e.pinned)
  if (unpinned.length <= MAX_UNPINNED) return entries
  const toDrop = unpinned.length - MAX_UNPINNED
  // entries впорядковані нові→старі; найстаріші НЕзакріплені — в кінці.
  const dropIds = new Set(unpinned.slice(unpinned.length - toDrop).map((e) => e.id))
  return entries.filter((e) => !dropIds.has(e.id))
}

export const useHistoryStore = create<HistoryState>()(
  persist(
    (set) => ({
      entries: [],

      record: (input) =>
        set((s) => {
          const key = dedupKey(input)
          // Дедуп проти найновішого запису (крутіння слайдера / restore-ретрен не дублюють).
          if (s.entries[0] && dedupKey(s.entries[0]) === key) return s
          const entry: HistoryEntry = {
            ...input,
            id: `h-${Date.now()}-${++idCounter}`,
            ts: Date.now(),
            pinned: false,
            version: 1,
          }
          return { entries: enforceCaps([entry, ...s.entries]) }
        }),

      togglePin: (id) =>
        set((s) => {
          const pinnedCount = s.entries.filter((e) => e.pinned).length
          return {
            entries: s.entries.map((e) => {
              if (e.id !== id) return e
              if (!e.pinned && pinnedCount >= MAX_PINNED) return e // ліміт закріплень
              return { ...e, pinned: !e.pinned }
            }),
          }
        }),

      remove: (id) => set((s) => ({ entries: s.entries.filter((e) => e.id !== id) })),
      clear: () => set({ entries: [] }),
    }),
    {
      name: 'ml-flow:history',
      version: 1,
      storage: createJSONStorage(() => safeStorage),
      partialize: (s) => ({ entries: s.entries }),
      // Валідація гідратованих записів: відкидаємо биті (нема метрик / нема qs).
      migrate: (persisted: unknown) => {
        const p = persisted as { entries?: HistoryEntry[] } | undefined
        const entries = (p?.entries ?? []).filter(
          (e) =>
            e &&
            typeof e.algorithmId === 'string' &&
            typeof e.qs === 'string' &&
            e.metrics &&
            Number.isFinite(e.primaryMetricValue),
        )
        return { entries }
      },
    },
  ),
)
