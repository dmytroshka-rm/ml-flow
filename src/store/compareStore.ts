import { create } from 'zustand'
import type {
  RunResult,
  RunError,
  TaskType,
  PreprocessingState,
  SplitState,
  ExperimentSpec,
} from '../registry/types'
import { getAlgorithm, getDataset, getDatasetsForTask } from '../registry'
import { defaultParamsFor, defaultDatasetParamsFor } from '../lib/normalize'
import { buildSpec } from '../features/playground/buildSpec'
import { engine } from '../engine/client'
import type { PlaygroundStateCore } from './playgroundStore'

const MAX_SLOTS = 4

// Напрямок підсвітки кращого-в-рядку + формат (рев'ю A6).
export const METRIC_META: Record<string, { direction: 'max' | 'min'; format: 'percent' | 'decimal' }> = {
  accuracy: { direction: 'max', format: 'percent' },
  f1_macro: { direction: 'max', format: 'percent' },
  precision_macro: { direction: 'max', format: 'percent' },
  recall_macro: { direction: 'max', format: 'percent' },
  roc_auc: { direction: 'max', format: 'decimal' },
  r2: { direction: 'max', format: 'decimal' },
  rmse: { direction: 'min', format: 'decimal' },
  mae: { direction: 'min', format: 'decimal' },
  mse: { direction: 'min', format: 'decimal' },
  silhouette: { direction: 'max', format: 'decimal' },
  davies_bouldin: { direction: 'min', format: 'decimal' },
}

export interface CompareSlot {
  id: string
  algorithmId: string
  params: Record<string, unknown>
  status: 'idle' | 'dirty' | 'running' | 'done' | 'error' | 'cancelled'
  currentSpecHash: string
  lastRunSpecHash?: string
  result?: RunResult
  error?: RunError
}

export interface CompareShared {
  datasetId: string
  datasetParams: Record<string, number>
  datasetRandomState: number
  preprocessing: PreprocessingState
  split: SplitState
  featureX: number
  featureY: number
  useAllFeatures: boolean
  task: TaskType
}

interface CompareState extends CompareShared {
  slots: CompareSlot[]
  runId: number
  initialized: boolean
  initFor: (task: TaskType, datasetId?: string) => void
  setShared: (partial: Partial<CompareShared>) => void
  setDataset: (datasetId: string) => void
  addSlot: (algorithmId: string) => void
  removeSlot: (id: string) => void
  setSlotParams: (id: string, params: Record<string, unknown>) => void
  setSlotAlgorithm: (id: string, algorithmId: string) => void
  seedFromPlayground: (core: PlaygroundStateCore) => void
  runAllDirty: () => Promise<void>
  runSlot: (id: string) => Promise<void>
}

let slotCounter = 0
const newId = () => `slot-${++slotCounter}`

/** Синтетичний core для переюзу buildSpec (спільні поля + алгоритм/параметри слота). */
export function slotSpec(shared: CompareShared, slot: CompareSlot): ExperimentSpec {
  const core: PlaygroundStateCore = {
    algorithmId: slot.algorithmId,
    datasetId: shared.datasetId,
    datasetParams: shared.datasetParams,
    datasetRandomState: shared.datasetRandomState,
    params: slot.params,
    preprocessing: shared.preprocessing,
    split: shared.split,
    featureX: shared.featureX,
    featureY: shared.featureY,
    useAllFeatures: shared.useAllFeatures,
    activeVizTab: 'decision-boundary',
    probaView: false,
  }
  return buildSpec(core, getAlgorithm(slot.algorithmId), getDataset(shared.datasetId))
}

function specHash(shared: CompareShared, slot: CompareSlot): string {
  return JSON.stringify(slotSpec(shared, slot))
}

function makeSlot(shared: CompareShared, algorithmId: string): CompareSlot {
  const base: CompareSlot = {
    id: newId(),
    algorithmId,
    params: defaultParamsFor(getAlgorithm(algorithmId)),
    status: 'idle',
    currentSpecHash: '',
  }
  base.currentSpecHash = specHash(shared, base)
  return base
}

