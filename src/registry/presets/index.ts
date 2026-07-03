import type { PresetSpec } from '../types'
import { logisticRegressionPresets } from './logistic-regression'
import { knnClassifierPresets } from './knn-classifier'
import { svmClassifierPresets } from './svm-classifier'
import { decisionTreeClassifierPresets } from './decision-tree-classifier'
import { randomForestClassifierPresets } from './random-forest-classifier'
import { gradientBoostingClassifierPresets } from './gradient-boosting-classifier'
import { naiveBayesPresets } from './naive-bayes'
import { mlpClassifierPresets } from './mlp-classifier'
import { linearRegressionPresets } from './linear-regression'
import { ridgePresets } from './ridge'
import { lassoPresets } from './lasso'
import { knnRegressorPresets } from './knn-regressor'
import { decisionTreeRegressorPresets } from './decision-tree-regressor'
import { randomForestRegressorPresets } from './random-forest-regressor'
import { gradientBoostingRegressorPresets } from './gradient-boosting-regressor'
import { svrPresets } from './svr'
import { kmeansPresets } from './kmeans'
import { dbscanPresets } from './dbscan'
import { agglomerativePresets } from './agglomerative'
import { gaussianMixturePresets } from './gaussian-mixture'
import { pcaPresets } from './pca'
import { tsnePresets } from './tsne'

export const PRESETS: PresetSpec[] = [
  ...logisticRegressionPresets,
  ...knnClassifierPresets,
  ...svmClassifierPresets,
  ...decisionTreeClassifierPresets,
  ...randomForestClassifierPresets,
  ...gradientBoostingClassifierPresets,
  ...naiveBayesPresets,
  ...mlpClassifierPresets,
  ...linearRegressionPresets,
  ...ridgePresets,
  ...lassoPresets,
  ...knnRegressorPresets,
  ...decisionTreeRegressorPresets,
  ...randomForestRegressorPresets,
  ...gradientBoostingRegressorPresets,
  ...svrPresets,
  ...kmeansPresets,
  ...dbscanPresets,
  ...agglomerativePresets,
  ...gaussianMixturePresets,
  ...pcaPresets,
  ...tsnePresets,
]

export function getPresetsForAlgorithm(algorithmId: string): PresetSpec[] {
  return PRESETS.filter((p) => p.algorithmId === algorithmId)
}

export function getPreset(id: string): PresetSpec | undefined {
  return PRESETS.find((p) => p.id === id)
}
