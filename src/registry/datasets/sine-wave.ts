import type { DatasetSpec } from '../types'

export const sineWaveDataset: DatasetSpec = {
  id: 'sine-wave',
  title: 'Синусоїда з шумом',
  task: ['regression'],
  kind: 'generator',
  // Власний генератор у runner: y = sin(3x) + N(0, noise), x ~ U(-2.5, 2.5).
  generator: {
    fn: '__sine_wave__',
    params: [
      {
        name: 'n_samples',
        label: 'Кількість точок',
        short: 'Загальна кількість точок у датасеті.',
        kind: 'int',
        min: 50,
        max: 1000,
        step: 50,
        default: 200,
        tier: 'primary',
      },
      {
        name: 'noise',
        label: 'Рівень шуму',
        short: 'Стандартне відхилення шуму навколо синусоїди.',
        kind: 'number',
        min: 0,
        max: 1,
        step: 0.05,
        default: 0.2,
        tier: 'primary',
      },
    ],
    fixedParams: { random_state: 42 },
  },
  description:
    'Нелінійна синусоїда з шумом — ключовий датасет для поліноміальної регресії: степінь 1/3/15 наочно показує недо- і перенавчання.',
  targetNameUk: 'sin(3x) + шум',
  nFeatures: 1,
  maxSamples: 1000,
}
