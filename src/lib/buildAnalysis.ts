// Побудова дескрипторів аналізу (Ф4) на боці JS: реєстр — джерело діапазонів/лог-шкали/
// типу значень; runner лишається генеричним і лише підставляє готові значення.

import type {
  AlgorithmSpec,
  AnalysisRequest,
  AnalysisScoring,
  IntParamSpec,
  NumberParamSpec,
  ParamSpec,
  TaskType,
} from '../registry/types'
import type { PlaygroundStateCore } from '../store/playgroundStore'

export type NumericParamSpec = NumberParamSpec | IntParamSpec
export type CurveKind = 'validation-curve' | 'learning-curve' | 'cv-scores'

const VALIDATION_POINTS = 8 // 8×5 фолдів = 40 фітів (у межах budget)
export const LEARNING_FRACTIONS = [0.1, 0.325, 0.55, 0.775, 1.0]
export const DEFAULT_CV_FOLDS = 5
const FITS_BUDGET = 40
const SAMPLES_BUDGET = 1500

// Параметри, чутливі до розміру навчального фолду (значення не може перевищувати train).
const FOLD_SIZE_SENSITIVE = new Set(['n_neighbors'])

function isNumeric(p: ParamSpec): p is NumericParamSpec {
  return (
    (p.kind === 'number' || p.kind === 'int') &&
    typeof (p as NumericParamSpec).min === 'number' &&
    typeof (p as NumericParamSpec).max === 'number'
  )
}

/** Свіпабельні параметри: числові з діапазоном. noneable-int (max_depth) — так (null не в grid). */
export function sweepableParams(algo: AlgorithmSpec): NumericParamSpec[] {
  return algo.params.filter(isNumeric)
}

export function defaultSweepParam(algo: AlgorithmSpec): string | null {
  const list = sweepableParams(algo)
  const primary = list.find((p) => p.tier === 'primary')
  return (primary ?? list[0])?.name ?? null
}

export function scoringFor(task: TaskType): AnalysisScoring {
  return task === 'regression' ? 'r2' : 'accuracy'
}

function minTrainFoldSize(nSamples: number, folds: number): number {
  return Math.floor((nSamples * (folds - 1)) / folds)
}

/** Значення свіпу: лог-геометрична (guard min>0) або лінійна сітка; int → round+unique. */
export function sweepValues(
  param: NumericParamSpec,
  opts: { count?: number; maxOverride?: number } = {},
): number[] {
  const count = opts.count ?? VALIDATION_POINTS
  const lo = param.min
  const hi = Math.max(lo, Math.min(param.max, opts.maxOverride ?? param.max))

  const isLog = param.kind === 'number' && param.logScale === true
  const raw: number[] = []
  if (isLog) {
    if (lo <= 0 || hi <= 0) {
      throw new Error(`logScale-параметр ${param.name} потребує min/max > 0`)
    }
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1)
      raw.push(lo * Math.pow(hi / lo, t))
    }
  } else {
    for (let i = 0; i < count; i++) {
      const t = count === 1 ? 0 : i / (count - 1)
      raw.push(lo + (hi - lo) * t)
    }
  }

  if (param.kind === 'int') {
    const uniq = Array.from(new Set(raw.map((v) => Math.round(v))))
      .filter((v) => v >= lo && v <= hi)
      .sort((a, b) => a - b)
    return uniq
  }
  return raw
}

/** Ціла сітка k для elbow: [min .. min(max, 10, nSamples−1)]. */
export function elbowValues(param: NumericParamSpec, nSamples: number): number[] {
  const lo = Math.max(1, param.min)
  const hi = Math.max(lo, Math.min(param.max, 10, nSamples - 1))
  const out: number[] = []
  for (let k = lo; k <= hi; k++) out.push(k)
  return out
}

export function estimatedFits(req: AnalysisRequest): number {
  switch (req.kind) {
    case 'validation-curve':
      return req.sweep.values.length * req.cv.folds
    case 'learning-curve':
      return req.trainFractions.length * req.cv.folds
    case 'cv-scores':
      return req.cv.folds
    case 'elbow':
      return req.sweep.values.length
  }
}

