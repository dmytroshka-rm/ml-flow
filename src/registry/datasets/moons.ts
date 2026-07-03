import type { DatasetSpec } from '../types'

export const moonsDataset: DatasetSpec = {
  id: 'moons',
  title: 'Два півмісяці',
  task: ['classification', 'clustering'],
  kind: 'generator',
  generator: {
    fn: 'make_moons',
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
        short: 'Стандартне відхилення гаусівського шуму. 0 — ідеальні дуги, 0.5 — хаос.',
        kind: 'number',
        min: 0,
        max: 0.5,
        step: 0.01,
        default: 0.2,
        tier: 'primary',
      },
    ],
    fixedParams: { random_state: 42 },
  },
  description:
    'Два перетинаючихся півмісяці — класичний нелінійний датасет для класифікації. Для кластеризації: DBSCAN знаходить обидва півмісяці, а K-середніх ріже їх навпіл.',
  labelsDiscrete: true,
  maxSamples: 2000,
}
