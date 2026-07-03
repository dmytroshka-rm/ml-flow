import type { PresetSpec } from '../types'

export const svmClassifierPresets: PresetSpec[] = [
  {
    id: 'svm-underfit',
    algorithmId: 'svm-classifier',
    title: 'Недонавчання',
    story: 'Лінійне ядро не здатне розділити півмісяці кривою — межа пряма, помилок багато.',
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.2 },
      preprocessing: { polynomialDegree: 1, scaler: 'standard' },
      params: { kernel: 'linear', C: 1 },
    },
  },
  {
    id: 'svm-balanced',
    algorithmId: 'svm-classifier',
    title: 'Збалансовано',
    story: 'RBF з gamma=1, C=1 — гладка нелінійна межа акуратно розділяє півмісяці.',
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.2 },
      preprocessing: { polynomialDegree: 1, scaler: 'standard' },
      params: { kernel: 'rbf', C: 1, gamma: 1 },
    },
  },
  {
    id: 'svm-overfit',
    algorithmId: 'svm-classifier',
    title: 'Перенавчання',
    story: 'RBF з gamma=100 — вплив кожної точки локальний; межа обгортає окремі точки, це шум.',
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.3 },
      preprocessing: { polynomialDegree: 1, scaler: 'standard' },
      params: { kernel: 'rbf', C: 1, gamma: 100 },
    },
  },
]
