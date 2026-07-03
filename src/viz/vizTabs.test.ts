import { describe, it, expect } from 'vitest'
import { buildVizTabs } from './buildVizTabs'
import type { RunResult } from '../registry/types'

const ids = (
  extras: RunResult['extras'],
  task: 'classification' | 'regression' | 'clustering' | 'dim-reduction',
  paramNames: string[] = [],
) => buildVizTabs(task, extras, { paramNames }).map((t) => t.id)

describe('buildVizTabs', () => {
  it('regression без extras → графік моделі + метрики + криві', () => {
    expect(ids({}, 'regression')).toEqual(['regression', 'metrics', 'curves'])
  })

  it('regression не містить tree/fi/loss без відповідних extras', () => {
    const tabs = ids({}, 'regression')
    expect(tabs).not.toContain('tree')
    expect(tabs).not.toContain('fi')
    expect(tabs).not.toContain('loss')
  })

  it('classification базово — межа + метрики + криві (без ROC без rocCurve)', () => {
    expect(ids({}, 'classification')).toEqual(['decision-boundary', 'metrics', 'curves'])
  })

  it('ROC зʼявляється лише за наявності rocCurve', () => {
    const withRoc = ids(
      { rocCurve: { fpr: new Float64Array(), tpr: new Float64Array(), auc: 0.9 } },
      'classification',
    )
    expect(withRoc).toContain('roc-pr')
  })

  it('extra-вкладки зʼявляються за наявності extras (tree/fi/coef/loss)', () => {
    const tabs = ids(
      {
        treeStructure: { nodeId: 0, samples: 1, value: { kind: 'regression', prediction: 0 } },
        featureImportance: { names: ['a'], values: [1] },
        coefficients: { names: ['a'], values: [1], intercept: 0, aggregation: 'none' },
        lossCurve: [1, 0.5],
      },
      'regression',
    )
    expect(tabs).toEqual(expect.arrayContaining(['tree', 'fi', 'coef', 'loss']))
  })

  it('clustering без extras → лише кластери + метрики', () => {
    expect(ids({}, 'clustering')).toEqual(['cluster', 'metrics'])
  })

  it('clustering + silhouette → додає вкладку силует', () => {
    const tabs = ids(
      { silhouette: { values: new Float64Array([0.5]), avg: 0.5 } },
      'clustering',
    )
    expect(tabs).toEqual(['cluster', 'metrics', 'silhouette'])
  })

  it('clustering не містить tree/fi/coef/loss', () => {
    const tabs = ids({ featureImportance: { names: ['a'], values: [1] } }, 'clustering')
    expect(tabs).not.toContain('fi')
    expect(tabs).not.toContain('tree')
  })

  it('dim-reduction без extras → лише проєкція + метрики', () => {
    expect(ids({}, 'dim-reduction')).toEqual(['projection', 'metrics'])
  })

  it('dim-reduction + explainedVariance → додає вкладку', () => {
    const tabs = ids(
      { explainedVariance: { ratios: [0.5, 0.3], cumulative: [0.5, 0.8] } },
      'dim-reduction',
    )
    expect(tabs).toEqual(['projection', 'metrics', 'explained-variance'])
  })

  // ─── Ф4: криві та elbow ───────────────────────────────────────────────
  it('Криві присутні для всіх supervised, немає для unsupervised', () => {
    expect(ids({}, 'classification')).toContain('curves')
    expect(ids({}, 'regression')).toContain('curves')
    expect(ids({}, 'clustering')).not.toContain('curves')
    expect(ids({}, 'dim-reduction')).not.toContain('curves')
  })

  it('elbow — лише для кластеризатора з параметром n_clusters', () => {
    expect(ids({}, 'clustering', ['n_clusters', 'init'])).toContain('elbow')
    expect(ids({}, 'clustering', ['eps', 'min_samples'])).not.toContain('elbow')
    // supervised з n_clusters (гіпотетично) elbow не отримує — гейт лише в clustering-гілці
    expect(ids({}, 'classification', ['n_clusters'])).not.toContain('elbow')
  })
})
