import type { DatasetSpec } from '../types'

export const blobsDataset: DatasetSpec = {
  id: 'blobs',
  title: 'Гаусові згустки',
  task: ['classification', 'clustering'],
  kind: 'generator',
  generator: {
    fn: 'make_blobs',
    params: [
      {
        name: 'n_samples',
        label: 'Кількість точок',
        short: 'Загальна кількість точок у датасеті.',
        kind: 'int',
        min: 50,
        max: 3000,
        step: 50,
        default: 500,
        tier: 'primary',
      },
      {
        name: 'centers',
        label: 'Кількість центрів (класів)',
        short: 'Скільки згустків/класів згенерувати.',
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
        short: 'Стандартне відхилення точок навколо центру. Більше — згустки перекриваються.',
        kind: 'number',
        min: 0.3,
        max: 5,
        step: 0.1,
        default: 1.0,
        tier: 'primary',
      },
    ],
    fixedParams: { random_state: 42 },
  },
  description:
    'Ізотропні гаусові згустки — простий багатокласовий датасет для класифікації й еталон для кластеризації.',
  labelsDiscrete: true,
  maxSamples: 3000,
}
