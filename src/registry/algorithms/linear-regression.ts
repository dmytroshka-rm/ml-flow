import type { AlgorithmSpec } from '../types'

export const linearRegression: AlgorithmSpec = {
  id: 'linear-regression',
  title: 'Лінійна регресія',
  titleEn: 'Linear Regression',
  tagline: 'Проводить пряму (чи площину) методом найменших квадратів',
  task: 'regression',
  category: 'linear',
  sklearnClass: 'sklearn.linear_model.LinearRegression',
  // Без гіперпараметрів — це навчальний момент. Нелінійність — через polynomialDegree у передобробці.
  params: [],
  fixedParams: {},
  extras: ['regression-curve', 'coefficients'],
  cost: 'fast',
  presets: ['linreg-underfit', 'linreg-balanced', 'linreg-overfit'],
}
