import type { DatasetSpec } from '../types'

export const regression1dDataset: DatasetSpec = {
  id: 'regression-1d',
  title: 'Регресія, 1 ознака',
  task: ['regression'],
  kind: 'generator',
  generator: {
    fn: 'make_regression',
    params: [
      {
        name: 'n_samples',
        label: 'Кількість точок',
        short: 'Загальна кількість точок у датасеті.',
        kind: 'int',
        min: 50,
        max: 2000,
        step: 50,
        default: 200,
        tier: 'primary',
      },
      {
        name: 'noise',
        label: 'Рівень шуму',
        short: 'Стандартне відхилення гаусівського шуму навколо лінійної залежності.',
        kind: 'number',
        min: 0,
        max: 50,
        step: 1,
        default: 10,
        tier: 'primary',
      },
    ],
    fixedParams: { n_features: 1, random_state: 42 },
  },
  description:
    'Лінійна залежність з однією ознакою і шумом — базовий датасет для регресії та коефіцієнтів.',
  targetNameUk: 'ціль y',
  nFeatures: 1,
  maxSamples: 2000,
}
