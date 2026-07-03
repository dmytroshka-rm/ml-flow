# 03 — Реєстр і типи (єдине джерело правди)

Усе, що знає система про алгоритми, датасети і пресети, — декларативні специфікації в `src/registry/`. UI рендерить контроли зі схем, движок будує моделі зі специфікацій, контент лінкується за ключами. **Додати алгоритм = додати один spec-файл + контент. Змін у компонентах/Python — нуль.**

Нижче — канонічні типи для `src/registry/types.ts`. Реалізатор може додавати поля, але не прибирати й не перейменовувати без оновлення цього документа.

## Типи задач і категорії

```ts
export type TaskType = 'classification' | 'regression' | 'clustering' | 'dim-reduction';

export type AlgoCategory =
  | 'linear'        // лінійні моделі
  | 'tree'          // дерева
  | 'ensemble'      // ансамблі
  | 'neighbors'     // метричні (KNN)
  | 'svm'
  | 'bayes'
  | 'neural'        // MLP
  | 'clustering'
  | 'dim-reduction';
```

## Схема гіперпараметра

```ts
export type ParamSpec =
  | NumberParamSpec
  | IntParamSpec
  | SelectParamSpec
  | BoolParamSpec;

interface BaseParamSpec {
  /** Ім'я kwarg у sklearn, напр. "C", "n_estimators" */
  name: string;
  /** Підпис в UI, укр., напр. "Сила регуляризації (C)" */
  label: string;
  /** Короткий опис для тултіпа (1-2 речення). Повний текст — у content/params/ */
  short: string;
  /** Дефолт ОБОВ'ЯЗКОВО в межах діапазону і зазвичай = дефолту sklearn */
  default: number | string | boolean;
  /**
   * Умова видимості: параметр показується/застосовується, лише якщо
   * інший параметр має одне зі значень. Напр., gamma видимий лише при
   * kernel ∈ {rbf, poly, sigmoid}. Прихований параметр НЕ передається у sklearn.
   */
  visibleWhen?: { param: string; in: (string | number | boolean)[] };
  /** Важливість: 'primary' — завжди видно; 'advanced' — у секції "Додатково" */
  tier: 'primary' | 'advanced';
}

export interface NumberParamSpec extends BaseParamSpec {
  kind: 'number';
  min: number; max: number; step: number;
  /** Лог-шкала слайдера (для C, gamma, alpha, learning_rate) */
  logScale?: boolean;
  default: number;
}

export interface IntParamSpec extends BaseParamSpec {
  kind: 'int';
  min: number; max: number; step?: number; // step за замовч. 1
  default: number;
  /** Дозволити спец-значення "None" (напр. max_depth) — рендериться перемикачем "без обмеження" */
  noneable?: boolean;
}

export interface SelectParamSpec extends BaseParamSpec {
  kind: 'select';
  options: { value: string; label: string }[];
  default: string;
}

export interface BoolParamSpec extends BaseParamSpec {
  kind: 'bool';
  default: boolean;
}
```

## Специфікація алгоритму

```ts
export interface AlgorithmSpec {
  /** kebab-case, унікальний: "logistic-regression", "kmeans" */
  id: string;
  /** Укр. назва для UI: "Логістична регресія" */
  title: string;
  /** Оригінальна назва: "Logistic Regression" — показується поруч */
  titleEn: string;
  task: TaskType;
  category: AlgoCategory;
  /** Один рядок для картки каталогу */
  tagline: string;
  /** Повний шлях до класу: "sklearn.linear_model.LogisticRegression" */
  sklearnClass: string;
  /** Схема гіперпараметрів у порядку відображення */
  params: ParamSpec[];
  /**
   * Фіксовані kwargs, які завжди передаються (random_state, probability=true
   * для SVC, n_init="auto" для KMeans тощо)
   */
  fixedParams?: Record<string, unknown>;
  /** Які додаткові дані просити в движка (див. RunResult.extras) */
  extras?: ExtraKind[];
  /** Обмеження: мін/макс к-сть класів, тільки 2D тощо */
  constraints?: {
    minClasses?: number; maxClasses?: number;
    /** t-SNE, повільні алгоритми: жорсткіший ліміт рядків */
    maxSamples?: number;
  };
  /** Приблизна "вага": 'fast' | 'medium' | 'slow' — для UX (авто-ретрен вимк. для slow) */
  cost: 'fast' | 'medium' | 'slow';
  /** id пресетів-сценаріїв (див. PresetSpec) */
  presets: string[];
  /** Ключ контенту == id; існування файлу перевіряє тест реєстру */
}

export type ExtraKind =
  | 'decision-boundary'   // сітка для contour-плоту (classification)
  | 'proba-surface'       // те саме, але ймовірності (плавний градієнт)
  | 'regression-curve'    // передбачення на сітці 1 ознаки
  | 'feature-importance'  // importances_ або |coef_|
  | 'coefficients'        // коефіцієнти лінійної моделі
  | 'tree-structure'      // JSON-структура дерева для SVG-рендера
  | 'centroids'           // центри кластерів
  | 'explained-variance'  // PCA
  | 'components'          // матриця компонент PCA
  | 'silhouette'          // per-sample silhouette для кластеризації
  | 'loss-curve';         // loss_curve_ MLP
```

## Специфікація датасета

```ts
export interface DatasetSpec {
  id: string;                 // "moons", "iris", "make-regression"…
  title: string;              // укр. назва
  task: TaskType[];           // для яких задач придатний
  kind: 'generator' | 'builtin' | 'csv';
  /** Для generator: функція sklearn і схема її параметрів (ті ж ParamSpec!) */
  generator?: { fn: string; params: ParamSpec[] };  // fn: "make_moons"…
  /** Для builtin: "load_iris" тощо */
  loader?: string;
  /** Опис: що це за дані, звідки, що цікавого */
  description: string;
  nFeatures?: number;         // для builtin — відомо наперед
  maxSamples: number;         // жорсткий ліміт (глобальний дефолт 5000)
}
```

