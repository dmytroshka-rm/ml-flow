import type { AlgorithmSpec } from '../types'

export const svmClassifier: AlgorithmSpec = {
  id: 'svm-classifier',
  title: 'Метод опорних векторів',
  titleEn: 'Support Vector Machine',
  tagline: 'Шукає межу з максимальним відступом; ядра дають нелінійні межі',
  task: 'classification',
  category: 'svm',
  sklearnClass: 'sklearn.svm.SVC',
  params: [
    {
      name: 'kernel',
      label: 'Ядро',
      short:
        'Функція, що визначає форму межі. linear — пряма; rbf/poly/sigmoid — нелінійні.',
      kind: 'select',
      options: [
        { value: 'rbf', label: 'RBF (радіальне)' },
        { value: 'linear', label: 'Лінійне' },
        { value: 'poly', label: 'Поліноміальне' },
        { value: 'sigmoid', label: 'Сигмоїдне' },
      ],
      default: 'rbf',
      tier: 'primary',
    },
    {
      name: 'C',
      label: 'Штраф за помилки (C)',
      short:
        'Компроміс між шириною відступу і кількістю помилок. Мале C — ширший відступ, більше помилок; велике C — вужчий, точніше.',
      kind: 'number',
      min: 0.01,
      max: 1000,
      step: 0.01,
      logScale: true,
      default: 1.0,
      tier: 'primary',
    },
    {
      name: 'gamma',
      label: 'Радіус впливу (gamma)',
      short:
        'Наскільки далеко сягає вплив однієї точки. Велике gamma — локальні звивисті межі (перенавчання), мале — гладкі.',
      kind: 'number',
      min: 0.001,
      max: 100,
      step: 0.001,
      logScale: true,
      default: 1.0,
      tier: 'primary',
      visibleWhen: { param: 'kernel', in: ['rbf', 'poly', 'sigmoid'] },
    },
    {
      name: 'degree',
      label: 'Степінь полінома',
      short: 'Степінь поліноміального ядра. Вищий степінь — складніша межа.',
      kind: 'int',
      min: 2,
      max: 10,
      step: 1,
      default: 3,
      tier: 'primary',
      visibleWhen: { param: 'kernel', in: ['poly'] },
    },
  ],
  // probability=true → потрібне для proba-surface/ROC. sklearn 1.6.1 OK (I1); TODO Ф2: CalibratedClassifierCV.
  fixedParams: { probability: true, random_state: 42 },
  extras: ['decision-boundary', 'proba-surface'],
  cost: 'medium',
  presets: ['svm-underfit', 'svm-balanced', 'svm-overfit'],
}
