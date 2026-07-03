import type { AlgorithmSpec } from '../types'

export const gaussianMixture: AlgorithmSpec = {
  id: 'gaussian-mixture',
  title: 'Суміш гаусіан (GMM)',
  titleEn: 'Gaussian Mixture',
  tagline: "М'яка кластеризація еліптичними гаусіанами; дає ймовірності належності",
  task: 'clustering',
  category: 'clustering',
  sklearnClass: 'sklearn.mixture.GaussianMixture',
  params: [
    {
      name: 'n_components',
      label: 'Кількість компонент',
      short: 'Скільки гаусіан підганяти — стільки й кластерів.',
      kind: 'int',
      min: 1,
      max: 15,
      step: 1,
      default: 3,
      tier: 'primary',
    },
    {
      name: 'covariance_type',
      label: 'Тип коваріації',
      short: 'Форма гаусіан: full — довільні еліпси; diag — осеорієнтовані; spherical — кола; tied — спільна форма.',
      kind: 'select',
      options: [
        { value: 'full', label: 'Повна (еліпси)' },
        { value: 'tied', label: 'Спільна' },
        { value: 'diag', label: 'Діагональна' },
        { value: 'spherical', label: 'Сферична' },
      ],
      default: 'full',
      tier: 'primary',
    },
  ],
  fixedParams: { random_state: 42 },
  extras: ['centroids', 'silhouette', 'decision-boundary', 'proba-surface'],
  cost: 'fast',
  presets: ['gmm-aniso', 'gmm-soft', 'gmm-blobs'],
}
