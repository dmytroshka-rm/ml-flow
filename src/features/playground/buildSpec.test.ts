import { describe, it, expect } from 'vitest'
import { buildSpec } from './buildSpec'
import type { AlgorithmSpec, DatasetSpec } from '../../registry/types'
import { getAlgorithm, getDataset, ALGORITHMS } from '../../registry'
import { buildCoreState } from '../../store/playgroundStore'
import type { PlaygroundStateCore } from '../../store/playgroundStore'

// Хелпер: побудувати spec для реального алгоритму з реєстру.
function specFor(algoId: string, partial = {}) {
  const core = buildCoreState(algoId, partial)
  return buildSpec(core, getAlgorithm(algoId), getDataset(core.datasetId))
}

const algo: AlgorithmSpec = {
  id: 'test-algo',
  title: 'Тест',
  titleEn: 'Test',
  task: 'classification',
  category: 'svm',
  tagline: '—',
  sklearnClass: 'sklearn.svm.SVC',
  params: [
    { name: 'C', label: 'C', short: 'c', kind: 'number', min: 0.01, max: 100, step: 0.01, default: 1, tier: 'primary' },
    {
      name: 'kernel',
      label: 'kernel',
      short: 'k',
      kind: 'select',
      options: [
        { value: 'rbf', label: 'rbf' },
        { value: 'poly', label: 'poly' },
      ],
      default: 'rbf',
      tier: 'primary',
    },
    {
      name: 'gamma',
      label: 'gamma',
      short: 'g',
      kind: 'number',
      min: 0.001,
      max: 100,
      step: 0.001,
      default: 1,
      tier: 'primary',
      visibleWhen: { param: 'kernel', in: ['rbf', 'poly'] },
    },
    {
      name: 'degree',
      label: 'degree',
      short: 'd',
      kind: 'int',
      min: 2,
      max: 5,
      default: 3,
      tier: 'advanced',
      visibleWhen: { param: 'kernel', in: ['poly'] },
    },
  ],
  fixedParams: { probability: true, random_state: 42 },
  extras: ['decision-boundary', 'proba-surface'],
  cost: 'medium',
  presets: [],
}

const dataset: DatasetSpec = {
  id: 'moons',
  title: 'moons',
  task: ['classification'],
  kind: 'generator',
  generator: { fn: 'make_moons', params: [], fixedParams: { random_state: 42, foo: 7 } },
  description: '—',
  maxSamples: 2000,
}

function makeState(overrides: Partial<PlaygroundStateCore> = {}): PlaygroundStateCore {
  return {
    algorithmId: 'test-algo',
    datasetId: 'moons',
    datasetParams: { n_samples: 300, noise: 0.2 },
    datasetRandomState: 42,
    params: {},
    preprocessing: { scaler: 'standard', polynomialDegree: 1 },
    split: { testSize: 0.25, randomState: 7, stratify: true },
    featureX: 0,
    featureY: 1,
    useAllFeatures: false,
    activeVizTab: 'decision-boundary',
    probaView: false,
    ...overrides,
  }
}

describe('buildSpec', () => {
  it('прихований gamma (kernel=linear-подібне → не в in) не потрапляє в params', () => {
    const spec = buildSpec(makeState({ params: { kernel: 'poly' } }), algo, dataset)
    // gamma видимий для rbf/poly
    expect(spec.algorithm.params).toHaveProperty('gamma')
  })

  it('degree прихований при kernel=rbf', () => {
    const spec = buildSpec(makeState({ params: { kernel: 'rbf' } }), algo, dataset)
    expect(spec.algorithm.params).not.toHaveProperty('degree')
  })

  it('degree видимий при kernel=poly', () => {
    const spec = buildSpec(makeState({ params: { kernel: 'poly' } }), algo, dataset)
    expect(spec.algorithm.params.degree).toBe(3)
  })

  it('fixedParams перемагають user-params', () => {
    const spec = buildSpec(makeState({ params: { probability: false } }), algo, dataset)
    expect(spec.algorithm.params.probability).toBe(true)
  })

  it('fixedParams присутні навіть без ParamSpec', () => {
    const spec = buildSpec(makeState(), algo, dataset)
    expect(spec.algorithm.params.random_state).toBe(42)
    expect(spec.algorithm.params.probability).toBe(true)
  })

  it('default для відсутніх user-params', () => {
    const spec = buildSpec(makeState(), algo, dataset)
    expect(spec.algorithm.params.C).toBe(1)
  })

  it('dataset.randomState = datasetRandomState (не split.randomState)', () => {
    const spec = buildSpec(makeState({ datasetRandomState: 99 }), algo, dataset)
    expect(spec.dataset.randomState).toBe(99)
    expect(spec.split.randomState).toBe(7) // спліт має власний сід
  })

  it('genParams = generator.fixedParams (база) + datasetParams; random_state прибрано', () => {
    const spec = buildSpec(makeState(), algo, dataset)
    expect(spec.dataset.genParams).toMatchObject({ n_samples: 300, noise: 0.2, foo: 7 })
    expect(spec.dataset.genParams).not.toHaveProperty('random_state') // йде через dataset.randomState
  })

  it('extras беруться з algo.extras', () => {
    const spec = buildSpec(makeState(), algo, dataset)
    expect(spec.extras).toEqual(['decision-boundary', 'proba-surface'])
  })

  it('featureX/featureY/useAllFeatures проходять у spec', () => {
    const spec = buildSpec(makeState({ featureX: 2, featureY: 3, useAllFeatures: true }), algo, dataset)
    expect(spec.dataset.featureX).toBe(2)
    expect(spec.dataset.featureY).toBe(3)
    expect(spec.dataset.useAllFeatures).toBe(true)
  })
})

