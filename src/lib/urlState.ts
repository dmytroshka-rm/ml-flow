import { useEffect, useRef } from 'react'
import type { AlgorithmSpec, DatasetSpec, ParamSpec } from '../registry/types'
import { getAlgorithm, getDataset, getDatasetsForTask, getPreset } from '../registry'
import { usePlaygroundStore } from '../store/playgroundStore'
import type { PlaygroundStateCore, PlaygroundStatePatch } from '../store/playgroundStore'
import { debounce } from './debounce'

// Namespaced-ключі проти колізій між просторами (алгоритм/датасет/препроцесинг/спліт).
// Reserved: d, ds, fx, fy, all, viz; префікси: d.<p>, a.<p>, pre.<p>, split.<p>.

function defaultDatasetIdFor(algo: AlgorithmSpec): string {
  return getDatasetsForTask(algo.task)[0]?.id ?? 'moons'
}

function isVisible(spec: ParamSpec, params: Record<string, unknown>): boolean {
  if (!spec.visibleWhen) return true
  const v = params[spec.visibleWhen.param]
  return spec.visibleWhen.in.includes(v as string | number | boolean)
}

function paramToString(v: unknown): string {
  if (typeof v === 'boolean') return v ? '1' : '0'
  return String(v)
}

/** Пише лише ДІФ від дефолтів; приховані (visibleWhen) algo-params не серіалізуються. */
export function encodeState(core: PlaygroundStateCore): string {
  const algo = getAlgorithm(core.algorithmId)
  const dataset = getDataset(core.datasetId)
  const p = new URLSearchParams()

  if (core.datasetId !== defaultDatasetIdFor(algo)) p.set('d', core.datasetId)
  for (const gp of dataset.generator?.params ?? []) {
    const val = core.datasetParams[gp.name]
    if (val !== undefined && val !== gp.default) p.set(`d.${gp.name}`, String(val))
  }
  if (core.datasetRandomState !== 42) p.set('ds', String(core.datasetRandomState))

  for (const ap of algo.params) {
    if (!isVisible(ap, core.params)) continue
    const val = core.params[ap.name]
    if (val !== undefined && val !== ap.default) p.set(`a.${ap.name}`, paramToString(val))
  }

  if (core.preprocessing.scaler !== 'standard') p.set('pre.scaler', core.preprocessing.scaler)
  if (core.preprocessing.polynomialDegree !== 1)
    p.set('pre.degree', String(core.preprocessing.polynomialDegree))

  if (core.split.testSize !== 0.25) p.set('split.testSize', String(core.split.testSize))
  if (core.split.randomState !== 42) p.set('split.seed', String(core.split.randomState))
  if (core.split.stratify !== true) p.set('split.stratify', '0')

  if (core.featureX !== 0) p.set('fx', String(core.featureX))
  if (core.featureY !== 1) p.set('fy', String(core.featureY))
  if (core.useAllFeatures) p.set('all', '1')
  if (core.activeVizTab !== 'decision-boundary') p.set('viz', core.activeVizTab)

  return p.toString()
}

function num(p: URLSearchParams, key: string): number | undefined {
  const raw = p.get(key)
  if (raw === null) return undefined
  const n = Number(raw)
  return Number.isFinite(n) ? n : undefined
}

/**
 * TOTAL function (I4): будь-який невалідний вхід → ігнор/дефолт. Ніколи не кидає.
 * Повертає partial core; фінальна коректність — за normalize (у buildCoreState/applyState).
 */
