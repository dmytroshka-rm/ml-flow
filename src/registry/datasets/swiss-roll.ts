import type { DatasetSpec } from '../types'

export const swissRollDataset: DatasetSpec = {
  id: 'swiss-roll',
  title: 'Швейцарський рулет',
  task: ['dim-reduction'],
  kind: 'generator',
  generator: {
    fn: 'make_swiss_roll',
    params: [
      {
        name: 'n_samples',
        label: 'Кількість точок',
        short: 'Загальна кількість точок на многовиді.',
        kind: 'int',
        min: 200,
        max: 2000,
        step: 50,
        default: 1000,
        tier: 'primary',
      },
      {
        name: 'noise',
        label: 'Рівень шуму',
        short: 'Наскільки точки відхиляються від ідеальної поверхні рулету.',
        kind: 'number',
        min: 0,
        max: 1,
        step: 0.01,
        default: 0.05,
        tier: 'primary',
      },
    ],
    fixedParams: { random_state: 42 },
  },
  description:
    'Тривимірний згорнутий многовид: точки лежать на «рулеті». Колір — положення вздовж рулету (неперервна ціль). Тест на те, чи метод розгортає нелінійну структуру.',
  targetNameUk: 'положення вздовж рулету',
  nFeatures: 3,
  labelsDiscrete: false,
  maxSamples: 2000,
}
