import type { PresetSpec } from '../types'

export const pcaPresets: PresetSpec[] = [
  {
    id: 'pca-digits',
    algorithmId: 'pca',
    title: 'Цифри у 2D',
    story:
      'PCA стискає 64 пікселі до 2 осей найбільшої дисперсії. Класи частково перекриваються — лінійна проєкція має межі. Порівняй із t-SNE.',
    state: {
      datasetId: 'digits',
      params: { n_components: 10, whiten: false },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'projection',
    },
  },
  {
    id: 'pca-iris',
    algorithmId: 'pca',
    title: 'Іриси: 2 осі майже все',
    story:
      'На ірисах перші дві компоненти пояснюють понад 95% дисперсії — стовпчик поясненої дисперсії це показує наочно.',
    state: {
      datasetId: 'iris',
      params: { n_components: 4, whiten: false },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'explained-variance',
    },
  },
  {
    id: 'pca-wine',
    algorithmId: 'pca',
    title: 'Вина: важливість масштабу',
    story:
      'Без масштабування ознака з великою дисперсією домінує в PCA. Увімкни/вимкни StandardScaler і поглянь, як міняється проєкція.',
    state: {
      datasetId: 'wine',
      params: { n_components: 6, whiten: false },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'projection',
    },
  },
]
