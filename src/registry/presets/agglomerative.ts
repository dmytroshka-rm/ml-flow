import type { PresetSpec } from '../types'

export const agglomerativePresets: PresetSpec[] = [
  {
    id: 'agg-ward',
    algorithmId: 'agglomerative',
    title: 'Ward — компактні кластери',
    story:
      "Зв'язок Ward мінімізує розкид усередині кластерів і дає збалансовані компактні групи на згустках.",
    state: {
      datasetId: 'blobs',
      datasetParams: { n_samples: 300, centers: 3, cluster_std: 1.0 },
      params: { n_clusters: 3, linkage: 'ward' },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'cluster',
    },
  },
  {
    id: 'agg-single-chain',
    algorithmId: 'agglomerative',
    title: 'Single — ланцюговий ефект',
    story:
      "Зв'язок single зливає найближчі точки й може «протягувати» кластер ланцюгом через міст між групами.",
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.06 },
      params: { n_clusters: 2, linkage: 'single' },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'cluster',
    },
  },
  {
    id: 'agg-blobs',
    algorithmId: 'agglomerative',
    title: 'Average на згустках',
    story:
      "Середній зв'язок — компроміс між ward і single; на добре розділених згустках дає рівні кластери.",
    state: {
      datasetId: 'blobs',
      datasetParams: { n_samples: 300, centers: 4, cluster_std: 1.0 },
      params: { n_clusters: 4, linkage: 'average' },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'cluster',
    },
  },
]
