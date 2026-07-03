import type { AlgorithmSpec, DatasetSpec, PresetSpec, TaskType } from './types'
import { logisticRegression } from './algorithms/logistic-regression'
import { knnClassifier } from './algorithms/knn-classifier'
import { svmClassifier } from './algorithms/svm-classifier'
import { decisionTreeClassifier } from './algorithms/decision-tree-classifier'
import { randomForestClassifier } from './algorithms/random-forest-classifier'
import { gradientBoostingClassifier } from './algorithms/gradient-boosting-classifier'
import { naiveBayes } from './algorithms/naive-bayes'
import { mlpClassifier } from './algorithms/mlp-classifier'
import { linearRegression } from './algorithms/linear-regression'
import { ridge } from './algorithms/ridge'
import { lasso } from './algorithms/lasso'
import { knnRegressor } from './algorithms/knn-regressor'
import { decisionTreeRegressor } from './algorithms/decision-tree-regressor'
import { randomForestRegressor } from './algorithms/random-forest-regressor'
import { gradientBoostingRegressor } from './algorithms/gradient-boosting-regressor'
import { svr } from './algorithms/svr'
import { kmeans } from './algorithms/kmeans'
import { dbscan } from './algorithms/dbscan'
import { agglomerative } from './algorithms/agglomerative'
import { gaussianMixture } from './algorithms/gaussian-mixture'
import { pca } from './algorithms/pca'
import { tsne } from './algorithms/tsne'
import { moonsDataset } from './datasets/moons'
import { circlesDataset } from './datasets/circles'
import { blobsDataset } from './datasets/blobs'
import { classificationNdDataset } from './datasets/classification-nd'
import { regression1dDataset } from './datasets/regression-1d'
import { sineWaveDataset } from './datasets/sine-wave'
import { regressionNdDataset } from './datasets/regression-nd'
import { irisDataset } from './datasets/iris'
import { wineDataset } from './datasets/wine'
import { breastCancerDataset } from './datasets/breast-cancer'
import { diabetesDataset } from './datasets/diabetes'
import { anisotropicBlobsDataset } from './datasets/anisotropic-blobs'
import { variedBlobsDataset } from './datasets/varied-blobs'
import { swissRollDataset } from './datasets/swiss-roll'
import { digitsDataset } from './datasets/digits'
import { PRESETS as presetList } from './presets'

export const ALGORITHMS: AlgorithmSpec[] = [
  // Класифікація
  logisticRegression,
  knnClassifier,
  svmClassifier,
  decisionTreeClassifier,
  randomForestClassifier,
  gradientBoostingClassifier,
  naiveBayes,
  mlpClassifier,
  // Регресія
  linearRegression,
  ridge,
  lasso,
  knnRegressor,
  decisionTreeRegressor,
  randomForestRegressor,
  gradientBoostingRegressor,
  svr,
  // Кластеризація
  kmeans,
  dbscan,
  agglomerative,
  gaussianMixture,
  // Зниження розмірності
  pca,
  tsne,
]
export const DATASETS: DatasetSpec[] = [
  moonsDataset,
  circlesDataset,
  blobsDataset,
  classificationNdDataset,
  regression1dDataset,
  sineWaveDataset,
  regressionNdDataset,
  irisDataset,
  wineDataset,
  breastCancerDataset,
  diabetesDataset,
  anisotropicBlobsDataset,
  variedBlobsDataset,
  swissRollDataset,
  digitsDataset,
]
export const PRESETS: PresetSpec[] = presetList

// Рантайм-датасети (Ф5, CSV): не в статичному реєстрі, реєструються з csvStore під час сесії.
const runtimeDatasets = new Map<string, DatasetSpec>()

export function registerRuntimeDataset(spec: DatasetSpec): void {
  runtimeDatasets.set(spec.id, spec)
}
export function unregisterRuntimeDataset(id: string): void {
  runtimeDatasets.delete(id)
}
export function hasDataset(id: string): boolean {
  return runtimeDatasets.has(id) || DATASETS.some((d) => d.id === id)
}

/** Датасети, сумісні з задачею алгоритму (для фільтра селектора у DatasetPanel). Вкл. рантайм-CSV. */
export function getDatasetsForTask(task: TaskType): DatasetSpec[] {
  const runtime = [...runtimeDatasets.values()].filter((d) => d.task.includes(task))
  return [...DATASETS.filter((d) => d.task.includes(task)), ...runtime]
}

export function getAlgorithm(id: string): AlgorithmSpec {
  const algo = ALGORITHMS.find((a) => a.id === id)
  if (!algo) throw new Error(`Невідомий алгоритм: ${id}`)
  return algo
}

export function getDataset(id: string): DatasetSpec {
  const dataset = DATASETS.find((d) => d.id === id) ?? runtimeDatasets.get(id)
  if (!dataset) throw new Error(`Невідомий датасет: ${id}`)
  return dataset
}

export function groupAlgorithmsByTask(): Record<TaskType, AlgorithmSpec[]> {
  const groups: Record<TaskType, AlgorithmSpec[]> = {
    classification: [],
    regression: [],
    clustering: [],
    'dim-reduction': [],
  }
  for (const algo of ALGORITHMS) groups[algo.task].push(algo)
  return groups
}

export {
  hasAlgorithmContent,
  getAlgorithmContent,
  hasParamContent,
  getParamContent,
  getMetricContent,
} from './content'
export { getPresetsForAlgorithm, getPreset } from './presets'
export { validateParamValue, coerceParamValue } from './validate'
export {
  CONCEPTS,
  listConcepts,
  getConcept,
  getConceptContent,
  type ConceptMeta,
} from './concepts'
