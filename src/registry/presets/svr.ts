import type { PresetSpec } from '../types'

const ds = { datasetId: 'sine-wave', datasetParams: { n_samples: 200, noise: 0.2 } }

export const svrPresets: PresetSpec[] = [
  {
    id: 'svr-underfit',
    algorithmId: 'svr',
    title: 'Недонавчання',
    story: 'Лінійне ядро не здатне повторити синусоїду — пряма з широкою похибкою.',
    state: { ...ds, params: { kernel: 'linear', C: 1, epsilon: 0.1 } },
  },
  {
    id: 'svr-balanced',
    algorithmId: 'svr',
    title: 'Збалансовано',
    story: 'RBF з gamma=1, C=1 — гладка крива акуратно проходить синусоїдою.',
    state: { ...ds, params: { kernel: 'rbf', C: 1, epsilon: 0.1, gamma: 1 } },
  },
  {
    id: 'svr-overfit',
    algorithmId: 'svr',
    title: 'Перенавчання',
    story: 'RBF з gamma=100 робить вплив точок локальним — крива звивається за шумом.',
    state: {
      datasetId: 'sine-wave',
      datasetParams: { n_samples: 200, noise: 0.3 },
      params: { kernel: 'rbf', C: 100, epsilon: 0.01, gamma: 100 },
    },
  },
]