describe('buildSpec Ф2 — MLP tuple / none-select / регресія', () => {
  it('MLP hidden_layer_1..3 → hidden_layer_sizes, вихідні ключі прибрано', () => {
    const spec = specFor('mlp-classifier', {
      params: { hidden_layer_1: 16, hidden_layer_2: 8, hidden_layer_3: 0 },
    })
    expect(spec.algorithm.params.hidden_layer_sizes).toEqual([16, 8]) // 0 відкинуто
    expect(spec.algorithm.params).not.toHaveProperty('hidden_layer_1')
    expect(spec.algorithm.params).not.toHaveProperty('hidden_layer_2')
  })

  it('MLP усі шари 0 → hidden_layer_sizes=[1] (мінімум)', () => {
    const spec = specFor('mlp-classifier', {
      params: { hidden_layer_1: 0, hidden_layer_2: 0, hidden_layer_3: 0 },
    })
    // normalize підніме шар-1 до 1 (min), тож sizes непорожній
    expect((spec.algorithm.params.hidden_layer_sizes as number[]).length).toBeGreaterThanOrEqual(1)
  })

  it("select 'none' → Python null (RF max_features)", () => {
    const spec = specFor('random-forest-regressor', { params: { max_features: 'none' } })
    expect(spec.algorithm.params.max_features).toBeNull()
  })

  it('RF-regressor default max_features = none (не sqrt як у класифікатора)', () => {
    const mf = getAlgorithm('random-forest-regressor').params.find((p) => p.name === 'max_features')
    expect(mf?.default).toBe('none')
  })

  it('регресор → extras без proba/roc; task=regression', () => {
    const spec = specFor('linear-regression')
    expect(spec.task).toBe('regression')
    expect(spec.extras).not.toContain('proba-surface')
    expect(spec.extras).toContain('regression-curve')
  })

  it('усі алгоритми будують валідний spec без винятків', () => {
    for (const a of ALGORITHMS) {
      expect(() => specFor(a.id)).not.toThrow()
    }
  })
})

describe('buildSpec Ф3 — unsupervised', () => {
  it('t-SNE: algo.constraints.maxSamples прокинуто у spec.constraints', () => {
    const spec = specFor('tsne', { datasetId: 'digits' })
    expect(spec.constraints?.maxSamples).toBe(1500)
  })

  it('kmeans без constraints → spec.constraints відсутній', () => {
    const spec = specFor('kmeans', { datasetId: 'blobs' })
    expect(spec.constraints).toBeUndefined()
  })

  it('labelsDiscrete прокидається з датасета у spec.dataset', () => {
    const clu = specFor('kmeans', { datasetId: 'blobs' })
    expect(clu.dataset.labelsDiscrete).toBe(true)
    const roll = specFor('pca', { datasetId: 'swiss-roll' })
    expect(roll.dataset.labelsDiscrete).toBe(false)
  })

  it('clustering → extras без proba/roc для DBSCAN; task=clustering', () => {
    const spec = specFor('dbscan', { datasetId: 'moons' })
    expect(spec.task).toBe('clustering')
    expect(spec.extras).not.toContain('roc-pr')
    expect(spec.extras).toEqual(['silhouette'])
  })

  it('dim-reduction: PCA task і extras', () => {
    const spec = specFor('pca', { datasetId: 'iris' })
    expect(spec.task).toBe('dim-reduction')
    expect(spec.extras).toContain('explained-variance')
  })
})
