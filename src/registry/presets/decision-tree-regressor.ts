import type { PresetSpec } from '../types'

const ds = { datasetId: 'sine-wave', datasetParams: { n_samples: 200, noise: 0.2 } }

export const decisionTreeRegressorPresets: PresetSpec[] = [
  {
    id: 'dt-reg-underfit',
    algorithmId: 'decision-tree-regressor',
    title: 'Недонавчання',
    story: 'Глибина 1 — дерево ділить діапазон навпіл; крива з двох сходинок не повторює синусоїду.',
    state: { ...ds, params: { max_depth: 1, min_samples_split: 2, min_samples_leaf: 1 } },
  },
  {
    id: 'dt-reg-balanced',
    algorithmId: 'decision-tree-regressor',
    title: 'Збалансовано',
    story: 'Глибина 5 дає достатньо сходинок, щоб апроксимувати синусоїду без гонитви за шумом.',
    state: { ...ds, params: { max_depth: 5, min_samples_split: 2, min_samples_leaf: 1 } },
  },
  {
    id: 'dt-reg-overfit',
    algorithmId: 'decision-tree-regressor',
    title: 'Перенавчання',
    story: 'Без обмеження глибини дерево робить сходинку під кожну точку — східчастий шум.',
    state: { ...ds, params: { max_depth: null, min_samples_split: 2, min_samples_leaf: 1 } },
  },
]
