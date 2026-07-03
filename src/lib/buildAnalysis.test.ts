import { describe, it, expect } from 'vitest'
import {
  sweepableParams,
  sweepValues,
  elbowValues,
  defaultSweepParam,
  scoringFor,
  estimatedFits,
  analysisAutoAllowed,
  buildCurveRequest,
  buildElbowRequest,
  analysisCacheKey,
} from './buildAnalysis'
import { getAlgorithm } from '../registry'
import { buildCoreState } from '../store/playgroundStore'
import type { NumberParamSpec } from '../registry/types'

const logParam: NumberParamSpec = {
  name: 'C', label: 'C', short: '', kind: 'number',
  min: 0.01, max: 100, step: 0.01, default: 1, tier: 'primary', logScale: true,
}

describe('buildAnalysis — sweepable / values', () => {
  it('sweepableParams: числові з діапазоном; select/bool виключено', () => {
    const svm = getAlgorithm('svm-classifier')
    const names = sweepableParams(svm).map((p) => p.name)
    expect(names).toContain('C')
    expect(names).toContain('gamma')
    expect(names).not.toContain('kernel') // select
  })

  it('max_depth (noneable-int) — свіпабельний', () => {
    const dt = getAlgorithm('decision-tree-classifier')
    expect(sweepableParams(dt).map((p) => p.name)).toContain('max_depth')
  })

  it('logScale → геометрична сітка, зростаюча, у межах min/max', () => {
    const v = sweepValues(logParam, { count: 8 })
    expect(v).toHaveLength(8)
    expect(v[0]).toBeCloseTo(0.01, 5)
    expect(v[v.length - 1]).toBeCloseTo(100, 3)
    for (let i = 1; i < v.length; i++) expect(v[i]!).toBeGreaterThan(v[i - 1]!)
  })

  it('logScale з min<=0 → throw', () => {
    expect(() => sweepValues({ ...logParam, min: 0 })).toThrow()
  })

  it('int-параметр → round + unique у межах', () => {
    const degree = sweepableParams(getAlgorithm('svm-classifier')).find((p) => p.name === 'degree')!
    const v = sweepValues(degree, { count: 8 })
    expect(v.every((x) => Number.isInteger(x))).toBe(true)
    expect(new Set(v).size).toBe(v.length) // унікальні
    expect(Math.min(...v)).toBeGreaterThanOrEqual(degree.min)
    expect(Math.max(...v)).toBeLessThanOrEqual(degree.max)
  })

  it('maxOverride клампить верхню межу (fold-size guard)', () => {
    const knn = sweepableParams(getAlgorithm('knn-classifier')).find((p) => p.name === 'n_neighbors')!
    const v = sweepValues(knn, { maxOverride: 12 })
    expect(Math.max(...v)).toBeLessThanOrEqual(12)
  })

  it('elbowValues клампить k ≤ min(max, 10, nSamples−1)', () => {
    const kp = sweepableParams(getAlgorithm('kmeans')).find((p) => p.name === 'n_clusters')!
    expect(Math.max(...elbowValues(kp, 6))).toBeLessThanOrEqual(5) // nSamples-1
    expect(Math.max(...elbowValues(kp, 1000))).toBeLessThanOrEqual(10)
  })

  it('defaultSweepParam / scoringFor', () => {
    expect(defaultSweepParam(getAlgorithm('svm-classifier'))).toBeTruthy()
    expect(scoringFor('classification')).toBe('accuracy')
    expect(scoringFor('regression')).toBe('r2')
  })
})

describe('buildAnalysis — budget', () => {
  it('estimatedFits за kind', () => {
    expect(
      estimatedFits({ kind: 'validation-curve', scoring: 'accuracy', cv: { folds: 5 }, sweep: { param: 'C', values: [1, 2, 3], valueKind: 'number' } }),
    ).toBe(15)
    expect(estimatedFits({ kind: 'cv-scores', scoring: 'r2', cv: { folds: 5 } })).toBe(5)
  })

  it('slow / над budget → auto заборонено', () => {
    const req = { kind: 'validation-curve' as const, scoring: 'accuracy' as const, cv: { folds: 5 }, sweep: { param: 'C', values: [1, 2, 3], valueKind: 'number' as const } }
    expect(analysisAutoAllowed(getAlgorithm('svm-classifier'), 300, req)).toBe(true)
    expect(analysisAutoAllowed(getAlgorithm('tsne'), 300, req)).toBe(false) // slow
    expect(analysisAutoAllowed(getAlgorithm('svm-classifier'), 5000, req)).toBe(false) // >1500
  })
})

describe('buildAnalysis — cache key', () => {
  it('ключ НЕ залежить від значення свіп-параметра', () => {
    const algo = getAlgorithm('svm-classifier')
    const s1 = buildCoreState('svm-classifier', { params: { C: 1 } })
    const s2 = buildCoreState('svm-classifier', { params: { C: 50 } })
    const req = buildCurveRequest(s1, algo, 'validation-curve', 'C')!
    expect(analysisCacheKey(s1, algo, req)).toBe(analysisCacheKey(s2, algo, req))
  })

  it('ключ ЗАЛЕЖИТЬ від scaler та іншого параметра', () => {
    const algo = getAlgorithm('svm-classifier')
    const base = buildCoreState('svm-classifier')
    const scaled = buildCoreState('svm-classifier', { preprocessing: { scaler: 'minmax' } })
    const otherParam = buildCoreState('svm-classifier', { params: { gamma: 5 } })
    const req = buildCurveRequest(base, algo, 'validation-curve', 'C')!
    expect(analysisCacheKey(base, algo, req)).not.toBe(analysisCacheKey(scaled, algo, req))
    expect(analysisCacheKey(base, algo, req)).not.toBe(analysisCacheKey(otherParam, algo, req))
  })

  it('elbow-запит для kmeans має валідні значення', () => {
    const algo = getAlgorithm('kmeans')
    const state = buildCoreState('kmeans')
    const req = buildElbowRequest(state, algo)
    expect(req?.kind).toBe('elbow')
    expect(req && 'sweep' in req && req.sweep.param).toBe('n_clusters')
  })
})
