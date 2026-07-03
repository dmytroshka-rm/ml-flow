import type { PresetSpec } from '../types'

const ds = { datasetId: 'moons', datasetParams: { n_samples: 300, noise: 0.2 } }

export const gradientBoostingClassifierPresets: PresetSpec[] = [
  {
    id: 'gb-clf-underfit',
    algorithmId: 'gradient-boosting-classifier',
    title: 'Недонавчання',
    story: 'Мало дерев (10) і малий темп (0.01) — модель не встигає навчитися, межа примітивна.',
    state: { ...ds, params: { learning_rate: 0.01, max_iter: 10 } },
  },
  {
    id: 'gb-clf-balanced',
    algorithmId: 'gradient-boosting-classifier',
    title: 'Збалансовано',
    story: '100 дерев із темпом 0.1 — послідовне виправлення помилок дає точну гладку межу.',
    state: { ...ds, params: { learning_rate: 0.1, max_iter: 100 } },
  },
  {
    id: 'gb-clf-overfit',
    algorithmId: 'gradient-boosting-classifier',
    title: 'Перенавчання',
    story: 'Багато дерев (500) із великим темпом (1.0) на шумі — межа починає обгортати окремі точки.',
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.3 },
      params: { learning_rate: 1.0, max_iter: 500, min_samples_leaf: 1 },
    },
  },
]