function sharedOf(s: CompareState): CompareShared {
  return {
    datasetId: s.datasetId,
    datasetParams: s.datasetParams,
    datasetRandomState: s.datasetRandomState,
    preprocessing: s.preprocessing,
    split: s.split,
    featureX: s.featureX,
    featureY: s.featureY,
    useAllFeatures: s.useAllFeatures,
    task: s.task,
  }
}

/** Позначити всі слоти брудними (спільна зміна) + перерахувати хеші. */
function markAllDirty(s: CompareState): CompareSlot[] {
  const shared = sharedOf(s)
  return s.slots.map((slot) => ({
    ...slot,
    status: 'dirty',
    currentSpecHash: specHash(shared, slot),
  }))
}

/** Найкращі слоти в рядку метрики (для підсвітки). */
export function bestSlotIds(slots: CompareSlot[], key: string): Set<string> {
  const dir = METRIC_META[key]?.direction ?? 'max'
  let best: number | null = null
  for (const s of slots) {
    const v = s.result?.metrics[key]
    if (v === undefined || !Number.isFinite(v)) continue
    if (best === null || (dir === 'max' ? v > best : v < best)) best = v
  }
  const ids = new Set<string>()
  if (best === null) return ids
  for (const s of slots) {
    const v = s.result?.metrics[key]
    if (v !== undefined && v === best) ids.add(s.id)
  }
  return ids
}

/** Впорядкований union ключів метрик УСПІШНИХ слотів (не intersection — рев'ю A5). */
export function metricRowKeys(slots: CompareSlot[]): string[] {
  const seen: string[] = []
  for (const s of slots) {
    if (s.status !== 'done' || !s.result) continue
    for (const k of Object.keys(s.result.metrics)) if (!seen.includes(k)) seen.push(k)
  }
  return seen
}

const DEFAULT_ALGOS: Record<TaskType, string> = {
  classification: 'svm-classifier',
  regression: 'linear-regression',
  clustering: 'kmeans',
  'dim-reduction': 'pca',
}

