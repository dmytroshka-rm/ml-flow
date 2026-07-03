import type { PresetSpec } from '../types'

const ds = { datasetId: 'moons', datasetParams: { n_samples: 300, noise: 0.2 } }

export const decisionTreeClassifierPresets: PresetSpec[] = [
  {
    id: 'dt-clf-underfit',
    algorithmId: 'decision-tree-classifier',
    title: 'Недонавчання',
    story: 'max_depth=1 — «пеньок» з одним запитанням ділить площину навпіл; форму півмісяців не вловити.',
    state: { ...ds, params: { max_depth: 1, min_samples_split: 2, min_samples_leaf: 1 } },
  },
  {
    id: 'dt-clf-balanced',
    algorithmId: 'decision-tree-classifier',
    title: 'Збалансовано',
    story: 'max_depth=5 — межа сходинками акуратно обходить класи без гонитви за шумом.',
    state: { ...ds, params: { max_depth: 5, min_samples_split: 2, min_samples_leaf: 1 } },
  },
  {
    id: 'dt-clf-overfit',
    algorithmId: 'decision-tree-classifier',
    title: 'Перенавчання',
    story: 'Без обмеження глибини дерево вирізає окремі точки — межа рвана, це запам’ятовування шуму.',
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.3 },
      params: { max_depth: null, min_samples_split: 2, min_samples_leaf: 1 },
    },
  },
]
