import type { AlgorithmSpec } from '../types'

export const logisticRegression: AlgorithmSpec = {
  id: 'logistic-regression',
  title: 'Логістична регресія',
  titleEn: 'Logistic Regression',
  tagline: 'Лінійний класифікатор, що оцінює ймовірність належності до класу',
  task: 'classification',
  category: 'linear',
  sklearnClass: 'sklearn.linear_model.LogisticRegression',
  params: [
    {
      name: 'C',
      label: 'Сила регуляризації (C)',
      short:
        'C — обернена сила регуляризації. Менше C → простіша модель, більше C → сильніше підлаштування під дані.',
      kind: 'number',
      min: 0.001,
      max: 1000,
      step: 0.001,
      logScale: true,
      default: 1.0,
      tier: 'primary',
    },
    {
      name: 'penalty',
      label: 'Тип регуляризації',
      short:
        'Визначає, як модель штрафує великі коефіцієнти. L2 — квадрат норми, L1 — абсолютна норма.',
      kind: 'select',
      options: [
        { value: 'l2', label: 'L2 (Ridge)' },
        { value: 'l1', label: 'L1 (Lasso)' },
        // 'none' виключено у Фазі 0.
        // Phase 0 pinned: Pyodide 0.27.5 → scikit-learn 1.6.1, де penalty='l1'/'l2' валідний.
        // Якщо оновлюємо до sklearn >= 1.8, треба мігрувати UI з penalty на l1_ratio/C
        // (penalty deprecated з 1.8).
      ],
      default: 'l2',
      tier: 'primary',
    },
    {
      name: 'max_iter',
      label: 'Максимум ітерацій',
      short:
        'Скільки кроків оптимізації дозволено моделі. Якщо модель не сходиться — збільш це значення.',
      kind: 'int',
      min: 100,
      max: 5000,
      step: 100,
      default: 2000, // 2000, не 1000: solver='saga' потребує більше ітерацій
      tier: 'advanced',
    },
  ],
  fixedParams: {
    solver: 'saga', // підтримує L1 і L2; дефолтний lbfgs не підтримує L1
    random_state: 42,
  },
  // Ф1: + proba-surface (LogReg має predict_proba). coefficients — Ф2.
  extras: ['decision-boundary', 'proba-surface'],
  cost: 'fast',
  presets: ['logreg-underfit', 'logreg-balanced', 'logreg-overfit'],
}
