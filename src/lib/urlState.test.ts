import { describe, it, expect } from 'vitest'
import { encodeState, decodeState, resolveInitPatch } from './urlState'
import { buildCoreState } from '../store/playgroundStore'
import { getPreset } from '../registry'

describe('urlState round-trip', () => {
  it('дифи від дефолтів кодуються і декодуються назад', () => {
    const core = buildCoreState('svm-classifier', {
      params: { kernel: 'poly', C: 10, degree: 4 },
      preprocessing: { scaler: 'minmax', polynomialDegree: 1 },
      split: { testSize: 0.4, randomState: 7, stratify: false },
      datasetRandomState: 123,
    })
    const qs = encodeState(core)
    const decoded = decodeState(qs, 'svm-classifier')
    const rebuilt = buildCoreState('svm-classifier', decoded)

    expect(rebuilt.params.kernel).toBe('poly')
    expect(Number(rebuilt.params.C)).toBe(10)
    expect(rebuilt.params.degree).toBe(4)
    expect(rebuilt.preprocessing.scaler).toBe('minmax')
    expect(rebuilt.split.testSize).toBe(0.4)
    expect(rebuilt.split.randomState).toBe(7)
    expect(rebuilt.split.stratify).toBe(false)
    expect(rebuilt.datasetRandomState).toBe(123)
  })

  it('приховані (visibleWhen) параметри не серіалізуються', () => {
    // kernel=linear → gamma/degree приховані.
    const core = buildCoreState('svm-classifier', { params: { kernel: 'linear' } })
    const qs = encodeState(core)
    expect(qs).not.toContain('a.gamma')
    expect(qs).not.toContain('a.degree')
  })

  it('дефолтні значення не пишуться в URL', () => {
    const core = buildCoreState('logistic-regression')
    expect(encodeState(core)).toBe('')
  })
})

describe('decodeState — total (I4): невалідний вхід не кидає', () => {
  it('нечислове a.C → ігнор (дефолт після normalize)', () => {
    const decoded = decodeState('?a.C=abc', 'logistic-regression')
    const rebuilt = buildCoreState('logistic-regression', decoded)
    expect(Number(rebuilt.params.C)).toBe(1)
  })

  it('fx=fy → normalize розводить їх', () => {
    const decoded = decodeState('?d=classification-nd&d.n_features=5&fx=1&fy=1', 'logistic-regression')
    const rebuilt = buildCoreState('logistic-regression', decoded)
    expect(rebuilt.featureX).not.toBe(rebuilt.featureY)
  })

  it('невалідний select a.kernel=bad → default', () => {
    const decoded = decodeState('?a.kernel=bad', 'svm-classifier')
    const rebuilt = buildCoreState('svm-classifier', decoded)
    expect(rebuilt.params.kernel).toBe('rbf')
  })

  it('feature-індекс поза межами fx=999 → кламп', () => {
    const decoded = decodeState('?fx=999', 'logistic-regression')
    const rebuilt = buildCoreState('logistic-regression', decoded)
    expect(rebuilt.featureX).toBeLessThan(2)
  })

  it('невалідний датасет у d= → дефолтний сумісний', () => {
    const decoded = decodeState('?d=nonexistent', 'logistic-regression')
    expect(decoded.datasetId).toBe('moons')
  })

  it('порожній рядок → порожній partial (лише datasetId)', () => {
    expect(() => decodeState('', 'knn-classifier')).not.toThrow()
  })
})

describe('resolveInitPatch — ?preset= (Ф4)', () => {
  it('валідний пресет застосовується поверх дефолтів', () => {
    const preset = getPreset('svm-overfit')!
    const patch = resolveInitPatch('?preset=svm-overfit', 'svm-classifier')
    const rebuilt = buildCoreState('svm-classifier', patch)
    // хоча б один параметр пресета проявився у стані
    const someParam = Object.keys(preset.state.params ?? {})[0]
    if (someParam) {
      expect(rebuilt.params[someParam]).toEqual(preset.state.params![someParam])
    }
    if (preset.state.datasetId) expect(rebuilt.datasetId).toBe(preset.state.datasetId)
  })

  it('чужий (не для цього алгоритму) пресет ігнорується', () => {
    const patch = resolveInitPatch('?preset=svm-overfit', 'logistic-regression')
    // без пресета patch дорівнює decodeState (лише datasetId)
    expect(patch).toEqual(decodeState('?preset=svm-overfit', 'logistic-regression'))
  })

  it('невалідний id пресета ігнорується', () => {
    const patch = resolveInitPatch('?preset=nonexistent', 'svm-classifier')
    expect(patch).toEqual(decodeState('?preset=nonexistent', 'svm-classifier'))
  })

  it('явний URL-параметр перемагає пресет', () => {
    const patch = resolveInitPatch('?preset=svm-overfit&a.C=0.01', 'svm-classifier')
    const rebuilt = buildCoreState('svm-classifier', patch)
    expect(Number(rebuilt.params.C)).toBe(0.01)
  })
})
