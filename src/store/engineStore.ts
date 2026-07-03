import { create } from 'zustand'
import type { EngineStatus, EngineVersions, BootProgress } from '../engine/protocol'

interface EngineState {
  status: EngineStatus
  bootProgress: BootProgress | null
  versions: EngineVersions | null
  setStatus: (s: EngineStatus) => void
  setBootProgress: (p: BootProgress) => void
  setVersions: (v: EngineVersions) => void
}

export const useEngineStore = create<EngineState>((set) => ({
  status: 'idle',
  bootProgress: null,
  versions: null,
  setStatus: (status) => set({ status }),
  setBootProgress: (bootProgress) => set({ bootProgress }),
  setVersions: (versions) => set({ versions }),
}))
