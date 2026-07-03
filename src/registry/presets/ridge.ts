import type { PresetSpec } from '../types'

// Ridge на sine-wave з високим поліномом: alpha приборкує «вибух» коефіцієнтів.
const ds = {
  datasetId: 'sine-wave',
  datasetParams: { n_samples: 200, noise: 0.2 },
  preprocessing: { polynomialDegree: 12, scaler: 'standard' as const },
}

export const ridgePresets: PresetSpec[] = [
  {
    id: 'ridge-weak',
    algorithmId: 'ridge',
    title: 'Слабка регуляризація',
    story: 'alpha=0.001 майже не стримує поліном 12 — крива звивиста, як у звичайного МНК.',
    state: { ...ds, params: { alpha: 0.001 } },
  },
  {
    id: 'ridge-balanced',
    algorithmId: 'ridge',
    title: 'Збалансовано',
    story: 'alpha=1 згладжує коефіцієнти — поліном 12 дає плавну криву близько до синусоїди.',
    state: { ...ds, params: { alpha: 1 } },
  },
  {
    id: 'ridge-strong',
    algorithmId: 'ridge',
    title: 'Сильна регуляризація',
    story: 'alpha=1000 занадто стискає коефіцієнти — крива майже пряма, недонавчання.',
    state: { ...ds, params: { alpha: 1000 } },
  },
]
