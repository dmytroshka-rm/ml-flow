// Канонічні типи реєстру. Джерело правди — docs/03-registry-and-types.md.
// Відхилення від канону зафіксовані в docs/progress/deviations.md.

export type TaskType = 'classification' | 'regression' | 'clustering' | 'dim-reduction'

export type AlgoCategory =
  | 'linear'
  | 'tree'
  | 'ensemble'
  | 'neighbors'
  | 'svm'
  | 'bayes'
  | 'neural'
  | 'clustering'
  | 'dim-reduction'

// ─── Схема гіперпараметра ──────────────────────────────────────────────

export interface BaseParamSpec {
  /** Ім'я kwarg у sklearn, напр. "C", "n_estimators" */
  name: string
  /** Підпис в UI, укр. */
  label: string
  /** Короткий опис для тултіпа (1-2 речення). Повний текст — у content/params/ */
  short: string
  /** Дефолт ОБОВ'ЯЗКОВО в межах діапазону і зазвичай = дефолту sklearn. null — лише для noneable-int (None). */
  default: number | string | boolean | null
  /**
   * Умова видимості: параметр показується/застосовується, лише якщо
   * інший параметр має одне зі значень. Прихований параметр НЕ передається у sklearn.
   */
  visibleWhen?: { param: string; in: (string | number | boolean)[] }
  /** 'primary' — завжди видно; 'advanced' — у секції "Додатково" */
  tier: 'primary' | 'advanced'
}

export interface NumberParamSpec extends BaseParamSpec {
  kind: 'number'
  min: number
  max: number
  step: number
  /** Лог-шкала слайдера (для C, gamma, alpha, learning_rate) */
  logScale?: boolean
  default: number
}

export interface IntParamSpec extends BaseParamSpec {
  kind: 'int'
  min: number
  max: number
  step?: number
  /** Для noneable-параметрів default може бути null (=«без обмеження», напр. max_depth=None). */
  default: number | null
  /** Дозволити спец-значення "None" (напр. max_depth) */
  noneable?: boolean
}

export interface SelectParamSpec extends BaseParamSpec {
  kind: 'select'
  options: { value: string; label: string }[]
  default: string
}

export interface BoolParamSpec extends BaseParamSpec {
  kind: 'bool'
  default: boolean
}

export type ParamSpec =
  | NumberParamSpec
  | IntParamSpec
  | SelectParamSpec
  | BoolParamSpec

// ─── Специфікація алгоритму ────────────────────────────────────────────

export type ExtraKind =
  | 'decision-boundary'
  | 'proba-surface'
  | 'regression-curve'
  | 'feature-importance'
  | 'coefficients'
  | 'tree-structure'
  | 'centroids'
  | 'explained-variance'
  | 'components'
  | 'silhouette'
  | 'loss-curve'

export interface AlgorithmSpec {
  /** kebab-case, унікальний */
  id: string
  title: string
  titleEn: string
  task: TaskType
  category: AlgoCategory
  tagline: string
  /** Повний шлях до класу: "sklearn.linear_model.LogisticRegression" */
  sklearnClass: string
  params: ParamSpec[]
  /** Фіксовані kwargs, які завжди передаються (random_state тощо) */
  fixedParams?: Record<string, unknown>
  extras?: ExtraKind[]
  constraints?: {
    minClasses?: number
    maxClasses?: number
    maxSamples?: number
  }
  /** 'fast' | 'medium' | 'slow' — авто-ретрен вимкнено для slow */
  cost: 'fast' | 'medium' | 'slow'
  /** id пресетів-сценаріїв */
  presets: string[]
}

// ─── Специфікація датасета ─────────────────────────────────────────────

export interface DatasetSpec {
  id: string
  title: string
  task: TaskType[]
  kind: 'generator' | 'builtin' | 'csv'
  /**
   * Для generator: функція sklearn, схема її UI-параметрів і не-UI константи.
   * fixedParams (Ф1, #1/#9) — константи генератора, яких немає в UI (random_state,
   * n_redundant, shuffle тощо). buildSpec кладе їх БАЗОЮ під datasetParams.
   */
  generator?: { fn: string; params: ParamSpec[]; fixedParams?: Record<string, unknown> }
  /** Для builtin: "load_iris" тощо */
  loader?: string
  description: string
  nFeatures?: number
  maxSamples: number
  // Локалізація (Ф2, builtin): якщо задано — UI і extras беруть ці підписи замість рідних.
  featureNamesUk?: string[]
  classNamesUk?: string[]
  targetNameUk?: string
  // Ф3: чи є `y` дискретними мітками (для гейта ARI/NMI у кластеризації). false → неперервна ціль (swiss-roll).
  labelsDiscrete?: boolean
  // Ф5: для рантайм-CSV (kind:'csv') — токен реєстрації у воркері. Не для реєстрових датасетів.
  csvToken?: string
}

// ─── Стан передобробки і спліту (спільний для стору, spec, пресетів) ─────

export type ScalerKind = 'none' | 'standard' | 'minmax' | 'robust'

export interface PreprocessingState {
  scaler: ScalerKind
  polynomialDegree: number
}

