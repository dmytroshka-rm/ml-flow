import type { PresetSpec } from '../types'

// Лінійна модель → under/over-fitting керується polynomialDegree на sine-wave (візитівка Ф2).
const ds = { datasetId: 'sine-wave', datasetParams: { n_samples: 200, noise: 0.2 } }

export const linearRegressionPresets: PresetSpec[] = [
  {
    id: 'linreg-underfit',
    algorithmId: 'linear-regression',
    title: 'Недонавчання',
    story: 'Степінь 1 — пряма не може повторити синусоїду; велика помилка, R² близький до нуля.',
    state: { ...ds, preprocessing: { polynomialDegree: 1, scaler: 'standard' } },
  },
  {
    id: 'linreg-balanced',
    algorithmId: 'linear-regression',
    title: 'Збалансовано',
    story: 'Степінь 3 достатній, щоб вловити основний вигин синусоїди без гонитви за шумом.',
    state: { ...ds, preprocessing: { polynomialDegree: 3, scaler: 'standard' } },
  },
  {
    id: 'linreg-overfit',
    algorithmId: 'linear-regression',
    title: 'Перенавчання',
    story: 'Степінь 15 звивається за кожною шумною точкою — на краях крива «вибухає». Класична візитівка.',
    state: { ...ds, preprocessing: { polynomialDegree: 15, scaler: 'standard' } },
  },
]
