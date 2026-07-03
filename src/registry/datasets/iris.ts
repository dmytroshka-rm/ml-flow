import type { DatasetSpec } from '../types'

export const irisDataset: DatasetSpec = {
  id: 'iris',
  title: 'Іриси Фішера',
  task: ['classification', 'clustering', 'dim-reduction'],
  kind: 'builtin',
  loader: 'load_iris',
  description:
    'Класичний датасет: 150 квіток трьох видів ірисів за чотирма ознаками. 3 класи, добре розділяються.',
  nFeatures: 4,
  featureNamesUk: [
    'довжина чашолистка, см',
    'ширина чашолистка, см',
    'довжина пелюстки, см',
    'ширина пелюстки, см',
  ],
  classNamesUk: ['щетинистий', 'різнобарвний', 'віргінський'],
  labelsDiscrete: true,
  maxSamples: 150,
}
