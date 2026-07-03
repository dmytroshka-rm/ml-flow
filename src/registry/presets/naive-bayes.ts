import type { PresetSpec } from '../types'

// NB-пресети демонструють (не)відповідність гаусової гіпотези через датасет, а не через параметри.
export const naiveBayesPresets: PresetSpec[] = [
  {
    id: 'nb-gaussian-fit',
    algorithmId: 'naive-bayes',
    title: 'Гіпотеза виконується',
    story: 'На гаусових згустках припущення про нормальність ознак справджується — NB класифікує майже ідеально.',
    state: { datasetId: 'blobs', datasetParams: { n_samples: 500, centers: 3, cluster_std: 1.0 } },
  },
  {
    id: 'nb-moons-mismatch',
    algorithmId: 'naive-bayes',
    title: 'Невідповідність (півмісяці)',
    story: 'Півмісяці не гаусові — межа NB квадратична і не влучає у вигин; видно межі методу.',
    state: { datasetId: 'moons', datasetParams: { n_samples: 300, noise: 0.2 } },
  },
  {
    id: 'nb-circles-mismatch',
    algorithmId: 'naive-bayes',
    title: 'Невідповідність (кола)',
    story: 'Концентричні кола порушують гіпотезу незалежних гаусових ознак — NB майже не розділяє класи.',
    state: { datasetId: 'circles', datasetParams: { n_samples: 300, noise: 0.1, factor: 0.5 } },
  },
]
