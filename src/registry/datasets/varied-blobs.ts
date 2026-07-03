import type { DatasetSpec } from '../types'

export const variedBlobsDataset: DatasetSpec = {
  id: 'varied-blobs',
  title: 'Згустки різної щільності',
  task: ['clustering'],
  kind: 'generator',
  // Власний генератор у runner: make_blobs з різним cluster_std на кожен кластер.
  generator: {
    fn: '__varied_blobs__',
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
        short: 'Скільки справжніх кластерів згенерувати (кожен зі своєю дисперсією).',
        kind: 'int',
        min: 2,
        max: 5,
        step: 1,
        default: 3,
        tier: 'primary',
      },
      {
        name: 'base_std',
        label: 'Базовий розкид',
        short: 'Масштаб дисперсій. Кластери отримують різні кратні цього значення.',
        kind: 'number',
        min: 0.3,
        max: 2,
        step: 0.05,
        default: 0.8,
        tier: 'primary',
      },
    ],
    fixedParams: { random_state: 42 },
  },
  description:
    'Згустки з різною дисперсією й густиною. Показує чутливість K-середніх до нерівних за розміром кластерів, а не лише до масштабу ознак.',
  nFeatures: 2,
  labelsDiscrete: true,
  maxSamples: 2000,
}
