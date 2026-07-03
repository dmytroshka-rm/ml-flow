import { describe, it, expect, beforeEach } from 'vitest'
import { useCompareStore, bestSlotIds, metricRowKeys, type CompareSlot } from './compareStore'
import type { RunResult } from '../registry/types'

function slotWith(id: string, metrics: Record<string, number>): CompareSlot {
  return {
    id,
    algorithmId: 'svm-classifier',
    params: {},
    status: 'done',
    currentSpecHash: 'h',
    lastRunSpecHash: 'h',
    result: { metrics } as RunResult,
  }
}

describe('compareStore — чисті хелпери', () => {
  it('bestSlotIds: max для accuracy, min для rmse', () => {
    const slots = [slotWith('a', { accuracy: 0.8 }), slotWith('b', { accuracy: 0.95 })]
    expect(bestSlotIds(slots, 'accuracy')).toEqual(new Set(['b']))
    const reg = [slotWith('a', { rmse: 0.3 }), slotWith('b', { rmse: 0.1 })]
    expect(bestSlotIds(reg, 'rmse')).toEqual(new Set(['b']))
  })

  it('metricRowKeys: union УСПІШНИХ слотів (не intersection)', () => {
    const a = slotWith('a', { accuracy: 0.9, f1_macro: 0.8 })
    const b = slotWith('b', { accuracy: 0.85 }) // без f1
    expect(metricRowKeys([a, b])).toEqual(['accuracy', 'f1_macro'])
  })

  it('невдалий слот не додає ключів', () => {
    const ok = slotWith('a', { accuracy: 0.9 })
    const bad: CompareSlot = { ...slotWith('b', {}), status: 'error', result: undefined }
    expect(metricRowKeys([ok, bad])).toEqual(['accuracy'])
  })
})

describe('compareStore — дії', () => {
  beforeEach(() => useCompareStore.getState().initFor('classification'))

  it('addSlot додає слот; setSlotParams позначає dirty', () => {
    const s = useCompareStore.getState()
    s.addSlot('svm-classifier')
    let slots = useCompareStore.getState().slots
    expect(slots).toHaveLength(1)
    const id = slots[0]!.id
    useCompareStore.getState().setSlotParams(id, { C: 100 })
    slots = useCompareStore.getState().slots
    expect(slots[0]!.status).toBe('dirty')
    expect(slots[0]!.params.C).toBe(100)
  })

  it('setShared позначає ВСІ слоти dirty і бампить runId', () => {
    const s = useCompareStore.getState()
    s.addSlot('svm-classifier')
    s.addSlot('knn-classifier')
    const runId0 = useCompareStore.getState().runId
    useCompareStore.getState().setShared({ datasetRandomState: 7 })
    const st = useCompareStore.getState()
    expect(st.slots.every((x) => x.status === 'dirty')).toBe(true)
    expect(st.runId).toBeGreaterThan(runId0)
  })

  it('до 4 слотів', () => {
    const s = useCompareStore.getState()
    for (let i = 0; i < 6; i++) s.addSlot('svm-classifier')
    expect(useCompareStore.getState().slots).toHaveLength(4)
  })

  it('seedFromPlayground переносить алгоритм і параметри', () => {
    useCompareStore.getState().seedFromPlayground({
      algorithmId: 'knn-classifier',
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.2 },
      datasetRandomState: 42,
      params: { n_neighbors: 9 },
      preprocessing: { scaler: 'standard', polynomialDegree: 1 },
      split: { testSize: 0.25, randomState: 42, stratify: true },
      featureX: 0,
      featureY: 1,
      useAllFeatures: false,
      activeVizTab: 'decision-boundary',
      probaView: false,
    })
    const st = useCompareStore.getState()
    expect(st.slots).toHaveLength(1)
    expect(st.slots[0]!.algorithmId).toBe('knn-classifier')
    expect(st.slots[0]!.params.n_neighbors).toBe(9)
  })
})
