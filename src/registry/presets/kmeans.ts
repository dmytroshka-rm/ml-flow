import type { PresetSpec } from '../types'

export const kmeansPresets: PresetSpec[] = [
  {
    id: 'kmeans-blobs',
    algorithmId: 'kmeans',
    title: 'Ідеальний випадок',
    story:
      'Три кулясті згустки — саме те, під що заточений K-середніх. Центри лягають точно, силует високий.',
    state: {
      datasetId: 'blobs',
      datasetParams: { n_samples: 300, centers: 3, cluster_std: 1.0 },
      params: { n_clusters: 3 },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'cluster',
    },
  },
  {
    id: 'kmeans-aniso-fail',
    algorithmId: 'kmeans',
    title: 'Ламається на витягнутих',
    story:
      'Витягнуті хмари: K-середніх припускає кулі й ріже їх прямими межами неправильно. Порівняй із GMM на цьому ж датасеті.',
    state: {
      datasetId: 'anisotropic-blobs',
      datasetParams: { n_samples: 300, centers: 3, cluster_std: 0.6 },
      params: { n_clusters: 3 },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'cluster',
    },
  },
  {
    id: 'kmeans-moons-fail',
    algorithmId: 'kmeans',
    title: 'Не бачить півмісяців',
    story:
      'Два вигнуті півмісяці K-середніх розрізає навпіл прямою межею — форму він не враховує. DBSCAN тут впорається.',
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.08 },
      params: { n_clusters: 2 },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'cluster',
    },
  },
]
