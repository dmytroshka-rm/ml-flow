import type { AlgorithmSpec } from '../types'

export const ridge: AlgorithmSpec = {
  id: 'ridge',
  title: 'Гребенева регресія',
  titleEn: 'Ridge',
  tagline: 'Лінійна регресія з L2-штрафом за великі коефіцієнти',
  task: 'regression',
  category: 'linear',
  sklearnClass: 'sklearn.linear_model.Ridge',
  params: [
    {
      name: 'alpha',
      label: 'Сила регуляризації (alpha)',
      short: 'L2-штраф за великі коефіцієнти. Більше alpha — простіша, згладженіша модель.',
      kind: 'number',
      min: 0.001,
      max: 1000,
      step: 0.001,
      logScale: true,
      default: 1.0,
      tier: 'primary',
    },
  ],
  // random_state НЕ ставимо: діє лише для solver sag/saga; default 'auto' детермінований.
  fixedParams: {},
  extras: ['regression-curve', 'coefficients'],
  cost: 'fast',
  presets: ['ridge-weak', 'ridge-balanced', 'ridge-strong'],
}
