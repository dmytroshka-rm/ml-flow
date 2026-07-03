import type { PresetSpec } from '../types'

const ds = { datasetId: 'sine-wave', datasetParams: { n_samples: 200, noise: 0.2 } }

export const knnRegressorPresets: PresetSpec[] = [
  {
    id: 'knn-reg-underfit',
    algorithmId: 'knn-regressor',
    title: 'Недонавчання',
    story: 'k=50 усереднює по великій околиці — крива надто гладка, вигини синусоїди зрізані.',
    state: { ...ds, params: { n_neighbors: 50, weights: 'uniform', p: 2 } },
  },
  {
    id: 'knn-reg-balanced',
    algorithmId: 'knn-regressor',
    title: 'Збалансовано',
    story: 'k=10 добре передає форму синусоїди, згладжуючи шум.',
    state: { ...ds, params: { n_neighbors: 10, weights: 'uniform', p: 2 } },
  },
  {
    id: 'knn-reg-overfit',
    algorithmId: 'knn-regressor',
    title: 'Перенавчання',
    story: 'k=1 повторює кожну шумну точку — крива стрибає, це запам’ятовування.',
    state: { ...ds, params: { n_neighbors: 1, weights: 'uniform', p: 2 } },
  },
]
