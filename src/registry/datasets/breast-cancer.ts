import type { DatasetSpec } from '../types'

export const breastCancerDataset: DatasetSpec = {
  id: 'breast-cancer',
  title: 'Рак грудей (Вісконсин)',
  task: ['classification', 'dim-reduction'],
  kind: 'builtin',
  loader: 'load_breast_cancer',
  description:
    'Бінарна медична класифікація за 30 ознаками пухлини (злоякісна / доброякісна). Добра для ROC-кривої та PCA.',
  nFeatures: 30,
  classNamesUk: ['злоякісна', 'доброякісна'],
  labelsDiscrete: true,
  maxSamples: 569,
}
