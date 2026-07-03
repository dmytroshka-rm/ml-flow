import type { AlgorithmSpec, DatasetSpec, ExperimentSpec } from '../../registry/types'
import type { PlaygroundStateCore } from '../../store/playgroundStore'
import { nFeaturesOf } from '../../lib/normalize'

const layerNo = (k: string): number => Number(k.match(/^hidden_layer_(\d+)$/)?.[1] ?? 0)

export function buildSpec(
  state: PlaygroundStateCore,
  algo: AlgorithmSpec,
  dataset: DatasetSpec,
): ExperimentSpec {
  // 1. defaults → 2. user values → 3. fixedParams (завжди перемагають)
  const withDefaults: Record<string, unknown> = {}
  for (const p of algo.params) withDefaults[p.name] = p.default

  const merged = { ...withDefaults, ...state.params, ...(algo.fixedParams ?? {}) }

  // Фільтруємо приховані параметри (visibleWhen не виконано) — вони не йдуть у sklearn.
  const filteredParams: Record<string, unknown> = {}
  for (const paramSpec of algo.params) {
    if (paramSpec.visibleWhen) {
      const controlVal = merged[paramSpec.visibleWhen.param]
      if (!paramSpec.visibleWhen.in.includes(controlVal as string | number | boolean))
        continue
    }
    const hasValue = Object.prototype.hasOwnProperty.call(merged, paramSpec.name)
    filteredParams[paramSpec.name] = hasValue ? merged[paramSpec.name] : paramSpec.default
  }
  // НЕ прибирати як «дублювання»: цикл вище йде лише по algo.params, а fixedParams
  // (solver, random_state, probability) не є ParamSpec — без цього рядка вони випадуть із kwargs.
  Object.assign(filteredParams, algo.fixedParams ?? {})

  // MLP: hidden_layer_1..3 → hidden_layer_sizes (генерично, ЧИСЛОВЕ сортування). J3.
  const hidden = Object.keys(filteredParams)
    .filter((k) => /^hidden_layer_\d+$/.test(k))
    .sort((a, b) => layerNo(a) - layerNo(b))
  if (hidden.length > 0) {
    const sizes = hidden.map((k) => Number(filteredParams[k])).filter((n) => n > 0)
    filteredParams.hidden_layer_sizes = sizes.length > 0 ? sizes : [1]
    for (const k of hidden) delete filteredParams[k]
  }

  // select-значення 'none' → Python None (напр. max_features). noneable-int→null уже коерситься окремо.
  for (const k of Object.keys(filteredParams)) {
    if (filteredParams[k] === 'none') filteredParams[k] = null
  }

  // Локалізовані базові імена ознак для extras (J8.5) — лише коли датасет їх має.
  const localized = dataset.featureNamesUk
  let featureNamesBase: string[] | undefined
  if (localized) {
    const nameOf = (i: number) => localized[i] ?? `x${i}`
    if (state.useAllFeatures) {
      featureNamesBase = Array.from({ length: nFeaturesOf(dataset, state.datasetParams) }, (_, i) =>
        nameOf(i),
      )
    } else if (algo.task === 'regression') {
      featureNamesBase = [nameOf(state.featureX)]
    } else {
      featureNamesBase = [nameOf(state.featureX), nameOf(state.featureY)]
    }
  }

  // genParams: fixedParams генератора — БАЗА, datasetParams користувача перекривають.
  // random_state НЕ кладемо сюди — runner інжектує його з dataset.randomState (єдине джерело, I2).
  const genParams: Record<string, number | string | boolean> = {
    ...(dataset.generator?.fixedParams as Record<string, number | string | boolean> | undefined),
    ...state.datasetParams,
  }
  delete genParams.random_state

  return {
    task: algo.task,
    dataset: {
      id: dataset.id,
      kind: dataset.kind,
      fn: dataset.generator?.fn,
      loader: dataset.loader,
      token: dataset.csvToken, // лише для kind:'csv'
      genParams,
      featureX: state.featureX,
      featureY: state.featureY,
      useAllFeatures: state.useAllFeatures,
      randomState: state.datasetRandomState,
      featureNamesBase,
      labelsDiscrete: dataset.labelsDiscrete,
    },
    preprocessing: {
      scaler: state.preprocessing.scaler,
      polynomialDegree: state.preprocessing.polynomialDegree,
    },
    split: state.split,
    algorithm: {
      id: algo.id,
      sklearnClass: algo.sklearnClass,
      params: filteredParams,
    },
    extras: algo.extras ?? [],
    ...(algo.constraints ? { constraints: algo.constraints } : {}),
  }
}