export const useCompareStore = create<CompareState>((set, get) => ({
  datasetId: 'moons',
  datasetParams: {},
  datasetRandomState: 42,
  preprocessing: { scaler: 'standard', polynomialDegree: 1 },
  split: { testSize: 0.25, randomState: 42, stratify: true },
  featureX: 0,
  featureY: 1,
  useAllFeatures: false,
  task: 'classification',
  slots: [],
  runId: 0,
  initialized: false,

  initFor: (task, datasetId) => {
    const ds = datasetId ? getDataset(datasetId) : getDatasetsForTask(task)[0]
    if (!ds) return
    const shared: CompareShared = {
      datasetId: ds.id,
      datasetParams: defaultDatasetParamsFor(ds),
      datasetRandomState: 42,
      preprocessing: { scaler: 'standard', polynomialDegree: 1 },
      split: { testSize: 0.25, randomState: 42, stratify: true },
      featureX: 0,
      featureY: 1,
      useAllFeatures: false,
      task,
    }
    set({ ...shared, slots: [], initialized: true })
  },

  setShared: (partial) =>
    set((s) => {
      const next = { ...s, ...partial } as CompareState
      next.runId = s.runId + 1 // витіснити поточні ранни
      next.slots = markAllDirty(next)
      return next
    }),

  setDataset: (datasetId) => {
    const ds = getDataset(datasetId)
    const s = get()
    // Зміна task датасета → скидаємо несумісні слоти на дефолтний алго нового task (рев'ю A7).
    const newTask = ds.task.includes(s.task) ? s.task : ds.task[0]!
    set((st) => {
      const shared: CompareShared = {
        ...sharedOf(st),
        datasetId,
        datasetParams: defaultDatasetParamsFor(ds),
        featureX: 0,
        featureY: 1,
        useAllFeatures: false,
        task: newTask,
      }
      const slots =
        newTask === st.task
          ? st.slots.map((slot) => ({ ...slot, status: 'dirty' as const, currentSpecHash: specHash(shared, slot) }))
          : st.slots.map(() => makeSlot(shared, DEFAULT_ALGOS[newTask]))
      return { ...st, ...shared, slots, runId: st.runId + 1 }
    })
  },

  addSlot: (algorithmId) =>
    set((s) => {
      if (s.slots.length >= MAX_SLOTS) return s
      return { slots: [...s.slots, makeSlot(sharedOf(s), algorithmId)] }
    }),

  removeSlot: (id) => set((s) => ({ slots: s.slots.filter((x) => x.id !== id), runId: s.runId + 1 })),

  setSlotParams: (id, params) =>
    set((s) => {
      const shared = sharedOf(s)
      return {
        slots: s.slots.map((slot) =>
          slot.id === id
            ? { ...slot, params, status: 'dirty', currentSpecHash: specHash(shared, { ...slot, params }) }
            : slot,
        ),
      }
    }),

  setSlotAlgorithm: (id, algorithmId) =>
    set((s) => {
      const shared = sharedOf(s)
      return {
        slots: s.slots.map((slot) =>
          slot.id === id
            ? {
                ...slot,
                algorithmId,
                params: defaultParamsFor(getAlgorithm(algorithmId)),
                status: 'dirty',
                currentSpecHash: specHash(shared, {
                  ...slot,
                  algorithmId,
                  params: defaultParamsFor(getAlgorithm(algorithmId)),
                }),
              }
            : slot,
        ),
      }
    }),

  seedFromPlayground: (core) => {
    const algo = getAlgorithm(core.algorithmId)
    const shared: CompareShared = {
      datasetId: core.datasetId,
      datasetParams: core.datasetParams,
      datasetRandomState: core.datasetRandomState,
      preprocessing: core.preprocessing,
      split: core.split,
      featureX: core.featureX,
      featureY: core.featureY,
      useAllFeatures: core.useAllFeatures,
      task: algo.task,
    }
    const seedSlot: CompareSlot = {
      id: newId(),
      algorithmId: core.algorithmId,
      params: core.params,
      status: 'idle',
      currentSpecHash: '',
    }
    seedSlot.currentSpecHash = specHash(shared, seedSlot)
    set({ ...shared, slots: [seedSlot], runId: 0, initialized: true })
  },

  runSlot: async (id) => {
    await runOneSlot(get, set, id, get().runId)
  },

  runAllDirty: async () => {
    const runId = get().runId + 1 // нове покоління
    set({ runId })
    for (const slot of get().slots) {
      if (get().runId !== runId) return // витіснено новішим
      if (slot.status === 'done' || slot.status === 'running') continue
      await runOneSlot(get, set, slot.id, runId)
    }
  },
}))

type GetFn = () => CompareState
type SetFn = (partial: Partial<CompareState> | ((s: CompareState) => Partial<CompareState>)) => void

// Один ран слота з фіксованим runId; stale-результат (витіснений) не пишеться (рев'ю A3/A4).
async function runOneSlot(get: GetFn, set: SetFn, id: string, runId: number): Promise<void> {
  const s = get()
  const slot = s.slots.find((x) => x.id === id)
  if (!slot) return
  const shared = sharedOf(s)
  const hash = specHash(shared, slot)
  set((st) => ({ slots: st.slots.map((x) => (x.id === id ? { ...x, status: 'running' } : x)) }))
  try {
    const result = await engine.run(slotSpec(shared, slot))
    if (get().runId !== runId) return
    set((st) => ({
      slots: st.slots.map((x) =>
        x.id === id ? { ...x, status: 'done', result, lastRunSpecHash: hash, error: undefined } : x,
      ),
    }))
  } catch (e) {
    const err = e as RunError
    if (get().runId !== runId) return
    if (err?.code === 'cancelled') {
      set((st) => ({ slots: st.slots.map((x) => (x.id === id ? { ...x, status: 'idle' } : x)) }))
      return
    }
    set((st) => ({ slots: st.slots.map((x) => (x.id === id ? { ...x, status: 'error', error: err } : x)) }))
  }
}
