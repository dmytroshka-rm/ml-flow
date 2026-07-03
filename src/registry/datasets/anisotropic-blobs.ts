import type { DatasetSpec } from '../types'

export const anisotropicBlobsDataset: DatasetSpec = {
  id: 'anisotropic-blobs',
  title: 'Витягнуті згустки',
  task: ['clustering'],
  kind: 'generator',
  // Власний генератор у runner: make_blobs + лінійне спотворення (еліптичні, повернуті хмари).
  generator: {
    fn: '__aniso_blobs__',
    params: [
      {
        name: 'n_samples',
        label: 'Кількість точок',
        short: 'Загальна кількість точок у датасеті.',
        kind: 'int',
        min: 50,
        max: 2000,
        step: 50,
        default: 300,
        tier: 'primary',
      },
      {
        name: 'centers',
        label: 'Кількість згустків',
        short: 'Скільки справжніх кластерів згенерувати.',
        kind: 'int',
        min: 2,
        max: 8,
        step: 1,
        default: 3,
        tier: 'primary',
      },
      {
        name: 'cluster_std',
        label: 'Розкид згустку',
        short: 'Стандартне відхилення до спотворення. Більше — згустки перекриваються.',
        kind: 'number',
        min: 0.1,
        max: 3,
        step: 0.05,
        default: 0.6,
        tier: 'primary',
      },
    ],
    fixedParams: { random_state: 42 },
  },
  description:
    'Витягнуті, повернуті гаусові хмари. Класичний контрприклад для K-середніх (кулясте припущення ламається), тоді як GMM з повною коваріацією справляється.',
  nFeatures: 2,
  labelsDiscrete: true,
  maxSamples: 2000,
}
