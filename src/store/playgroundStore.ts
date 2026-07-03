import { create } from 'zustand'
import type {
  RunResult,
  RunError,
  PreprocessingState,
  SplitState,
} from '../registry/types'
import { getAlgorithm, getDataset, getDatasetsForTask } from '../registry'
import {
  normalizePlaygroundState,
  defaultParamsFor,
  defaultDatasetParamsFor,
} from '../lib/normalize'

// Серіалізовний/нормалізовний «кістяк» стану (без результату/помилки/actions).
export interface PlaygroundStateCore {
  // Дзеркало роуту :algoId. Не редагувати напряму — джерело правди роут; синхронізується сторінкою.
  algorithmId: string
  datasetId: string
  datasetParams: Record<string, number>
  datasetRandomState: number
  params: Record<string, unknown>
  preprocessing: PreprocessingState
  split: SplitState
  featureX: number
  featureY: number
  useAllFeatures: boolean
  activeVizTab: string
  probaView: boolean
}

// Ф4: UI-стан вкладки «Криві» — не серіалізується (не в URL, не в пресетах).
export type CurveKind = 'validation-curve' | 'learning-curve' | 'cv-scores'

export interface PlaygroundState extends PlaygroundStateCore {
  autoTrain: boolean
  lastResult: RunResult | null
  lastError: RunError | null
  activeCurveKind: CurveKind
  activeSweepParam: string | null
}

// Вхід для білдера/initFor: preprocessing/split можуть бути частковими (як у PresetSpec.state).
export type PlaygroundStatePatch = Omit<
  Partial<PlaygroundStateCore>,
  'preprocessing' | 'split'
> & {
  preprocessing?: Partial<PreprocessingState>
  split?: Partial<SplitState>
}

interface PlaygroundActions {
  /** Ініціалізація стану під алгоритм (роут/URL/пресет): defaults(algo) + partial → normalize. */
  initFor: (algorithmId: string, partial?: PlaygroundStatePatch) => void
  /** Єдина точка інкрементальної мутації: merge → normalize. */
  applyState: (partial: Partial<PlaygroundStateCore>) => void
  setParam: (name: string, value: unknown) => void
  setDatasetParam: (name: string, value: number) => void
  setDataset: (datasetId: string) => void
  setPreprocessing: (partial: Partial<PreprocessingState>) => void
  setSplit: (partial: Partial<SplitState>) => void
  resetParams: () => void
  setActiveVizTab: (tab: string) => void
  setActiveCurveKind: (k: CurveKind) => void
  setActiveSweepParam: (p: string | null) => void
  setProbaView: (v: boolean) => void
  setAutoTrain: (v: boolean) => void
  setResult: (r: RunResult) => void
  setError: (e: RunError | null) => void
}

function datasetCompatible(datasetId: string, task: string): boolean {
  return getDataset(datasetId).task.includes(task as never)
}

/**
 * Єдиний білдер валідного стану. Використовується для: старт стору, зміна algoId,
 * decode з URL, застосування пресета. Завжди завершується normalize (I3/I4).
 */
export function buildCoreState(
  algorithmId: string,
  partial: PlaygroundStatePatch = {},
): PlaygroundStateCore {
  const algo = getAlgorithm(algorithmId)
  const datasetId =
    partial.datasetId && datasetCompatible(partial.datasetId, algo.task)
      ? partial.datasetId
      : (getDatasetsForTask(algo.task)[0]?.id ?? partial.datasetId ?? 'moons')
  const dataset = getDataset(datasetId)

  const base: PlaygroundStateCore = {
    algorithmId,
    datasetId,
    datasetParams: defaultDatasetParamsFor(dataset),
    datasetRandomState: 42,
    params: defaultParamsFor(algo),
    preprocessing: { scaler: 'standard', polynomialDegree: 1 },
    split: { testSize: 0.25, randomState: 42, stratify: true },
    featureX: 0,
    featureY: 1,
    useAllFeatures: false,
    activeVizTab: 'decision-boundary',
    probaView: false,
  }

  const merged: PlaygroundStateCore = {
    ...base,
    ...partial,
    algorithmId,
    datasetId,
    datasetParams: { ...base.datasetParams, ...(partial.datasetParams ?? {}) },
    params: { ...base.params, ...(partial.params ?? {}) },
    preprocessing: { ...base.preprocessing, ...(partial.preprocessing ?? {}) },
    split: { ...base.split, ...(partial.split ?? {}) },
  }

  return normalizePlaygroundState(merged, algo, dataset)
}

const initialCore = buildCoreState('logistic-regression')

export const usePlaygroundStore = create<PlaygroundState & PlaygroundActions>((set, get) => ({
  ...initialCore,
  autoTrain: true,
  lastResult: null,
  lastError: null,
  activeCurveKind: 'validation-curve',
  activeSweepParam: null,

  initFor: (algorithmId, partial) => set(buildCoreState(algorithmId, partial)),

  applyState: (partial) =>
    set((s) => {
      const merged: PlaygroundStateCore = { ...s, ...partial }
      const algo = getAlgorithm(merged.algorithmId)
      const dataset = getDataset(merged.datasetId)
      return normalizePlaygroundState(merged, algo, dataset)
    }),

  setParam: (name, value) => get().applyState({ params: { ...get().params, [name]: value } }),

  setDatasetParam: (name, value) =>
    get().applyState({ datasetParams: { ...get().datasetParams, [name]: Number(value) } }),

  setDataset: (datasetId) => {
    const dataset = getDataset(datasetId)
    get().applyState({
      datasetId,
      datasetParams: defaultDatasetParamsFor(dataset),
      featureX: 0,
      featureY: 1,
      useAllFeatures: false,
    })
  },

  setPreprocessing: (partial) =>
    get().applyState({ preprocessing: { ...get().preprocessing, ...partial } }),

  setSplit: (partial) => get().applyState({ split: { ...get().split, ...partial } }),

  resetParams: () => {
    const algo = getAlgorithm(get().algorithmId)
    const dataset = getDataset(get().datasetId)
    get().applyState({
      params: defaultParamsFor(algo),
      datasetParams: defaultDatasetParamsFor(dataset),
    })
  },

  setActiveVizTab: (activeVizTab) => set({ activeVizTab }),
  setActiveCurveKind: (activeCurveKind) => set({ activeCurveKind }),
  setActiveSweepParam: (activeSweepParam) => set({ activeSweepParam }),
  setProbaView: (probaView) => set({ probaView }),
  setAutoTrain: (autoTrain) => set({ autoTrain }),
  setResult: (lastResult) => set({ lastResult, lastError: null }),
  setError: (lastError) => set({ lastError }),
}))