export function decodeState(
  search: string,
  algorithmId: string,
): Partial<PlaygroundStateCore> {
  const algo = getAlgorithm(algorithmId)
  const p = new URLSearchParams(search)
  const out: Partial<PlaygroundStateCore> = {}

  const dRaw = p.get('d')
  // Реєстрові + рантайм-CSV (та ж сесія). Після reload CSV зникає → фолбек на дефолт.
  const known = getDatasetsForTask(algo.task).some((d) => d.id === dRaw)
  const datasetId = dRaw && known ? dRaw : defaultDatasetIdFor(algo)
  out.datasetId = datasetId
  const dataset: DatasetSpec = getDataset(datasetId)

  const datasetParams: Record<string, number> = {}
  for (const gp of dataset.generator?.params ?? []) {
    const v = num(p, `d.${gp.name}`)
    if (v !== undefined) datasetParams[gp.name] = v
  }
  if (Object.keys(datasetParams).length) out.datasetParams = datasetParams

  const ds = num(p, 'ds')
  if (ds !== undefined) out.datasetRandomState = ds

  const params: Record<string, unknown> = {}
  for (const ap of algo.params) {
    const raw = p.get(`a.${ap.name}`)
    if (raw === null) continue
    if (ap.kind === 'number' || ap.kind === 'int') {
      const n = Number(raw)
      if (Number.isFinite(n)) params[ap.name] = n
    } else if (ap.kind === 'bool') {
      params[ap.name] = raw === '1' || raw === 'true'
    } else {
      params[ap.name] = raw // select — normalize відкине невалідне
    }
  }
  if (Object.keys(params).length) out.params = params

  const scaler = p.get('pre.scaler')
  const degree = num(p, 'pre.degree')
  if (scaler !== null || degree !== undefined) {
    out.preprocessing = {
      scaler: (scaler as PlaygroundStateCore['preprocessing']['scaler']) ?? 'standard',
      polynomialDegree: degree ?? 1,
    }
  }

  const testSize = num(p, 'split.testSize')
  const seed = num(p, 'split.seed')
  const stratifyRaw = p.get('split.stratify')
  if (testSize !== undefined || seed !== undefined || stratifyRaw !== null) {
    out.split = {
      testSize: testSize ?? 0.25,
      randomState: seed ?? 42,
      stratify: stratifyRaw === null ? true : stratifyRaw !== '0',
    }
  }

  const fx = num(p, 'fx')
  const fy = num(p, 'fy')
  if (fx !== undefined) out.featureX = fx
  if (fy !== undefined) out.featureY = fy
  if (p.get('all') === '1') out.useAllFeatures = true
  const viz = p.get('viz')
  if (viz !== null) out.activeVizTab = viz

  return out
}

/**
 * Порядок ініціалізації (Ф4): defaults(algo) → preset (якщо валідний) → явний стан із URL.
 * Пресет — база; явні query-параметри перемагають. encodeState ніколи не пише `preset`,
 * тож на першому write він природно «спожитий» (зникає з URL).
 */
export function resolveInitPatch(
  search: string,
  algorithmId: string,
): PlaygroundStatePatch {
  const sp = new URLSearchParams(search)
  const decoded = decodeState(search, algorithmId)

  const presetId = sp.get('preset')
  const preset = presetId ? getPreset(presetId) : undefined
  if (!preset || preset.algorithmId !== algorithmId) return decoded

  // decoded.datasetId завжди заповнений (дефолт) — не даємо йому затерти пресетний,
  // якщо в URL не було явного `d`.
  const decodedFinal: Partial<PlaygroundStateCore> = { ...decoded }
  if (!sp.has('d')) delete decodedFinal.datasetId

  const p = preset.state
  return {
    ...p,
    ...decodedFinal,
    datasetParams: { ...(p.datasetParams ?? {}), ...(decodedFinal.datasetParams ?? {}) },
    params: { ...(p.params ?? {}), ...(decodedFinal.params ?? {}) },
    preprocessing: { ...(p.preprocessing ?? {}), ...(decodedFinal.preprocessing ?? {}) },
    split: { ...(p.split ?? {}), ...(decodedFinal.split ?? {}) },
  }
}

/**
 * Синхронізація стан ↔ URL. Read на mount + зміну algoId; write replaceState debounce 300мс.
 * isApplyingUrl-прапорець проти петлі read→write→read.
 */
export function useUrlSync(algorithmId: string) {
  const isApplyingUrl = useRef(false)

  // READ: на монтуванні і при зміні алгоритму — defaults → preset → явний URL-стан.
  useEffect(() => {
    isApplyingUrl.current = true
    const patch = resolveInitPatch(window.location.search, algorithmId)
    usePlaygroundStore.getState().initFor(algorithmId, patch)
    // Дозволяємо запис лише після того, як стан устоявся.
    const t = setTimeout(() => {
      isApplyingUrl.current = false
    }, 0)
    return () => clearTimeout(t)
  }, [algorithmId])

  // WRITE: підписка на зміни core → encode → replaceState (debounce).
  useEffect(() => {
    const write = debounce((core: PlaygroundStateCore) => {
      const qs = encodeState(core)
      const url = qs ? `${window.location.pathname}?${qs}` : window.location.pathname
      window.history.replaceState(null, '', url)
    }, 300)

    const unsub = usePlaygroundStore.subscribe((s) => {
      if (isApplyingUrl.current) return
      write(s)
    })
    return () => {
      write.cancel()
      unsub()
    }
  }, [algorithmId])
}
