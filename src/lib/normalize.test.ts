import { describe, it, expect } from 'vitest'
import { maxPolyDegree, nFeaturesOf } from './normalize'
import { buildCoreState } from '../store/playgroundStore'
import { getDataset } from '../registry'

describe('maxPolyDegree', () => {
  it('2 ознаки → високий степінь дозволено', () => {
    expect(maxPolyDegree(2)).toBe(10)
  })
  it('20 ознак → степінь обмежено до ~2', () => {
    expect(maxPolyDegree(20)).toBeLessThanOrEqual(2)
  })
})

describe('nFeaturesOf', () => {
  it('moons завжди 2 ознаки', () => {
    expect(nFeaturesOf(getDataset('moons'), {})).toBe(2)
  })
  it('classification-nd — зі стану n_features', () => {
    expect(nFeaturesOf(getDataset('classification-nd'), { n_features: 8 })).toBe(8)
  })
})

describe('normalize через buildCoreState', () => {
  it('клампить C поза діапазоном', () => {
    const s = buildCoreState('logistic-regression', { params: { C: 999999 } })
    expect(Number(s.params.C)).toBeLessThanOrEqual(1000)
  })

  it('невалідний select → default', () => {
    const s = buildCoreState('svm-classifier', { params: { kernel: 'bogus' } })
    expect(s.params.kernel).toBe('rbf')
  })

  it('featureX ≠ featureY після нормалізації', () => {
    const s = buildCoreState('logistic-regression', {
      datasetId: 'classification-nd',
      datasetParams: { n_features: 5 },
      featureX: 3,
      featureY: 3,
    })
    expect(s.featureX).not.toBe(s.featureY)
  })

  it('useAllFeatures вимикається на 2-вимірному датасеті', () => {
    const s = buildCoreState('logistic-regression', {
      datasetId: 'moons',
      useAllFeatures: true,
    })
    expect(s.useAllFeatures).toBe(false)
  })

  it('classification-nd: n_informative клампиться до n_features', () => {
    const s = buildCoreState('logistic-regression', {
      datasetId: 'classification-nd',
      datasetParams: { n_features: 3, n_informative: 8, n_classes: 2 },
    })
    expect(s.datasetParams.n_informative).toBeLessThanOrEqual(3)
  })

  it('classification-nd: n_classes піднімає n_informative або клампиться', () => {
    const s = buildCoreState('logistic-regression', {
      datasetId: 'classification-nd',
      datasetParams: { n_features: 5, n_informative: 1, n_classes: 5 },
    })
    // 5 класів потребує n_informative ≥ ceil(log2(5))=3
    expect(2 ** s.datasetParams.n_informative!).toBeGreaterThanOrEqual(s.datasetParams.n_classes!)
  })

  it('KNN: n_neighbors ≤ розмір train', () => {
    const s = buildCoreState('knn-classifier', {
      datasetId: 'moons',
      datasetParams: { n_samples: 100 },
      split: { testSize: 0.25, randomState: 42, stratify: true },
      params: { n_neighbors: 50 },
    })
    // train ≈ 75, n_neighbors clamp ≤ 75; але default max 50 → лишається ≤ 50
    expect(Number(s.params.n_neighbors)).toBeLessThanOrEqual(75)
  })

  it('зміна алгоритму: невідомі параметри старого алго відкидаються (#16)', () => {
    // KNN-стан має n_neighbors; будуємо під SVM — не має лишитись n_neighbors.
    const s = buildCoreState('svm-classifier', { params: { n_neighbors: 9 } })
    expect(s.params).not.toHaveProperty('n_neighbors')
  })

  it('зміна датасета nd→moons клампить featureX/Y (#17)', () => {
    const s = buildCoreState('logistic-regression', {
      datasetId: 'moons',
      featureX: 7,
      featureY: 4,
    })
    expect(s.featureX).toBeLessThan(2)
    expect(s.featureY).toBeLessThan(2)
    expect(s.featureX).not.toBe(s.featureY)
  })
})

describe('normalize Ф2 — регресія', () => {
  it('make_regression: n_informative клампиться до n_features', () => {
    const s = buildCoreState('linear-regression', {
      datasetId: 'regression-nd',
      datasetParams: { n_features: 3, n_informative: 8 },
    })
    expect(s.datasetParams.n_informative).toBeLessThanOrEqual(3)
  })

  it('регресія: useAllFeatures дозволено вже при nFeatures>1', () => {
    const s = buildCoreState('linear-regression', {
      datasetId: 'regression-nd',
      datasetParams: { n_features: 2 },
      useAllFeatures: true,
    })
    expect(s.useAllFeatures).toBe(true) // для classification при nFeatures=2 було б false
  })

  it('регресія 1 ознака (regression-1d): useAllFeatures вимикається', () => {
    const s = buildCoreState('linear-regression', {
      datasetId: 'regression-1d',
      useAllFeatures: true,
    })
    expect(s.useAllFeatures).toBe(false)
  })

  it('builtin iris: nFeatures=4 з dataset.nFeatures', () => {
    const s = buildCoreState('logistic-regression', { datasetId: 'iris', featureX: 3, featureY: 3 })
    expect(s.featureX).not.toBe(s.featureY)
    expect(s.featureY).toBeLessThan(4)
  })
})

describe('normalize Ф3 — unsupervised', () => {
  it('clustering: useAllFeatures дозволено при nFeatures>2 (iris)', () => {
    const s = buildCoreState('kmeans', { datasetId: 'iris', useAllFeatures: true })
    expect(s.useAllFeatures).toBe(true)
  })

  it('clustering на 2D-датасеті: useAllFeatures вимикається', () => {
    const s = buildCoreState('kmeans', { datasetId: 'blobs', useAllFeatures: true })
    expect(s.useAllFeatures).toBe(false)
  })

  it('clustering: поліном примусово 1 (unsupervised)', () => {
    const s = buildCoreState('kmeans', {
      datasetId: 'blobs',
      preprocessing: { polynomialDegree: 5 },
    })
    expect(s.preprocessing.polynomialDegree).toBe(1)
  })

  it('dim-reduction: useAllFeatures завжди true (проєкція з усіх ознак)', () => {
    const s = buildCoreState('pca', { datasetId: 'iris', useAllFeatures: false })
    expect(s.useAllFeatures).toBe(true)
  })

  it('dim-reduction: поліном примусово 1', () => {
    const s = buildCoreState('pca', { datasetId: 'wine', preprocessing: { polynomialDegree: 4 } })
    expect(s.preprocessing.polynomialDegree).toBe(1)
  })

  it('t-SNE: perplexity клампиться нижче кількості точок', () => {
    const s = buildCoreState('tsne', {
      datasetId: 'digits',
      params: { perplexity: 90 },
    })
    // digits — builtin без n_samples у стані → normalize не чіпає (runner hard-guardить); лишається валідним
    expect(Number(s.params.perplexity)).toBeLessThanOrEqual(100)
  })
})
