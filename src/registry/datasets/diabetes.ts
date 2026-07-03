import type { DatasetSpec } from '../types'

export const diabetesDataset: DatasetSpec = {
  id: 'diabetes',
  title: 'Діабет',
  task: ['regression'],
  kind: 'builtin',
  loader: 'load_diabetes',
  description:
    'Реальна регресія: прогноз прогресування діабету за 10 клінічними ознаками через рік.',
  nFeatures: 10,
  featureNamesUk: [
    'вік',
    'стать',
    'індекс маси тіла',
    'середній тиск',
    'S1 (холестерин)',
    'S2 (LDL)',
    'S3 (HDL)',
    'S4 (TCH)',
    'S5 (log тригліцеридів)',
    'S6 (глюкоза)',
  ],
  targetNameUk: 'прогресування хвороби',
  maxSamples: 442,
}
