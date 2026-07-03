import type { RunResult, TaskType } from '../registry/types'

export interface VizTab {
  id: string
  label: string
}

// Ф4: чиста функція лишається без імпорту реєстру — метадані алгоритму приходять аргументом.
export interface VizAlgoMeta {
  paramNames: string[]
}

/** Набір вкладок за задачею + наявними extras + метаданими алгоритму. Чиста функція. */
export function buildVizTabs(
  task: TaskType,
  extras?: RunResult['extras'],
  algoMeta?: VizAlgoMeta,
): VizTab[] {
  if (task === 'clustering') {
    const tabs: VizTab[] = [
      { id: 'cluster', label: 'Кластери' },
      { id: 'metrics', label: 'Метрики' },
    ]
    if (extras?.silhouette) tabs.push({ id: 'silhouette', label: 'Силует' })
    // Elbow — capability за наявністю параметра n_clusters (KMeans/Agglomerative).
    if (algoMeta?.paramNames.includes('n_clusters')) tabs.push({ id: 'elbow', label: 'Підібрати k' })
    return tabs
  }
  if (task === 'dim-reduction') {
    const tabs: VizTab[] = [
      { id: 'projection', label: 'Проєкція' },
      { id: 'metrics', label: 'Метрики' },
    ]
    if (extras?.explainedVariance) tabs.push({ id: 'explained-variance', label: 'Пояснена дисперсія' })
    return tabs
  }

  const tabs: VizTab[] = []
  if (task === 'regression') {
    tabs.push({ id: 'regression', label: 'Графік моделі' })
    tabs.push({ id: 'metrics', label: 'Метрики' })
  } else {
    tabs.push({ id: 'decision-boundary', label: 'Межа рішень' })
    tabs.push({ id: 'metrics', label: 'Метрики і матриця' })
    if (extras?.rocCurve) tabs.push({ id: 'roc-pr', label: 'ROC / PR' })
  }
  // Криві (validation/learning/CV) — для всіх supervised (гейт за task, не за extra).
  tabs.push({ id: 'curves', label: 'Криві' })
  if (extras?.treeStructure) tabs.push({ id: 'tree', label: 'Дерево' })
  if (extras?.featureImportance) tabs.push({ id: 'fi', label: 'Важливість ознак' })
  if (extras?.coefficients) tabs.push({ id: 'coef', label: 'Коефіцієнти' })
  if (extras?.lossCurve) tabs.push({ id: 'loss', label: 'Крива втрат' })
  return tabs
}
