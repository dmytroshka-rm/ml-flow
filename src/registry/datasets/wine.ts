import type { DatasetSpec } from '../types'

export const wineDataset: DatasetSpec = {
  id: 'wine',
  title: 'Вина',
  task: ['classification', 'dim-reduction'],
  kind: 'builtin',
  loader: 'load_wine',
  description:
    'Хімічний аналіз вин трьох сортів за 13 ознаками. Добре підходить для важливості ознак і PCA.',
  nFeatures: 13,
  classNamesUk: ['сорт 0', 'сорт 1', 'сорт 2'],
  labelsDiscrete: true,
  maxSamples: 178,
}