/** Auto-аналіз лише в межах budget (інакше — кнопка «Порахувати»). */
export function analysisAutoAllowed(
  algo: AlgorithmSpec,
  nSamples: number,
  req: AnalysisRequest,
): boolean {
  return (
    algo.cost !== 'slow' &&
    nSamples <= SAMPLES_BUDGET &&
    estimatedFits(req) <= FITS_BUDGET
  )
}

function nSamplesOf(state: PlaygroundStateCore): number {
  return Number(state.datasetParams.n_samples ?? 300)
}

/** Дескриптор кривої (supervised). param — лише для validation-curve. */
export function buildCurveRequest(
  state: PlaygroundStateCore,
  algo: AlgorithmSpec,
  kind: CurveKind,
  param?: string,
): AnalysisRequest | null {
  const scoring = scoringFor(algo.task)
  const cv = { folds: DEFAULT_CV_FOLDS }
  if (kind === 'learning-curve') {
    return { kind, scoring, cv, trainFractions: LEARNING_FRACTIONS }
  }
  if (kind === 'cv-scores') {
    return { kind, scoring, cv }
  }
  // validation-curve
  const list = sweepableParams(algo)
  const spec = list.find((p) => p.name === param) ?? list.find((p) => p.name === defaultSweepParam(algo))
  if (!spec) return null // немає свіпабельних параметрів
  const maxOverride = FOLD_SIZE_SENSITIVE.has(spec.name)
    ? minTrainFoldSize(nSamplesOf(state), cv.folds)
    : undefined
  const values = sweepValues(spec, { maxOverride })
  if (values.length === 0) return null
  return {
    kind,
    scoring,
    cv,
    sweep: { param: spec.name, values, valueKind: spec.kind === 'int' ? 'int' : 'number' },
  }
}

/** Дескриптор elbow (кластеризація за n_clusters). */
export function buildElbowRequest(
  state: PlaygroundStateCore,
  algo: AlgorithmSpec,
): AnalysisRequest | null {
  const spec = sweepableParams(algo).find((p) => p.name === 'n_clusters')
  if (!spec) return null
  const values = elbowValues(spec, nSamplesOf(state))
  if (values.length === 0) return null
  return { kind: 'elbow', sweep: { param: 'n_clusters', values, valueKind: 'int' } }
}

// ─── Canonical cache-key ────────────────────────────────────────────────
// Виключає значення свіп-параметра (крутіння свіп-слайдера лише рухає лінію, не рахує).

function roundStable(v: number): number {
  return Number.isFinite(v) ? Number(v.toPrecision(8)) : 0
}

function canonicalize(x: unknown): unknown {
  if (typeof x === 'number') return roundStable(x)
  if (Array.isArray(x)) return x.map(canonicalize)
  if (x && typeof x === 'object') {
    const out: Record<string, unknown> = {}
    for (const k of Object.keys(x as Record<string, unknown>).sort()) {
      out[k] = canonicalize((x as Record<string, unknown>)[k])
    }
    return out
  }
  return x
}

export function analysisCacheKey(
  state: PlaygroundStateCore,
  algo: AlgorithmSpec,
  req: AnalysisRequest,
): string {
  const paramsWithoutSweep = { ...state.params }
  if ('sweep' in req) delete paramsWithoutSweep[req.sweep.param]
  return JSON.stringify(
    canonicalize({
      schema: 1,
      datasetId: state.datasetId,
      datasetParams: state.datasetParams,
      datasetRandomState: state.datasetRandomState,
      preprocessing: state.preprocessing,
      split: state.split, // сід CV-splitter
      featureX: state.featureX,
      featureY: state.featureY,
      useAllFeatures: state.useAllFeatures,
      algoId: algo.id,
      task: algo.task,
      params: paramsWithoutSweep,
      analysis: req,
    }),
  )
}
