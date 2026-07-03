import { describe, it, expect, beforeEach } from 'vitest'
import { useHistoryStore, dedupKey, buildRestoreUrl, type HistoryInput } from './historyStore'

function input(over: Partial<HistoryInput> = {}): HistoryInput {
  return {
    algorithmId: 'svm-classifier',
    algorithmName: 'SVM',
    datasetId: 'moons',
    datasetName: 'Місяці',
    datasetKind: 'generator',
    qs: 'a.C=10',
    metrics: { accuracy: 0.9 },
    primaryMetricKey: 'accuracy',
    primaryMetricValue: 0.9,
    ...over,
  }
}

describe('historyStore', () => {
  beforeEach(() => useHistoryStore.getState().clear())

  it('dedupKey включає algo|kind|(fp|dataset)|qs', () => {
    expect(dedupKey({ algorithmId: 'a', datasetKind: 'generator', datasetId: 'moons', qs: 'x' })).toBe(
      'a|generator|moons|x',
    )
    expect(
      dedupKey({ algorithmId: 'a', datasetKind: 'csv', csvFingerprint: 'fp1', datasetId: 'csv:1', qs: 'x' }),
    ).toBe('a|csv|fp1|x')
  })

  it('buildRestoreUrl', () => {
    expect(buildRestoreUrl({ algorithmId: 'svm-classifier', qs: 'a.C=10' })).toBe(
      '/playground/svm-classifier?a.C=10',
    )
    expect(buildRestoreUrl({ algorithmId: 'kmeans', qs: '' })).toBe('/playground/kmeans')
  })

  it('дедуп: той самий стан підряд не дублюється', () => {
    const s = useHistoryStore.getState()
    s.record(input({ qs: 'a.C=10' }))
    s.record(input({ qs: 'a.C=10' }))
    expect(useHistoryStore.getState().entries).toHaveLength(1)
    s.record(input({ qs: 'a.C=20' }))
    expect(useHistoryStore.getState().entries).toHaveLength(2)
  })

  it('cap: НЕзакріплених не більше 200; закріплений переживає флуд', () => {
    const s = useHistoryStore.getState()
    s.record(input({ qs: 'pinned-one' }))
    const pinnedId = useHistoryStore.getState().entries[0]!.id
    s.togglePin(pinnedId)
    for (let i = 0; i < 250; i++) s.record(input({ qs: `run-${i}` }))
    const entries = useHistoryStore.getState().entries
    const unpinned = entries.filter((e) => !e.pinned)
    expect(unpinned.length).toBeLessThanOrEqual(200)
    expect(entries.some((e) => e.id === pinnedId && e.pinned)).toBe(true) // не витіснено
  })
})
