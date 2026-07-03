import type { AlgorithmSpec, DatasetSpec } from '../registry/types'
import { coerceParamValue } from '../registry/validate'
import type { PlaygroundStateCore } from '../store/playgroundStore'

export const MAX_POLY_FEATURES = 1000

/** Біноміальний коефіцієнт (малі значення, цілочисельний). */
function comb(n: number, k: number): number {
  if (k < 0 || k > n) return 0
  k = Math.min(k, n - k)
  let r = 1
  for (let i = 0; i < k; i++) r = (r * (n - i)) / (i + 1)
  return Math.round(r)
}

/**
 * Максимальний степінь полінома, за якого оцінка вихідних ознак ≤ MAX_POLY_FEATURES.
 * Той самий поріг, що й hard-guard у runner (DRY). Використовується і в normalize, і в UI (degree.max).
 */
export function maxPolyDegree(nInputFeatures: number, cap = 10): number {
  for (let d = cap; d >= 1; d--) {
    if (comb(nInputFeatures + d, d) - 1 <= MAX_POLY_FEATURES) return d
  }
  return 1
}

/** Кількість ознак датасета — зі СТАНУ (datasetParams.n_features), не з результату (#19). */
export function nFeaturesOf(
  dataset: DatasetSpec,
  datasetParams: Record<string, number>,
): number {
  const hasNF = dataset.generator?.params.some((p) => p.name === 'n_features')
  if (hasNF) return Number(datasetParams.n_features ?? dataset.nFeatures ?? 2)
  // builtin/фіксовані генератори (moons/circles/blobs/sine): беремо оголошену розмірність, інакше 2.
  return dataset.nFeatures ?? 2
}

export function defaultParamsFor(algo: AlgorithmSpec): Record<string, unknown> {
  const out: Record<string, unknown> = {}
  for (const p of algo.params) out[p.name] = p.default
  return out
}

export function defaultDatasetParamsFor(dataset: DatasetSpec): Record<string, number> {
  const out: Record<string, number> = {}
  for (const p of dataset.generator?.params ?? []) out[p.name] = Number(p.default)
  return out
}

/**
 * I3 — ЄДИНИЙ гейт коректності стану. Чиста функція.
 * Викликається після decode з URL, зміни algoId/датасета, застосування пресета.
 * Гарантує узгодженість params/datasetParams/фіч/препроцесингу з реєстром і крос-обмеженнями.
 */
export function normalizePlaygroundState(
  state: PlaygroundStateCore,
  algo: AlgorithmSpec,
  dataset: DatasetSpec,
): PlaygroundStateCore {
  // 1. Алгоритм-параметри: лишаємо тільки відомі, коерсимо в діапазон/опції.
  const params: Record<string, unknown> = {}
  for (const p of algo.params) {
    params[p.name] = coerceParamValue(p, state.params[p.name] ?? p.default)
  }

  // 2. Датасет-параметри: лишаємо тільки відомі, коерсимо.
  const datasetParams: Record<string, number> = {}
  for (const p of dataset.generator?.params ?? []) {
    const v = coerceParamValue(p, state.datasetParams[p.name] ?? p.default)
    datasetParams[p.name] = Number(v)
  }

  // 3. Динамічні крос-обмеження генератора (I3-таблиця).
  const genFn = dataset.generator?.fn
  if (genFn === 'make_classification') {
    const nf = datasetParams.n_features ?? 5
    if ((datasetParams.n_informative ?? 3) > nf) datasetParams.n_informative = nf
    const ni = datasetParams.n_informative ?? 3
    const maxClasses = 2 ** ni
    if ((datasetParams.n_classes ?? 2) > maxClasses) {
      const need = Math.ceil(Math.log2(datasetParams.n_classes ?? 2))
      if (need <= nf) datasetParams.n_informative = need
      else datasetParams.n_classes = 2 ** nf
    }
  } else if (genFn === 'make_regression') {
    const nf = datasetParams.n_features ?? 1
    if ((datasetParams.n_informative ?? 1) > nf) datasetParams.n_informative = nf
  }

  // 4. Кількість ознак і вибір пари/ознаки (task-aware, J8/K7).
  const nFeatures = nFeaturesOf(dataset, datasetParams)
  const featureX = clampIndex(state.featureX, nFeatures)
  let featureY = clampIndex(state.featureY, nFeatures)
  if (featureX === featureY) featureY = (featureX + 1) % nFeatures
  const isDimReduction = algo.task === 'dim-reduction'
  const isUnsup = isDimReduction || algo.task === 'clustering'
  // dim-reduction — завжди всі ознаки (проєкція); regression — 1 ознака (>1); classification/clustering — пара (>2).
  let useAllFeatures: boolean
  if (isDimReduction) {
    useAllFeatures = true
  } else {
    const allThreshold = algo.task === 'regression' ? 1 : 2
    useAllFeatures = nFeatures > allThreshold ? state.useAllFeatures : false
  }

  // perplexity-кламп t-SNE (1.7): за наявністю параметра, не за algo_id. Best-effort (runner hard-guardить builtin).
  if ('perplexity' in params && datasetParams.n_samples) {
    const nSamples = Number(datasetParams.n_samples)
    if (Number(params.perplexity) > nSamples - 1) params.perplexity = Math.max(2, nSamples - 1)
  }

  // 5. Препроцесинг: коерс scaler + кламп degree (poly-guard). Unsupervised: poly вимкнено (K2).
  const scaler = ['none', 'standard', 'minmax', 'robust'].includes(state.preprocessing.scaler)
    ? state.preprocessing.scaler
    : 'standard'
  const polyInput = useAllFeatures ? nFeatures : 2
  const maxDeg = maxPolyDegree(polyInput)
  const polynomialDegree = isUnsup
    ? 1
    : Math.min(Math.max(1, Math.round(state.preprocessing.polynomialDegree)), maxDeg)

  // 6. KNN: n_neighbors ≤ розмір train.
  if ('n_neighbors' in params) {
    const nSamples = datasetParams.n_samples ?? 300
    const nTrain = Math.max(1, Math.round(nSamples * (1 - state.split.testSize)))
    if (Number(params.n_neighbors) > nTrain) params.n_neighbors = nTrain
  }

  // 7. Split: кламп testSize у розумний діапазон.
  const testSize = Math.min(0.5, Math.max(0.05, state.split.testSize))

  return {
    ...state,
    params,
    datasetParams,
    featureX,
    featureY,
    useAllFeatures,
    preprocessing: { scaler, polynomialDegree },
    split: { ...state.split, testSize },
  }
}

function clampIndex(v: number, n: number): number {
  const i = Math.round(v)
  if (!Number.isFinite(i) || i < 0) return 0
  return Math.min(i, n - 1)
}
