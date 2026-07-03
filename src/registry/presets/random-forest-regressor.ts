import type { PresetSpec } from '../types'

const ds = { datasetId: 'sine-wave', datasetParams: { n_samples: 200, noise: 0.2 } }

export const randomForestRegressorPresets: PresetSpec[] = [
  {
    id: 'rf-reg-underfit',
    algorithmId: 'random-forest-regressor',
    title: 'Недонавчання',
    story: 'Мілкі дерева (глибина 1) навіть у лісі дають грубу східчасту криву.',
    state: { ...ds, params: { n_estimators: 100, max_depth: 1 } },
  },
  {
    id: 'rf-reg-balanced',
    algorithmId: 'random-forest-regressor',
    title: 'Збалансовано',
    story: '100 глибоких дерев усереднюються у плавну криву, стійку до шуму.',
    state: { ...ds, params: { n_estimators: 100, max_depth: null } },
  },
  {
    id: 'rf-reg-overfit',
    algorithmId: 'random-forest-regressor',
    title: 'Мало дерев',
    story: 'Одне глибоке дерево (n=1) втрачає перевагу ансамблю — крива стрибає за шумом.',
    state: { ...ds, params: { n_estimators: 1, max_depth: null } },
  },
]
