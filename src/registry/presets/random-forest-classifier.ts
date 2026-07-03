import type { PresetSpec } from '../types'

const ds = { datasetId: 'moons', datasetParams: { n_samples: 300, noise: 0.2 } }

export const randomForestClassifierPresets: PresetSpec[] = [
  {
    id: 'rf-clf-underfit',
    algorithmId: 'random-forest-classifier',
    title: 'Недонавчання',
    story: 'Кілька дуже мілких дерев (n=5, глибина 1) — ліс надто простий, межа груба.',
    state: { ...ds, params: { n_estimators: 5, max_depth: 1 } },
  },
  {
    id: 'rf-clf-balanced',
    algorithmId: 'random-forest-classifier',
    title: 'Збалансовано',
    story: '100 дерев без жорсткого обмеження глибини — усереднення дає гладку стійку межу.',
    state: { ...ds, params: { n_estimators: 100, max_depth: null } },
  },
  {
    id: 'rf-clf-overfit',
    algorithmId: 'random-forest-classifier',
    title: 'Стійкість до шуму',
    story: 'Навіть на шумних даних (noise 0.4) ліс з глибоких дерев тримає межу гладкою — перевага ансамблю.',
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.4 },
      params: { n_estimators: 200, max_depth: null },
    },
  },
]
