import type { AlgorithmSpec } from '../types'

export const agglomerative: AlgorithmSpec = {
  id: 'agglomerative',
  title: 'Агломеративна кластеризація',
  titleEn: 'Agglomerative Clustering',
  tagline: 'Ієрархічно зливає найближчі групи точок знизу вгору',
  task: 'clustering',
  category: 'clustering',
  sklearnClass: 'sklearn.cluster.AgglomerativeClustering',
  params: [
    {
      name: 'n_clusters',
      label: 'Кількість кластерів',
      short: 'На скільки груп розрізати ієрархію злиттів.',
      kind: 'int',
      min: 2,
      max: 15,
      step: 1,
      default: 3,
      tier: 'primary',
    },
    {
      name: 'linkage',
      label: "Тип зв'язку",
      short: 'Як міряти відстань між групами при злитті. ward — компактні кластери; single — може давати ланцюги.',
      kind: 'select',
      options: [
        { value: 'ward', label: 'Ward' },
        { value: 'complete', label: 'Повний' },
        { value: 'average', label: 'Середній' },
        { value: 'single', label: 'Одиничний' },
      ],
      default: 'ward',
      tier: 'primary',
    },
  ],
  extras: ['silhouette'],
  cost: 'medium',
  presets: ['agg-ward', 'agg-single-chain', 'agg-blobs'],
}
