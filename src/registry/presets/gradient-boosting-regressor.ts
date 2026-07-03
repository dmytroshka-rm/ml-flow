import type { PresetSpec } from '../types'

const ds = { datasetId: 'sine-wave', datasetParams: { n_samples: 200, noise: 0.2 } }

export const gradientBoostingRegressorPresets: PresetSpec[] = [
  {
    id: 'gb-reg-underfit',
    algorithmId: 'gradient-boosting-regressor',
    title: 'Недонавчання',
    story: 'Мало дерев (10) з малим темпом (0.01) — модель ледь відхиляється від прямої.',
    state: { ...ds, params: { learning_rate: 0.01, max_iter: 10 } },
  },
  {
    id: 'gb-reg-balanced',
    algorithmId: 'gradient-boosting-regressor',
    title: 'Збалансовано',
    story: '100 дерев із темпом 0.1 послідовно виправляють залишки — плавна точна крива.',
    state: { ...ds, params: { learning_rate: 0.1, max_iter: 100 } },
  },
  {
    id: 'gb-reg-overfit',
    algorithmId: 'gradient-boosting-regressor',
    title: 'Перенавчання',
    story: 'Багато дерев (500) з великим темпом (1.0) підганяються під шум — крива стрибає.',
    state: { ...ds, params: { learning_rate: 1.0, max_iter: 500, min_samples_leaf: 1 } },
  },
]
