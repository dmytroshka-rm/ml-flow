import type { PresetSpec } from '../types'

const ds = {
  datasetId: 'sine-wave',
  datasetParams: { n_samples: 200, noise: 0.2 },
  preprocessing: { polynomialDegree: 12, scaler: 'standard' as const },
}

export const lassoPresets: PresetSpec[] = [
  {
    id: 'lasso-weak',
    algorithmId: 'lasso',
    title: 'Слабка регуляризація',
    story: 'alpha=0.001 майже не занулює коефіцієнтів — крива гнучка.',
    state: { ...ds, params: { alpha: 0.001 } },
  },
  {
    id: 'lasso-balanced',
    algorithmId: 'lasso',
    title: 'Збалансовано',
    story: 'alpha=0.1 занулює зайві поліноміальні члени, лишаючи прості — плавна крива.',
    state: { ...ds, params: { alpha: 0.1 } },
  },
  {
    id: 'lasso-strong',
    algorithmId: 'lasso',
    title: 'Сильна регуляризація',
    story: 'alpha=10 занулює майже все — модель стає майже константою, недонавчання.',
    state: { ...ds, params: { alpha: 10 } },
  },
]
