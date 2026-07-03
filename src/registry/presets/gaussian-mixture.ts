import type { PresetSpec } from '../types'

export const gaussianMixturePresets: PresetSpec[] = [
  {
    id: 'gmm-aniso',
    algorithmId: 'gaussian-mixture',
    title: 'Долає витягнуті хмари',
    story:
      'Повна коваріація дозволяє гаусіанам стати еліпсами під нахил хмар — там, де K-середніх ламається, GMM справляється.',
    state: {
      datasetId: 'anisotropic-blobs',
      datasetParams: { n_samples: 300, centers: 3, cluster_std: 0.6 },
      params: { n_components: 3, covariance_type: 'full' },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'cluster',
    },
  },
  {
    id: 'gmm-soft',
    algorithmId: 'gaussian-mixture',
    title: "М'які межі",
    story:
      'На перекритих згустках GMM дає ймовірності належності: поверхня відповідальності показує зони невпевненості між кластерами.',
    state: {
      datasetId: 'blobs',
      datasetParams: { n_samples: 300, centers: 3, cluster_std: 2.0 },
      params: { n_components: 3, covariance_type: 'full' },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'cluster',
    },
  },
  {
    id: 'gmm-blobs',
    algorithmId: 'gaussian-mixture',
    title: 'Сферична коваріація',
    story:
      'Зі сферичною коваріацією GMM поводиться майже як K-середніх — кулясті кластери. Порівняй із full на витягнутих даних.',
    state: {
      datasetId: 'blobs',
      datasetParams: { n_samples: 300, centers: 3, cluster_std: 1.0 },
      params: { n_components: 3, covariance_type: 'spherical' },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'cluster',
    },
  },
]
