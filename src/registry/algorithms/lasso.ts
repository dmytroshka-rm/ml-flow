import type { AlgorithmSpec } from '../types'

export const lasso: AlgorithmSpec = {
  id: 'lasso',
  title: 'Лассо',
  titleEn: 'Lasso',
  tagline: 'Лінійна регресія з L1-штрафом; занулює зайві ознаки',
  task: 'regression',
  category: 'linear',
  sklearnClass: 'sklearn.linear_model.Lasso',
  params: [
    {
      name: 'alpha',
      label: 'Сила регуляризації (alpha)',
      short: 'L1-штраф. Більше alpha — більше коефіцієнтів занулюється (відбір ознак).',
      kind: 'number',
      min: 0.001,
      max: 100,
      step: 0.001,
      logScale: true,
      default: 1.0,
      tier: 'primary',
    },
  ],
  // random_state НЕ ставимо: діє лише за selection='random'; default 'cyclic' детермінований.
  fixedParams: { max_iter: 5000 },
  extras: ['regression-curve', 'coefficients'],
  cost: 'fast',
  presets: ['lasso-weak', 'lasso-balanced', 'lasso-strong'],
}
