import type { DatasetSpec } from '../types'

export const circlesDataset: DatasetSpec = {
  id: 'circles',
  title: 'Вкладені кола',
  task: ['classification', 'clustering'],
  kind: 'generator',
  generator: {
    fn: 'make_circles',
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
        name: 'noise',
        label: 'Рівень шуму',
        short: 'Стандартне відхилення гаусівського шуму. 0 — ідеальні кола, 0.5 — хаос.',
        kind: 'number',
        min: 0,
        max: 0.5,
        step: 0.01,
        default: 0.1,
        tier: 'primary',
      },
      {
        name: 'factor',
        label: 'Відношення радіусів',
        short: 'Відношення радіуса внутрішнього кола до зовнішнього (0.1–0.9).',
        kind: 'number',
        min: 0.1,
        max: 0.9,
        step: 0.05,
        default: 0.5,
        tier: 'primary',
      },
    ],
    fixedParams: { random_state: 42 },
  },
  description:
    'Два концентричні кола — нелінійний датасет, який лінійна модель не розділить без ядра/поліному.',
  labelsDiscrete: true,
  maxSamples: 2000,
}
