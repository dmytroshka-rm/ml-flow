import type { PresetSpec } from '../types'

// LogReg — лінійна модель: over/underfit керується поліномом ознак, не лише C.
export const logisticRegressionPresets: PresetSpec[] = [
  {
    id: 'logreg-underfit',
    algorithmId: 'logistic-regression',
    title: 'Недонавчання',
    story:
      'Пряма межа + сильна регуляризація (C=0.001) не вловлюють вигин півмісяців — модель занадто проста.',
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.2 },
      preprocessing: { polynomialDegree: 1, scaler: 'standard' },
      params: { C: 0.001 },
    },
  },
  {
    id: 'logreg-balanced',
    algorithmId: 'logistic-regression',
    title: 'Збалансовано',
    story:
      'Поліном 3-го степеня дає межі потрібної кривизни, помірне C=1 — межа йде між півмісяцями.',
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.2 },
      preprocessing: { polynomialDegree: 3, scaler: 'standard' },
      params: { C: 1 },
    },
  },
  {
    id: 'logreg-overfit',
    algorithmId: 'logistic-regression',
    title: 'Перенавчання',
    story:
      'Поліном 10-го степеня + слабка регуляризація (C=1000) на шумних даних — межа звивається за шумом.',
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.3 },
      preprocessing: { polynomialDegree: 10, scaler: 'standard' },
      params: { C: 1000 },
    },
  },
]
