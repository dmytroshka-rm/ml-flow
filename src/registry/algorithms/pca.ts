import type { AlgorithmSpec } from '../types'

export const pca: AlgorithmSpec = {
  id: 'pca',
  title: 'Метод головних компонент',
  titleEn: 'PCA',
  tagline: 'Лінійна проєкція на осі найбільшої дисперсії; швидко стискає ознаки',
  task: 'dim-reduction',
  category: 'dim-reduction',
  sklearnClass: 'sklearn.decomposition.PCA',
  params: [
    {
      name: 'n_components',
      label: 'Кількість компонент',
      short: 'Скільки головних осей обчислити. Сцена показує перші 2; більше — для стовпчика поясненої дисперсії.',
      kind: 'int',
      min: 2,
      max: 10,
      step: 1,
      default: 2,
      tier: 'primary',
    },
    {
      name: 'whiten',
      label: 'Вибілювання',
      short: 'Масштабувати компоненти до одиничної дисперсії. Змінює масштаб проєкції, але не «збільшує» пояснену дисперсію.',
      kind: 'bool',
      default: false,
      tier: 'advanced',
    },
  ],
  extras: ['explained-variance'],
  cost: 'fast',
  presets: ['pca-digits', 'pca-iris', 'pca-wine'],
}
