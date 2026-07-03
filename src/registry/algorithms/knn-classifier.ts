import type { AlgorithmSpec } from '../types'

export const knnClassifier: AlgorithmSpec = {
  id: 'knn-classifier',
  title: 'k найближчих сусідів',
  titleEn: 'k-Nearest Neighbors',
  tagline: 'Класифікує точку за голосуванням k найближчих прикладів навчальної вибірки',
  task: 'classification',
  category: 'neighbors',
  sklearnClass: 'sklearn.neighbors.KNeighborsClassifier',
  params: [
    {
      name: 'n_neighbors',
      label: 'Кількість сусідів (k)',
      short:
        'Скільки найближчих точок голосують за клас. Мале k — гнучка межа (ризик перенавчання), велике k — гладка.',
      kind: 'int',
      min: 1,
      max: 50,
      step: 1,
      default: 5,
      tier: 'primary',
    },
    {
      name: 'weights',
      label: 'Ваги сусідів',
      short:
        'uniform — усі сусіди рівні; distance — ближчі сусіди важать більше.',
      kind: 'select',
      options: [
        { value: 'uniform', label: 'Рівні (uniform)' },
        { value: 'distance', label: 'За відстанню (distance)' },
      ],
      default: 'uniform',
      tier: 'primary',
    },
    {
      // 🔻 p — kind:'int' 1–2 (не select). sklearn `p` — positive numeric (1 Манхеттен, 2 Евклід);
      // навмисно обмежуємо UI до цілих 1/2, щоб уникнути numeric-select-кастингу. deviations.md.
      name: 'p',
      label: 'Метрика відстані (p)',
      short: 'p=1 — манхеттенська відстань, p=2 — евклідова (за замовчуванням).',
      kind: 'int',
      min: 1,
      max: 2,
      step: 1,
      default: 2,
      tier: 'advanced',
    },
  ],
  fixedParams: {},
  extras: ['decision-boundary', 'proba-surface'],
  cost: 'fast',
  presets: ['knn-underfit', 'knn-balanced', 'knn-overfit'],
}
