import type { PresetSpec } from '../types'

export const dbscanPresets: PresetSpec[] = [
  {
    id: 'dbscan-moons',
    algorithmId: 'dbscan',
    title: 'Знаходить півмісяці',
    story:
      'За щільністю DBSCAN відновлює обидва вигнуті півмісяці — те, що K-середніх не може. Ключ — підібраний eps.',
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.06 },
      params: { eps: 0.3, min_samples: 5 },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'cluster',
    },
  },
  {
    id: 'dbscan-noise',
    algorithmId: 'dbscan',
    title: 'Замалий eps → шум',
    story:
      'Зменши радіус — і більшість точок стають шумом (сірі хрестики). Показує, наскільки DBSCAN чутливий до eps.',
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.06 },
      params: { eps: 0.1, min_samples: 5 },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'cluster',
    },
  },
  {
    id: 'dbscan-blobs',
    algorithmId: 'dbscan',
    title: 'Згустки різної щільності',
    story:
      'На згустках з різною густиною єдиний eps підходить не всім кластерам — частина зливається або стає шумом.',
    state: {
      datasetId: 'varied-blobs',
      datasetParams: { n_samples: 300, centers: 3, base_std: 0.8 },
      params: { eps: 0.4, min_samples: 5 },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'cluster',
    },
  },
]
