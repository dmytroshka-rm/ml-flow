import { create } from 'zustand'
import type { AnalysisResult, RunError } from '../registry/types'
import type { RunProgress } from '../engine/client'

// Стан аналізу — per-key (не глобальний): різні криві не заважають одна одній.
export interface AnalysisEntry {
  status: 'idle' | 'running' | 'success' | 'error'
  result?: AnalysisResult
  progress?: RunProgress
  error?: RunError
}

const IDLE: AnalysisEntry = { status: 'idle' }
const MAX_ENTRIES = 50 // LRU-межа кешу в межах сесії

interface AnalysisStore {
  entries: Map<string, AnalysisEntry>
  runningKey: string | null
  getEntry: (key: string) => AnalysisEntry
  setRunning: (key: string, progress?: RunProgress) => void
  putResult: (key: string, result: AnalysisResult) => void
  setError: (key: string, error: RunError) => void
  clear: () => void
}

// LRU: під час set переставляємо ключ у кінець; при переповненні прибираємо найстаріший.
function touch(entries: Map<string, AnalysisEntry>, key: string, entry: AnalysisEntry) {
  entries.delete(key)
  entries.set(key, entry)
  if (entries.size > MAX_ENTRIES) {
    const oldest = entries.keys().next().value
    if (oldest !== undefined) entries.delete(oldest)
  }
}

export const useAnalysisStore = create<AnalysisStore>((set, get) => ({
  entries: new Map(),
  runningKey: null,

  getEntry: (key) => get().entries.get(key) ?? IDLE,

  setRunning: (key, progress) =>
    set((s) => {
      const entries = new Map(s.entries)
      touch(entries, key, { status: 'running', progress })
      return { entries, runningKey: key }
    }),

  putResult: (key, result) =>
    set((s) => {
      const entries = new Map(s.entries)
      touch(entries, key, { status: 'success', result })
      return { entries, runningKey: s.runningKey === key ? null : s.runningKey }
    }),

  setError: (key, error) =>
    set((s) => {
      const entries = new Map(s.entries)
      touch(entries, key, { status: 'error', error })
      return { entries, runningKey: s.runningKey === key ? null : s.runningKey }
    }),

  clear: () => set({ entries: new Map(), runningKey: null }),
}))
