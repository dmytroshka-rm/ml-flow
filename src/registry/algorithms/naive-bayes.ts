import type { AlgorithmSpec } from '../types'

export const naiveBayes: AlgorithmSpec = {
  id: 'naive-bayes',
  title: 'Наївний Баєс',
  titleEn: 'Gaussian Naive Bayes',
  tagline: 'Ймовірнісний класифікатор із припущенням незалежності ознак',
  task: 'classification',
  category: 'bayes',
  sklearnClass: 'sklearn.naive_bayes.GaussianNB',
  params: [
    {
      name: 'var_smoothing',
      label: 'Згладжування дисперсії',
      short: 'Мала добавка до дисперсії для стабільності. Зазвичай не потребує налаштування.',
      kind: 'number',
      min: 1e-12,
      max: 1,
      step: 1e-12,
      logScale: true,
      default: 1e-9,
      tier: 'advanced',
    },
  ],
  fixedParams: {},
  extras: ['decision-boundary', 'proba-surface'],
  cost: 'fast',
  presets: ['nb-gaussian-fit', 'nb-moons-mismatch', 'nb-circles-mismatch'],
}
