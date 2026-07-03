import { describe, it, expect } from 'vitest'
import { extractMetricShort } from './metricShort'
import { getMetricContent } from '../registry'

const METRIC_KEYS = [
  'accuracy', 'precision_macro', 'recall_macro', 'f1_macro', 'roc_auc',
  'r2', 'rmse', 'mae', 'mse',
  'silhouette', 'davies_bouldin', 'calinski_harabasz', 'inertia', 'ari', 'nmi',
  'explained_variance', 'trustworthiness',
]

describe('extractMetricShort', () => {
  it('усі 17 метрик мають непорожній короткий текст без markdown-сміття', () => {
    for (const key of METRIC_KEYS) {
      const md = getMetricContent(key)
      expect(md, key).toBeTruthy()
      const short = extractMetricShort(md!)
      expect(short.length, key).toBeGreaterThan(0)
      expect(short, key).not.toMatch(/^#/) // без заголовка
      expect(short, key).not.toContain('](') // без markdown-лінків
    }
  })

  it('чистить розмітку і клампить довжину', () => {
    const md = '# Заголовок\n\n**Жирний** текст із `code` і [лінком](/x) та $x^2$.'
    const short = extractMetricShort(md)
    expect(short).toBe('Жирний текст із code і лінком та x^2.')
    expect(extractMetricShort('a'.repeat(400)).length).toBeLessThanOrEqual(201)
  })
})
