// Реєстр наскрізних концептів розділу «Навчання» (Ф4). Контент — у content/concepts/*.md.

export interface ConceptMeta {
  id: string
  title: string
}

// Порядок = порядок у змісті (09-content.md).
export const CONCEPTS: ConceptMeta[] = [
  { id: 'what-is-ml', title: 'Що таке машинне навчання' },
  { id: 'train-test-split', title: 'Розбиття на train/test і витік даних' },
  { id: 'overfitting', title: 'Пере- і недонавчання (bias–variance)' },
  { id: 'cross-validation', title: 'Крос-валідація (K-Fold)' },
  { id: 'classification-metrics', title: 'Метрики класифікації' },
  { id: 'regression-metrics', title: 'Метрики регресії' },
  { id: 'clustering-metrics', title: 'Метрики кластеризації' },
  { id: 'feature-scaling', title: 'Масштабування ознак' },
  { id: 'curse-of-dimensionality', title: 'Прокляття розмірності' },
  { id: 'ensembles', title: 'Ансамблі: бегінг і бустинг' },
]

const conceptContent = import.meta.glob('../content/concepts/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

export function listConcepts(): ConceptMeta[] {
  return CONCEPTS
}

export function getConcept(id: string): ConceptMeta | undefined {
  return CONCEPTS.find((c) => c.id === id)
}

export function getConceptContent(id: string): string | undefined {
  return conceptContent[`../content/concepts/${id}.md`]
}