## Специфікація експерименту (те, що йде у движок)

```ts
export interface ExperimentSpec {
  dataset: {
    id: string;
    /** параметри генератора (noise, n_samples…) або undefined для builtin */
    genParams?: Record<string, number | string | boolean>;
    /** індекси 2 ознак для візуалізації/тренування, якщо ознак > 2 */
    featureX?: number;
    featureY?: number;
    /** тренувати на всіх ознаках чи лише на обраних двох (перемикач в UI) */
    useAllFeatures: boolean;
  };
  preprocessing: {
    scaler: 'none' | 'standard' | 'minmax' | 'robust';
    polynomialDegree?: number;      // 1 = вимкнено
  };
  split: {
    testSize: number;               // 0.1–0.5, дефолт 0.25
    randomState: number;            // сід, контрол в UI
    stratify: boolean;              // тільки classification
  };
  algorithm: {
    id: string;
    sklearnClass: string;
    params: Record<string, unknown>;   // видимі параметри + fixedParams, злиті
  };
  /** які extras рахувати — з AlgorithmSpec.extras, відфільтровані активною вкладкою */
  extras: ExtraKind[];
  /** для validation curve: прогнати діапазон значень одного параметра */
  sweep?: { param: string; values: (number | string)[] };
  /** крос-валідація замість split (вкладка CV) */
  cv?: { folds: number };
}
```

## Результат (те, що повертає движок)

```ts
export interface RunResult {
  ok: true;
  timingMs: number;
  /** метрики залежно від задачі; ключі стабільні, укр. підписи — в UI-мапі */
  metrics: Record<string, number>;       // accuracy, f1_macro, roc_auc, r2, mse,
                                         // mae, silhouette, inertia, ari…
  /** дані сцени: точки train/test, мітки/значення, передбачення */
  scene: {
    xTrain: Float64Array; yTrainCoord: Float64Array;   // координати 2D-проєкції
    xTest: Float64Array;  yTestCoord: Float64Array;
    labelsTrain: Int32Array | Float64Array;             // класи або y-регресії
    labelsTest: Int32Array | Float64Array;
    predTest: Int32Array | Float64Array;
    featureNames: [string, string];
  };
  /** заповнюються лише запитані extras */
  extras: {
    decisionBoundary?: { x: Float64Array; y: Float64Array; z: Float64Array;
                         nx: number; ny: number };
    probaSurface?: { /* так само */ };
    regressionCurve?: { x: Float64Array; y: Float64Array };
    confusionMatrix?: { matrix: number[][]; labels: string[] };
    rocCurve?: { fpr: Float64Array; tpr: Float64Array; auc: number };
    prCurve?: { precision: Float64Array; recall: Float64Array };
    featureImportance?: { names: string[]; values: number[] };
    coefficients?: { names: string[]; values: number[]; intercept: number };
    treeStructure?: TreeNodeJson;
    centroids?: { x: number[]; y: number[] };
    explainedVariance?: number[];
    silhouette?: { values: Float64Array; labels: Int32Array };
    lossCurve?: number[];
    sweep?: { values: (number|string)[]; trainScores: number[]; testScores: number[] };
    cvScores?: number[];
    learningCurve?: { sizes: number[]; trainScores: number[]; testScores: number[] };
  };
}

export interface RunError { ok: false; message: string; pythonTraceback?: string; }

export interface TreeNodeJson {
  feature?: string; threshold?: number;      // вузол
  value?: number[] | number;                 // лист: розподіл класів / значення
  samples: number;
  left?: TreeNodeJson; right?: TreeNodeJson;
}
```

## Пресет-сценарій

```ts
export interface PresetSpec {
  id: string;                    // "svm-underfitting"
  algorithmId: string;
  title: string;                 // "Underfitting: занадто мала C"
  /** 1-3 речення: що зробити і на що подивитись */
  story: string;
  /** повний стан плейграунда */
  state: {
    dataset: ExperimentSpec['dataset'];
    preprocessing?: Partial<ExperimentSpec['preprocessing']>;
    params: Record<string, unknown>;
    activeVizTab?: string;
  };
}
```

## Збірка реєстру (`src/registry/index.ts`)

```ts
export const ALGORITHMS: AlgorithmSpec[] = [/* імпорти з ./algorithms/* */];
export const DATASETS: DatasetSpec[] = [/* ... */];
export const PRESETS: PresetSpec[] = [/* ... */];

export const getAlgorithm = (id: string) => { /* з кидком помилки якщо нема */ };
// + групування за task для каталогу
```

## Валідація реєстру (Vitest, обов'язково з Фази 1)

Тест `registry.test.ts` перевіряє для КОЖНОГО алгоритму:
1. `id` унікальний, kebab-case.
2. Кожен `default` у межах `[min, max]` / серед `options`.
3. `visibleWhen.param` посилається на наявний параметр.
4. Існує файл контенту `content/algorithms/<id>.md`.
5. Для кожного параметра існує `content/params/<algoId>/<name>.md` АБО заповнено `short` (тултіп-фолбек).
6. Усі `presets` посилаються на наявні `PresetSpec`, і їхні `params` валідні за схемою.
7. `sklearnClass` є в білому списку дозволених модулів (`sklearn.*`).

Цей тест — головний запобіжник від розсинхрону. Він має падати голосно і зрозуміло.
