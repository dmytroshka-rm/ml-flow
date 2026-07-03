import type { DatasetSpec } from '../types'

export const classificationNdDataset: DatasetSpec = {
  id: 'classification-nd',
  title: 'Багатовимірна класифікація',
  task: ['classification'],
  kind: 'generator',
  generator: {
    fn: 'make_classification',
    params: [
      {
        name: 'n_samples',
        label: 'Кількість точок',
        short: 'Загальна кількість точок у датасеті.',
        kind: 'int',
        min: 100,
        max: 5000,
        step: 100,
        default: 500,
        tier: 'primary',
      },
      {
        name: 'n_features',
        label: 'Кількість ознак',
        short: 'Розмірність простору ознак. При >2 доступний вибір пари ознак для візуалізації.',
        kind: 'int',
        min: 2,
        max: 20,
        step: 1,
        default: 5,
        tier: 'primary',
      },
      {
        name: 'n_informative',
        label: 'Інформативних ознак',
        short:
          'Скільки ознак справді несуть сигнал. Решта — шум. Має бути ≤ кількості ознак.',
        kind: 'int',
        min: 2,
        max: 10,
        step: 1,
        default: 3,
        tier: 'primary',
      },
      {
        name: 'n_classes',
        label: 'Кількість класів',
        short:
          'Скільки класів згенерувати. Обмежено 2**(інформативних ознак) через один кластер на клас.',
        kind: 'int',
        min: 2,
        max: 5,
        step: 1,
        default: 2,
        tier: 'primary',
      },
      {
        name: 'class_sep',
        label: 'Роздільність класів',
        short: 'Наскільки далеко рознесені класи. Більше — легше розділити.',
        kind: 'number',
        min: 0.5,
        max: 3,
        step: 0.1,
        default: 1.0,
        tier: 'advanced',
      },
      {
        name: 'flip_y',
        label: 'Частка шумних міток',
        short: 'Частка точок з випадково переставленою міткою (додає складності).',
        kind: 'number',
        min: 0,
        max: 0.3,
        step: 0.01,
        default: 0.01,
        tier: 'advanced',
      },
    ],
    // shuffle:false (#9) → інформативні ознаки в перших колонках → feature-selector навчально корисний.
    fixedParams: {
      random_state: 42,
      n_redundant: 0,
      n_clusters_per_class: 1,
      shuffle: false,
    },
  },
  description:
    'Синтетична багатовимірна класифікація: керуй кількістю ознак, інформативністю і класами. ' +
    'Для >2 ознак обери пару для 2D-візуалізації або тренуй на всіх (тоді межа не малюється).',
  nFeatures: 5,
  maxSamples: 5000,
}
