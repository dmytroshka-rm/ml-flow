import type { DatasetSpec } from '../types'

export const digitsDataset: DatasetSpec = {
  id: 'digits',
  title: 'Рукописні цифри 8×8',
  task: ['dim-reduction', 'clustering'],
  kind: 'builtin',
  loader: 'load_digits',
  description:
    '1797 зображень рукописних цифр 8×8 (64 ознаки, 10 класів). Зоряний кейс t-SNE: розкидає цифри на десять помітних купок.',
  nFeatures: 64,
  classNamesUk: ['0', '1', '2', '3', '4', '5', '6', '7', '8', '9'],
  labelsDiscrete: true,
  maxSamples: 1797,
}