export interface SplitState {
  testSize: number
  randomState: number
  stratify: boolean
}

// ─── Специфікація експерименту (те, що йде у движок) ────────────────────

export interface ExperimentSpec {
  task: TaskType
  dataset: {
    id: string
    // Розширення відносно канону 03: kind/fn/loader/randomState, щоб runner.py
    // будував датасет генерично, без if-ів на id. Ф5: 'csv' — рантайм-датасет,
    // передається у воркер один раз (REGISTER_CSV), spec несе лише token.
    kind: 'generator' | 'builtin' | 'csv'
    fn?: string
    loader?: string
    token?: string // для kind:'csv' — ключ у __datasets__ воркера

    genParams?: Record<string, number | string | boolean>
    featureX?: number
    featureY?: number
    useAllFeatures: boolean
    randomState: number
    // Локалізовані імена базових (обраних/усіх) ознак для extras (coefficients/importance/tree). J8.5.
    featureNamesBase?: string[]
    // Ф3: чи дискретні істинні мітки (гейт ARI/NMI у кластеризації). Прокидає buildSpec із DatasetSpec.
    labelsDiscrete?: boolean
  }
  preprocessing: PreprocessingState
  split: SplitState
  algorithm: {
    id: string
    sklearnClass: string
    params: Record<string, unknown>
  }
  extras: ExtraKind[]
  // Ф3: прокидається з AlgorithmSpec.constraints — runner субсемплить X до maxSamples (t-SNE/spectral).
  constraints?: { maxSamples?: number }
  sweep?: { param: string; values: (number | string)[] }
  cv?: { folds: number }
}

// ─── Результат (те, що повертає движок) ─────────────────────────────────

export interface DecisionBoundary {
  // Відхилення від канону 03 (x/y/z:Float64) → deviations.md #1.
  xAxis: Float64Array // nx унікальних значень осі X
  yAxis: Float64Array // ny унікальних значень осі Y
  z: Int32Array // класи (classification) або id кластера (clustering), плоский ny*nx, row-major
  nx: number
  ny: number
  // Семантика z: класифікація vs кластеризація (K4.1). undefined → 'class-region'.
  kind?: 'class-region' | 'cluster-region'
}

// ─── Дерево рішень (TreeViewSvg) ────────────────────────────────────────
// value — tagged union за задачею (щоб UI не вгадував семантику вузла).
export type TreeValue =
  | { kind: 'classification'; counts: number[]; predictedClass: number }
  | { kind: 'regression'; prediction: number }

export interface TreeNodeJson {
  nodeId: number
  feature?: string // внутрішній вузол: ознака-предиктор
  threshold?: number
  samples: number
  impurity?: number
  value: TreeValue // є і у внутрішнього вузла, і у листа
  left?: TreeNodeJson
  right?: TreeNodeJson
  truncated?: boolean // глибина > 8 обрізана для показу
}

export interface RegressionCurve {
  x: Float64Array
  y: Float64Array
}

export interface FeatureImportance {
  names: string[]
  values: number[] // len(names) === len(values) гарантується runner
}

export interface Coefficients {
  names: string[]
  values: number[]
  intercept: number | number[]
  aggregation: 'none' | 'l2-norm-over-outputs'
}

export interface ProbaSurface {
  xAxis: Float64Array
  yAxis: Float64Array
  z: Float64Array // ймовірності: float
  nx: number
  ny: number
  // 'p1' — P(клас 1) для бінарної; 'confidence' — max-proba (мультиклас) / max-responsibility (GMM). #27
  mode: 'p1' | 'confidence'
  classLabel?: string
  // Семантика поверхні: класова ймовірність vs відповідальність кластера GMM (K4.1).
  kind?: 'class-proba' | 'cluster-responsibility'
}

// ─── Unsupervised extras (Ф3) ───────────────────────────────────────────
export interface Centroids {
  // Координати центрів у RAW-просторі сцени (після inverse_transform скейлера).
  x: Float64Array
  y: Float64Array
}

export interface Silhouette {
  // Per-point значення силуету; ДОВЖИНА == scene.xTrain.length; NaN для шуму/невизначених точок.
  values: Float64Array
  avg: number // середній силует (рахує sklearn, не JS)
}

export interface ExplainedVariance {
  ratios: number[] // частка дисперсії кожної компоненти (PCA)
  cumulative: number[] // np.cumsum(ratios) — теж із runner
}

export interface ConfusionMatrix {
  matrix: number[][]
  labels: string[]
}

export interface RocCurve {
  fpr: Float64Array
  tpr: Float64Array
  auc: number
}

export interface PrCurve {
  precision: Float64Array
  recall: Float64Array
}

