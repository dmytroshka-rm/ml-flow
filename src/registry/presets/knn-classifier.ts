import type { PresetSpec } from '../types'

export const knnClassifierPresets: PresetSpec[] = [
  {
    id: 'knn-underfit',
    algorithmId: 'knn-classifier',
    title: 'Недонавчання',
    story:
      'k=50 усереднює по великій околиці — межа надто гладка, деталі втрачені (за n=300 train≈225, валідно).',
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.2 },
      preprocessing: { polynomialDegree: 1, scaler: 'standard' },
      params: { n_neighbors: 50, weights: 'uniform', p: 2 },
    },
  },
  {
    id: 'knn-balanced',
    algorithmId: 'knn-classifier',
    title: 'Збалансовано',
    story: 'k=15 — компроміс: межа слідує формі півмісяців, але не реагує на окремі шумні точки.',
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.2 },
      preprocessing: { polynomialDegree: 1, scaler: 'standard' },
      params: { n_neighbors: 15, weights: 'uniform', p: 2 },
    },
  },
  {
    id: 'knn-overfit',
    algorithmId: 'knn-classifier',
    title: 'Перенавчання',
    story: 'k=1 — кожна точка формує власну зону; межа фрагментована, модель запам’ятала шум.',
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.3 },
      preprocessing: { polynomialDegree: 1, scaler: 'standard' },
      params: { n_neighbors: 1, weights: 'uniform', p: 2 },
    },
  },
]