export interface RunResult {
  ok: true
  timingMs: number
  metrics: Record<string, number>
  /** ті самі метрики на train — для MetricsPanel gap (перенавчання). #5 */
  metricsTrain?: Record<string, number>
  /** монотонний лічильник рану (datarevision Plotly). Присвоює EngineClient. #26 */
  runSeq: number
  /** python warnings.catch_warnings */
  warnings?: string[]
  scene: {
    xTrain: Float64Array
    yTrainCoord: Float64Array
    xTest: Float64Array
    yTestCoord: Float64Array
    // classification: мітки класів (Int32); regression: числова ціль y (Float64);
    // clustering: мітка кластера (Int32, -1=шум); dim-reduction: істинна мітка/неперервна
    // (Int32|Float64) або порожньо. Для unsupervised усі точки у *Train; *Test порожні.
    labelsTrain: Int32Array | Float64Array
    labelsTest: Int32Array | Float64Array
    predTest: Int32Array | Float64Array
    featureNames: [string, string]
  }
  // dtype/семантика scene.labels* (K3.1) — worker гейтить читання за labelsTrainDType.
  sceneMeta: {
    labelsTrainDType: 'int32' | 'float64' | 'empty'
    labelsSemantic: 'cluster' | 'class' | 'continuous' | 'none'
  }
  extras: {
    decisionBoundary?: DecisionBoundary
    probaSurface?: ProbaSurface
    confusionMatrix?: ConfusionMatrix
    rocCurve?: RocCurve
    prCurve?: PrCurve
    regressionCurve?: RegressionCurve
    featureImportance?: FeatureImportance
    coefficients?: Coefficients
    treeStructure?: TreeNodeJson
    treeClassNames?: string[] // імена класів для TreeView; undefined для regression
    lossCurve?: number[]
    // Unsupervised (Ф3):
    centroids?: Centroids
    silhouette?: Silhouette
    explainedVariance?: ExplainedVariance
  }
}

// ─── Аналіз (Ф4): криві навчання, другий вид обчислення ─────────────────
// Discriminated union за kind (без optional-полів; runner точно знає доступні поля).
// Переюзає канонну форму cv:{folds} (=ExperimentSpec.cv); sweep розширює канонний
// ExperimentSpec.sweep полем valueKind (тип значення для _coerce у runner).

export type AnalysisScoring = 'accuracy' | 'r2'
export type SweepValueKind = 'int' | 'number'
export type AnalysisKind = 'validation-curve' | 'learning-curve' | 'cv-scores' | 'elbow'

export type AnalysisRequest =
  | {
      kind: 'validation-curve'
      scoring: AnalysisScoring
      cv: { folds: number }
      sweep: { param: string; values: number[]; valueKind: SweepValueKind }
    }
  | {
      kind: 'learning-curve'
      scoring: AnalysisScoring
      cv: { folds: number }
      trainFractions: number[] // частки 0..1
    }
  | { kind: 'cv-scores'; scoring: AnalysisScoring; cv: { folds: number } }
  | {
      kind: 'elbow'
      sweep: { param: 'n_clusters'; values: number[]; valueKind: 'int' }
    }

// null там, де fit/score не вдався (малий фолд, неконвергенція) — санітизація NaN/inf у runner.
type NumOrNull = number | null

export interface ValidationCurveResult {
  kind: 'validation-curve'
  param: string
  values: number[]
  scoring: AnalysisScoring
  trainMean: NumOrNull[]
  trainStd: NumOrNull[]
  testMean: NumOrNull[]
  testStd: NumOrNull[]
}
export interface LearningCurveResult {
  kind: 'learning-curve'
  scoring: AnalysisScoring
  trainSizes: number[] // абсолютні розміри train (з sklearn)
  trainMean: NumOrNull[]
  trainStd: NumOrNull[]
  testMean: NumOrNull[]
  testStd: NumOrNull[]
}
export interface CvScoresResult {
  kind: 'cv-scores'
  scoring: AnalysisScoring
  folds: number
  scores: NumOrNull[]
  mean: NumOrNull
  std: NumOrNull
}
// k-selection «elbow»: чесна назва WCSS (не inertia — Agglomerative її не має).
// source: 'model-inertia' (KMeans) або 'computed-wcss' (генеричний WCSS у scaled-просторі).
export interface ElbowResult {
  kind: 'elbow'
  param: 'n_clusters'
  values: number[]
  wcss: NumOrNull[]
  silhouette: NumOrNull[]
  source: 'model-inertia' | 'computed-wcss'
}
export type AnalysisResult =
  | ValidationCurveResult
  | LearningCurveResult
  | CvScoresResult
  | ElbowResult

export type RunErrorCode =
  | 'python-error'
  | 'timeout'
  | 'cancelled'
  | 'validation-error'

export interface RunError {
  ok: false
  code: RunErrorCode
  message: string
  pythonTraceback?: string
}

// ─── Пресет-сценарій ───────────────────────────────────────────────────

// 🔻 Відхилення від канону 03 (`state.dataset: ExperimentSpec['dataset']`):
// шейп вирівняно зі стором (datasetId + datasetParams), без шару-перекладача. deviations.md.
export interface PresetSpec {
  id: string
  algorithmId: string
  title: string
  story: string
  state: {
    datasetId?: string
    datasetParams?: Record<string, number>
    params?: Record<string, unknown>
    preprocessing?: Partial<PreprocessingState>
    split?: Partial<SplitState>
    activeVizTab?: string
    useAllFeatures?: boolean
    featureX?: number
    featureY?: number
    datasetRandomState?: number
  }
}
