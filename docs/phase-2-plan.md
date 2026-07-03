# Фаза 2 — Детальний план реалізації «Повний каталог supervised» (v2, після рев'ю)

Мета: **усі обов'язкові supervised-алгоритми** — класифікація A4–A8 (+A9 опц.) і регресія
B1–B3, B5–B9 (+B4, B10 опц.) — з датасетами, контентом, пресетами і новими візуалізаціями.

> **Обсяг після Ф2 — щонайменше 21 алгоритм** (8 з Ф0–1 + 13 нових обов'язкових). Поріг roadmap «16+»
> вважається перевиконаним і НЕ є стелею: реалізуємо ВСІ 13 обов'язкових, не зупиняючись на 16 (1.1).

Фаза закрита ⇔ всі критерії приймання з `docs/10-roadmap.md` (Фаза 2) виконані і чекліст пройдено вручну.

Спираємось на весь код Ф0–1. Нове будуємо тими самими механізмами — **нуль хардкоду в компонентах**;
у `runner.py` — лише дозволені розгалуження (J1).

---

## Наскрізні інваріанти Фази 2 (читати перед кроками)

**J1. `runner.py` НЕ має розгалужень за `algo_id`.** Дозволені розгалуження (1.2):
1. за `task` у `_run` (з'являється гілка `regression`);
2. за `DatasetSpec.kind` / `DatasetSpec.fn` у `build_dataset` (builtin-лоадери, власний `sine-wave`);
3. **capability-detection** через `hasattr(model, …)` після `fit` (coef_/feature_importances_/tree_/loss_curve_).

Кожен capability-extra рахується лише якщо він **і** в `spec.extras`, **і** модель його підтримує (`hasattr`).
> `regressionCurve` — **НЕ** capability-extra моделі, а task-specific **viz-extra**: рахується коли pipeline
> отримує рівно 1 raw-ознаку на вході (J2/J8), незалежно від типу естіматора.

**J2. Регресійна семантика сцени.** Для `task='regression'` сцена — X=обрана ознака, Y=**ціль**:
- `scene.xTrain/xTest` = значення обраної ознаки (`featureX`), 1D-проєкція;
- `scene.yTrainCoord/yTestCoord` = **ціль y** (не друга ознака!);
- `labelsTrain/labelsTest/predTest` = **Float64** (значення y / передбачення).

`regressionCurve` рахується ЛИШЕ коли **pipeline отримує рівно 1 raw-ознаку** (`X_model_input.shape[1]==1`),
тобто `useAllFeatures=false` і одна обрана ознака. Після `PolynomialFeatures(degree=15)` фінальний естіматор
бачить БАГАТО трансформованих ознак — це нормально; перевіряємо саме **сирий вхід pipeline**, не вихід
препроцесора (1.3). `pipeline.predict(xs)` отримує `xs` форми `(300, 1)` — poly/scaler всередині pipeline
розширюють її самі. Це і робить можливою poly-регресію degree 1/3/15 на sine-wave (візитівка Ф2).

**J3. MLP `hidden_layer_1..3` → `hidden_layer_sizes`.** Складання — **генеричне у `buildSpec`** (не в runner,
не per-algo-id): зібрати ключі `/^hidden_layer_\d+$/`, **числове** сортування за N (не лексикографічне, 4.4),
відкинути `0`, зробити список → `hidden_layer_sizes` (порожній → `[1]`), прибрати вихідні ключі. Спрацьовує
лише за наявності таких ключів (MLP-и); інші алгоритми не зачеплені. «Шар 1 ≥ 1» — min у ParamSpec + normalize.

**J4. Builtin-датасети — офлайн `load_*`, numpy.** pandas НЕ потрібен (Bunch з ndarray; pandas лише за
`as_frame=True`) → **лишається відкладеним** (deviations #3 у силі). Локалізація — J8.5.

**J5. Задаче-залежні вкладки + runtime-clamp.** `VizTabs` [РЕФАКТОР] будує набір вкладок за `task` + наявними
`result.extras`. Оскільки `result.extras` відомий лише **після** рану (fitted estimator), невалідну `activeVizTab`
клампимо **у самому VizTabs через useEffect** (2.4), а не лише в normalize/URL (normalize не знає capability моделі).

**J6. Метрики за задачею.** Регресія: `r2, mse, rmse, mae` (+ `metricsTrain`). `clf_metrics` не чіпаємо; додаємо
`reg_metrics`. Розгалуження за `task`. Регресія не має roc/confusion/proba — гілка це виключає.

**J7. `random_state:42` — лише де він реально діє.** RF, GB(Hist), MLP, DT, AdaBoost — так. **Ridge** має
`random_state` лише для `solver∈{sag,saga}`; при `solver='auto'` він не діє → у Ridge fixed random_state **не ставимо**
(3.5). **Lasso**: `random_state` діє лише за `selection='random'`; default `cyclic` → не ставимо (3.6). SVR/лінійна/KNN/NB — детерміновані.

**J8. Регресійний вибір ознак (ОДИН селектор, не пара).** Для `task='regression'`:
- `useAllFeatures=false` → модель тренується на `[featureX]` (ОДНА ознака); `featureY` **прихований/ігнорований**;
- `useAllFeatures=true` → модель на ВСІХ ознаках; сцена все одно показує `featureX` як 1D-проєкцію (з підказкою, 5.1);
- `scene.y*Coord = y` (ціль); `regressionCurve` доступна лише за `useAllFeatures=false` і 1 raw-ознакою.
- UI: `DatasetPanel` для regression показує **один** feature-select (featureX) при `nFeatures>1`; для classification — пару.
- `normalize` (знає `algo.task`): для regression `useAllFeatures` дозволено при `nFeatures>1` (для classification — `>2`);
  `featureX` клампиться в `[0,nFeatures)`; `featureY` для regression не валідується як координата.
- **J8.5 Локалізація в extras.** `buildSpec` кладе в `spec.dataset.featureNamesBase` **локалізовані** імена
  (`DatasetSpec.featureNamesUk` якщо є, інакше рідні). runner використовує їх як `feat_base` для coefficients/
  featureImportance/tree — щоб бари/дерево показували українські назви ознак builtin-датасетів (2.3). Native-імена — фолбек.

---

## Що ЗМІНЮЄМО у вже-написаному `[РЕФАКТОР Ф1]`

1. `runner.py` — +гілка `regression` (метрики/scene/regressionCurve, J2/J8) і +capability-extras (J1).
2. `types.ts` — additive: `extras.{regressionCurve, featureImportance, coefficients, treeStructure, lossCurve}`,
   `TreeNodeJson` (tagged union, 4.1), `coefficients` з `aggregation`+`intercept:number|number[]` (1.7);
   `DatasetSpec.{featureNamesUk?, classNamesUk?, targetNameUk?}` (2.2); коментар про перевантаження `labels*` (2.7).
3. worker — читати `regCurveX/Y` (typed-array), а `treeStructure/featureImportance/coefficients/lossCurve` — за
   **наявністю JSON-поля** (не за extrasShape, 2.5).
4. `buildSpec` — MLP-tuple (J3, числ. сорт), `'none'`-select → Python `null` (4.5), `featureNamesBase` (J8.5).
5. `normalize` — task-aware feature-guard (J8); `make_regression` `n_informative≤n_features`; MLP шар-1≥1; stratify ігнор для regression.
6. `VizTabs` — task-aware набір + runtime-clamp (J5); `MetricsPanel` — задаче-залежні підписи (R²/RMSE/MAE/MSE).
7. `DatasetPanel` — один feature-select для regression (J8).
8. `Home` — секція «Регресія» реальна.

---

## Порядок кроків

```
1 (types++) → 2 (runner: regression J2/J8 + capability-extras J1) → 3 (worker++) → 4 (buildSpec MLP/none/names + normalize)
   → «залізна нитка регресії»: B1 linear + RegressionPlot end-to-end
   → 5 (класифікатори A4–A8) → 6 (решта регресорів B2,B3,B5–B9) → 7 (датасети reg + builtin) → 8 (пресети+контент)
   → 9 (viz: FeatureImportance, Coefficients, TreeViewSvg, LossCurve) → 10 (VizTabs task-aware) → 11 (Home) → 12 (тести) → 13 (progress)
```
Спершу залізна нитка регресії (1→2→3→4 + B1 + RegressionPlot), щоб регресія працювала end-to-end до масового додавання алгоритмів.

---

## КРОК 1 — Типи `[РЕФАКТОР Ф1]` (additive, канон 03)

```ts
// value — tagged union за задачею (4.1), щоб UI не вгадував семантику:
export type TreeValue =
  | { kind: 'classification'; counts: number[]; predictedClass: number }
  | { kind: 'regression'; prediction: number }
export interface TreeNodeJson {
  nodeId: number
  feature?: string; threshold?: number      // внутрішній вузол
  samples: number; impurity?: number
  value: TreeValue                           // лист АБО вузол — завжди є
  left?: TreeNodeJson; right?: TreeNodeJson
  truncated?: boolean                        // глибина > 8 обрізана (5.3)
}
// RunResult.extras (additive):
regressionCurve?: { x: Float64Array; y: Float64Array }
featureImportance?: { names: string[]; values: number[] }              // len(names)===len(values) гарант (4.3)
coefficients?: {
  names: string[]; values: number[]
  intercept: number | number[]
  aggregation: 'none' | 'l2-norm-over-outputs'                          // 1.7
}
treeStructure?: TreeNodeJson
treeClassNames?: string[]                    // імена класів для TreeView (4.2); undefined для regression
lossCurve?: number[]
// DatasetSpec:
featureNamesUk?: string[]; classNamesUk?: string[]; targetNameUk?: string   // 2.2
// scene (коментар, не зміна форми):
/** classification: мітки класів (Int32); regression: числова ціль y (Float64). (2.7) */
labelsTrain / labelsTest / predTest
```
Усе additive → `deviations.md`.

---

## КРОК 2 — `runner.py`: гілка regression + capability-extras `[РЕФАКТОР Ф1]`

### 2.1 `reg_metrics(y_true, y_pred)` (J6)
`{ "r2":r2_score, "mse":mse, "rmse":mse**0.5, "mae":mean_absolute_error }` (py_float; + train).

### 2.2 Вибір ознак — task-aware (J2/J8)
```python
if task == "regression":
    X_model_input = X if use_all else X[:, [fx]]     # ОДНА ознака (не пара)
    scene_x = X[:, fx]                               # 1D-проєкція для сцени
    scene_y_tr, scene_y_te = y_tr, y_te              # ціль
else:  # classification
    X_model_input = X if use_all else X[:, [fx, fy]]
    X_2d = X[:, [fx, fy]]
```
Спліт за індексами (як у Ф1) → `X_model_input[idx]`, `scene_x[idx]`, `y[idx]` синхронні.

### 2.3 `regressionCurve` — гейт за СИРИМ входом pipeline (1.3, J2)
```python
if task=="regression" and X_model_input.shape[1]==1 and "regression-curve" in extras_req:
    xs = np.linspace(X_model_input[:,0].min(), X_model_input[:,0].max(), 300).reshape(-1,1)
    reg_x, reg_y = xs.ravel(), pipeline.predict(xs)   # poly/scaler всередині pipeline розширять xs самі
```

### 2.4 Capability-extras (J1) — після fit, генерично, гейт `in extras_req` + `hasattr`
```python
model = pipeline[-1]
feat_base = spec["dataset"].get("featureNamesBase") or default_feat_names   # локалізовані (J8.5)
feat_out  = pipeline[:-1].get_feature_names_out(feat_base) if len(pipeline)>1 else list(feat_base)

# coefficients — ndim-безпечно (1.7): НІКОЛИ не np.ravel() наосліп
if "coefficients" in extras_req and hasattr(model, "coef_"):
    coef = np.asarray(model.coef_, dtype=float)
    if coef.ndim == 1:
        values, agg = coef.tolist(), "none"
    elif coef.ndim == 2 and coef.shape[1] == len(feat_out):
        values, agg = np.linalg.norm(coef, axis=0).tolist(), "l2-norm-over-outputs"
    else:
        values = None                                   # не експортуємо, якщо форма несумісна
    if values is not None:
        ic = np.ravel(getattr(model, "intercept_", [0.0]))
        intercept = float(ic[0]) if ic.size==1 else ic.tolist()
        extras.coefficients = {"names": feat_out[:len(values)], "values": values,
                               "intercept": intercept, "aggregation": agg}

# feature-importance — з guard довжини (4.3)
if "feature-importance" in extras_req and hasattr(model, "feature_importances_"):
    vals = np.asarray(model.feature_importances_, dtype=float)
    names = feat_out if len(feat_out)==len(vals) else [f"x{i}" for i in range(len(vals))]
    extras.featureImportance = {"names": list(names), "values": vals.tolist()}

# tree — export_tree, з іменами класів (4.2)
if "tree-structure" in extras_req and hasattr(model, "tree_"):
    extras.treeStructure = export_tree(model, feat_out, is_classifier=(task=="classification"))
    extras.treeClassNames = [str(c) for c in classes] if task=="classification" else None

# loss-curve (MLP)
if "loss-curve" in extras_req and hasattr(model, "loss_curve_"):
    extras.lossCurve = [float(v) for v in model.loss_curve_]
```

### 2.5 `export_tree(model, names, is_classifier, max_show_depth=8)` (5.3, 5.4, 4.1)
Рекурсія по `tree_` (`children_left/right`, `feature`, `threshold`, `value`, `n_node_samples`, `impurity`).
Семантика глибини: **root depth=0**; вузли `depth<8` розгортають дітей; вузол `depth==8` рендериться як
справжній вузол з `truncated:true`, якщо має дітей; глибше 8 **не серіалізуємо** (макс. 511 вузлів для повного
бінарного дерева — приймаємо як стелю). `value`:
- classification → `{kind:'classification', counts:[...], predictedClass:argmax}`;
- regression → `{kind:'regression', prediction:float(value)}`.

### 2.6 `_result_arrays` — +`regCurveX, regCurveY` (порожні, якщо нема). JSON-скаляри:
`metrics/metricsTrain` (за `reg_metrics|clf_metrics`), `treeStructure/treeClassNames/featureImportance/coefficients/lossCurve`.

---

## КРОК 3 — Worker `[РЕФАКТОР Ф1]`
`regCurveX/regCurveY` — typed-array (transferables). Решта нових extras — з JSON, **за наявністю самого поля** (2.5):
```ts
if (regCurveX.length && regCurveY.length) extras.regressionCurve = {...}
if (payload.featureImportance) extras.featureImportance = payload.featureImportance
if (payload.coefficients) extras.coefficients = payload.coefficients
if (payload.treeStructure) { extras.treeStructure = payload.treeStructure;
                             extras.treeClassNames = payload.treeClassNames ?? undefined }
if (payload.lossCurve?.length) extras.lossCurve = payload.lossCurve
```

---

## КРОК 4 — `buildSpec` + `normalize` `[РЕФАКТОР Ф1]`

### 4.1 MLP-tuple (J3) — числове сортування (4.4)
```ts
const layerNo = (k:string)=>Number(k.match(/^hidden_layer_(\d+)$/)?.[1] ?? 0)
const hl = Object.keys(filteredParams).filter(k=>/^hidden_layer_\d+$/.test(k)).sort((a,b)=>layerNo(a)-layerNo(b))
if (hl.length) {
  const sizes = hl.map(k=>Number(filteredParams[k])).filter(n=>n>0)
  filteredParams.hidden_layer_sizes = sizes.length ? sizes : [1]
  for (const k of hl) delete filteredParams[k]
}
```

### 4.2 `'none'`-select → Python `null` (4.5)
Після збірки kwargs: будь-яке select-значення `'none'` (напр. `max_features`) → `null`. (noneable-int→null уже з Ф1;
тут — те саме правило для select-`none`.) runner: sklearn отримає `None`.

### 4.3 `featureNamesBase` (J8.5)
`spec.dataset.featureNamesBase = useAllFeatures ? localizedAll : [localized[featureX] (+[featureY] для classification)]`,
де `localized = DatasetSpec.featureNamesUk ?? native`.

### 4.4 normalize — task-aware (J8) + регресійні датасети
- `useAllFeatures`: regression дозволяє при `nFeatures>1`, classification — при `>2`.
- `make_regression`: `n_informative ≤ n_features` (clamp, як nd-класифікація).
- MLP: `hidden_layer_1 ≥ 1`.
- stratify для regression — прапорець лишається, buildSpec/runner його ігнорують.

---

## КРОК 5 — Класифікатори A4–A8 (+A9 опц.) (04)

- **A4 `decision-tree-classifier`** `sklearn.tree.DecisionTreeClassifier` · fast ·
  extras `decision-boundary, feature-importance, tree-structure` · fixed `{random_state:42}`
  (max_depth 1–30 **noneable** 5; min_samples_split 2–50/2; min_samples_leaf 1–50/1; criterion gini/entropy adv).
  > `criterion='log_loss'` свідомо НЕ додаємо у Ф2 (не розширюємо навчальний surface) — можливе доповнення Ф3/Ф4 (3.3).
- **A5 `random-forest-classifier`** `sklearn.ensemble.RandomForestClassifier` · medium ·
  extras `decision-boundary, proba-surface, feature-importance` · fixed `{random_state:42}`
  (n_estimators 1–300/100; max_depth noneable None; **max_features sqrt/log2/none** default `sqrt` adv;
  min_samples_leaf 1–50/1 adv; bootstrap bool adv).
- **A6 `gradient-boosting-classifier`** `sklearn.ensemble.HistGradientBoostingClassifier` (заміна XGBoost) · medium ·
  extras `decision-boundary, proba-surface` · fixed `{random_state:42}`
  (learning_rate 0.01–1 log/0.1; max_iter 10–500/100; max_depth noneable None; l2_regularization 0–10/0.1 adv;
  **min_samples_leaf 1–100/20 adv** — sklearn-default 20 завеликий для toy-датасетів ~200 точок (3.2)).
  > HistGB **не** має `feature_importances_` → в extras його нема; capability-детекція (J1) не вигадає (3.1).
- **A7 `naive-bayes`** `sklearn.naive_bayes.GaussianNB` · fast · extras `decision-boundary, proba-surface`
  (var_smoothing 1e-12–1 log/1e-9 adv). Майже без параметрів — навчальний момент; пресети через датасет (8).
- **A8 `mlp-classifier`** `sklearn.neural_network.MLPClassifier` · **slow** ·
  extras `decision-boundary, proba-surface, loss-curve` · fixed `{max_iter:500, early_stopping:false, random_state:42}`
  (hidden_layer_1 1–100/16; hidden_layer_2 0–100/0; hidden_layer_3 0–100/0 adv; activation relu/tanh/logistic;
  alpha 1e-6–10 log/1e-4; learning_rate_init 1e-4–1 log/1e-3 adv). `cost:'slow'` → авто-ретрен вимкнено.
- **(опц.) A9 `adaboost-classifier`** `sklearn.ensemble.AdaBoostClassifier` · medium · extras `decision-boundary, feature-importance` · fixed `{random_state:42}`.

---

## КРОК 6 — Регресори B1–B3, B5–B9 (+B4, B10 опц.)

- **B1 `linear-regression`** `LinearRegression` · fast · extras `regression-curve, coefficients` · без гіперпараметрів.
- **B2 `ridge`** `Ridge` · fast · extras `regression-curve, coefficients` (alpha 0.001–1000 log/1.0). **Без** fixed random_state (J7/3.5).
- **B3 `lasso`** `Lasso` · fast · extras `regression-curve, coefficients` (alpha 0.001–100 log/1.0) · fixed `{max_iter:5000}`. Без random_state (J7/3.6).
- **B5 `knn-regressor`** `KNeighborsRegressor` · fast · extras `regression-curve` · параметри = A2.
- **B6 `decision-tree-regressor`** `DecisionTreeRegressor` · fast · extras `regression-curve, tree-structure, feature-importance` ·
  criterion `squared_error/absolute_error` (`poisson` свідомо omitted, 3.4) · fixed `{random_state:42}`.
- **B7 `random-forest-regressor`** `RandomForestRegressor` · medium · extras `regression-curve, feature-importance` ·
  параметри як A5, **АЛЕ `max_features` default = `none` (=усі ознаки, sklearn-default 1.0), НЕ `sqrt`** (1.5);
  criterion `squared_error/absolute_error`; fixed `{random_state:42}`.
- **B8 `gradient-boosting-regressor`** `HistGradientBoostingRegressor` · medium · extras `regression-curve` · параметри = A6.
- **B9 `svr`** `SVR` · **cost:'medium'**, але через ризик O(n²) на великих вибірках (3.7) авто-ретрен обмежений
  наявним гейтом (medium → auto лише при n≤1500); для більших — ручний «Тренувати» + попередження.
  (kernel rbf/linear/poly; C 0.01–1000 log; epsilon 0.01–5 log; gamma visibleWhen rbf/poly). Без random_state.
- **(опц.) B4 `elastic-net`, B10 `mlp-regressor`** — лише якщо фаза закрита достроково.

---

## КРОК 7 — Датасети: регресійні генератори + builtin (06)

### 7.1 Генератори
- `regression-1d` `make_regression` (n_samples 50–2000/200; noise 0–50/10; fixed `n_features:1, random_state:42`). task: regression.
- `sine-wave` — **власний генератор у runner** (гілка `fn=='__sine_wave__'` у `build_dataset`, J1.2). Специфікація (2.1):
  ```python
  rng = np.random.RandomState(ds["randomState"])          # сід зі стану (I2)
  X = rng.uniform(-2.5, 2.5, size=(n_samples, 1))
  y = np.sin(3*X[:,0]) + rng.normal(0.0, noise, size=n_samples)   # noise = std
  feature_names = ["x"]
  ```
  n_samples 50–1000/200; noise 0–1/0.2. task: regression. **Ключовий для poly-регресії** (візитівка Ф2).
- `regression-nd` `make_regression` (n_samples 100–5000/500; n_features 2–20/5; n_informative 1–10/3; noise 0–50/10; fixed `random_state:42`). task: regression.

### 7.2 Builtin (J4, `kind:'builtin'`, `load_*`, локалізація featureNamesUk/classNamesUk/targetNameUk)
- `iris` load_iris (classification; 4; classNamesUk «Ірис щетинистий…»; featureNamesUk «довжина чашолистка, см»…).
- `wine` load_wine (classification; 13).
- `breast-cancer` load_breast_cancer (classification бінарна → ROC; 30).
- `diabetes` load_diabetes (**regression**; 10; targetNameUk «прогресування хвороби»).
> `digits` (64) відкладено у Ф3 (t-SNE/PCA — зоряний кейс).

---

## КРОК 8 — Пресети + контент (09) — ОБОВ'ЯЗКОВО (тест реєстру строгий)

Для КОЖНОГО нового алгоритму: **стаття** (6 секцій, 400–800 слів, KaTeX), **тултіп кожного параметра**, **≥3 пресети**.
> **Пресети можуть змінювати не лише algo-params, а й датасет/`polynomialDegree`/`noise`/обрану ознаку** (7.1).
> Для алгоритмів БЕЗ власних параметрів (linear-regression) under/over/balanced реалізуються через
> `sine-wave` + `polynomialDegree` 1/3/15 — це і є візитівка Ф2 (критерій приймання).
> Naive Bayes: пресети демонструють (не)відповідність гаусової гіпотези — blobs (пасує) vs moons/circles (гірше) (7.2).
> MLP-контент: пояснити, що `loss_curve_` може завершитись до `max_iter` і що `ConvergenceWarning` ≠ crash (7.3).

Ключові навчальні пресети: poly-регресія 1/3/15; decision-tree max_depth 1/5/None; MLP вузька/широка мережа (loss-curve); SVR epsilon-трубка.
Нові метрики регресії: `content/metrics/{r2,mse,rmse,mae}.md`.

---

## КРОК 9 — Нові візуалізації (08)

- **9.1 `RegressionPlot`** — під-вкладки:
  «Графік моделі» (scatter train/test X=`featureX`, Y=ціль + лінія `regressionCurve` 300 точок; якщо кривої нема
  (nd/useAllFeatures) — лише scatter + підказка «Модель навчена на всіх ознаках; графік — 1D-проєкція; крива недоступна» (5.1));
  «Залишки» (residuals **test-only**: x=`predTest`, y=`labelsTest − predTest`, нульова лінія) (2.6);
  «Передбачене vs Справжнє» (test: x=`labelsTest`, y=`predTest` + діагональ y=x).
  > **Нуль обчислень метрик у JS**; залишки — форма точок (різниця двох масивів зі scene), не метрика. train-залишки — відкладено (потрібен `predTrain`).
- **9.2 `FeatureImportancePlot`** — горизонтальний бар (`extras.featureImportance`, сортування спад.). Спільний class/reg.
- **9.3 `CoefficientsView`** — бар/таблиця (`extras.coefficients`; intercept окремо; сорт за |value|).
  Підказка: «Коефіцієнти — для ознак ПІСЛЯ препроцесингу; при scaling/poly це не прямі коефіцієнти raw-ознак» (5.2).
  Якщо `aggregation!=='none'` — підпис «L2-норма по виходах».
- **9.4 `TreeViewSvg`** — **єдина не-Plotly** viz. Рендер `extras.treeStructure`:
  - classification-вузол: `value.counts` (розподіл), заливка = колір `predictedClass` (імена з `treeClassNames`);
  - regression-вузол: `value.prediction` (скаляр), заливка = неперервна шкала за значенням АБО нейтральна (1.6);
  - обидва: samples, умова (`feature ≤ threshold`), бейдж «дерево обрізано» на `truncated`. Зум/пан через CSS transform. Бюджет ≤511 вузлів (5.4).
- **9.5 `LossCurvePlot`** (MLP) — loss vs епоха (`extras.lossCurve`).
- **9.6 `MetricsPanel`** [РЕФАКТОР] — задаче-залежні підписи: регресія R²/RMSE/MAE/MSE (train сірим); overfit-хінт за R² gap (train−test).

Усі імпортують `viz/theme`; Plotly lazy (bundle-чек). TreeViewSvg — без Plotly.

---

## КРОК 10 — `VizTabs` task-aware + runtime-clamp `[РЕФАКТОР Ф1]` (08:60, J5)

`buildVizTabs(task, result?.extras)`:
- **classification:** Межа рішень · Метрики+Матриця · ROC/PR(гейт) · [Дерево] · [Важливість] · [Loss].
- **regression:** Графік моделі · Метрики · [Дерево] · [Важливість] · [Loss].
`[…]` — лише коли відповідний `result.extras.<x>` присутній. Runtime-clamp (2.4):
```ts
useEffect(() => {
  if (!availableTabs.some(t => t.id === activeVizTab)) setActiveVizTab(availableTabs[0]?.id ?? 'metrics')
}, [activeVizTab, availableTabs])
```

---

## КРОК 11 — Home каталог `[РЕФАКТОР Ф1]`
Секція «Регресія» реальна (картки B*), «Класифікація» поповнюється (A4–A8). Кластеризація/зниження — «скоро» (Ф3).

---

## КРОК 12 — Тести
- `registry.test.ts`: строгий контент нових алгоритмів; пресети валідні; `PHASE_STRICT` → всі реалізовані алгоритми.
- `buildSpec.test.ts`:
  - MLP `hidden_layer_1..3 → hidden_layer_sizes` (числ. сорт, відкидання 0, мінімум `[1]`, вихідні ключі прибрані);
  - `'none'`-select → `null` (max_features);
  - **RF-regressor `max_features` default ≠ `sqrt`** (=`none`/all) (6.2);
  - регресор → `extras` без proba/roc.
- `normalize.test.ts`: `make_regression` n_informative≤n_features; MLP шар-1≥1; regression useAllFeatures при nFeatures>1; невалідна вкладка (як помічник).
- `urlState.test.ts`: round-trip для регресора і builtin (`d=iris`, `d=diabetes`); невалідні значення → дефолт.
- **VizTabs helper**: `buildVizTabs('regression',{})` не містить tree/fi/loss; runtime-clamp `activeVizTab='fi' + extras={}` → перша доступна (6.5).
- **Runner smoke (headless/локально, не vitest — 05:129):** по кейсу на СІМʼЮ + структурні assert-и:
  - **linear-reg + sine (degree 1/3/15):** `len(regCurveX)==300`, X монотонний (`diff>0`), для degree 3/15 `max|diff²(regCurveY)| > 1e-6` (крива не лінійна) (6.1);
  - ridge/lasso: `len(coef.names)==len(coef.values)`, `aggregation∈{none,l2-norm-over-outputs}` (6.3);
  - **HistGB clf/reg:** `'featureImportance' not in extras` (6.4);
  - **dt-clf:** `treeStructure.value.kind=='classification'`, `len(counts)==n_classes`, `treeClassNames` є;
  - **dt-reg:** `treeStructure.value.kind=='regression'`, без dominantClass (6.6);
  - knn-reg, rf-reg(fi), gb-reg, svr; rf-clf(proba+fi), gnb(proba), mlp-clf(loss-curve, slow);
  - builtin iris/wine/breast-cancer/diabetes; nd-регресія (без кривої).
- **Bundle-чек (#42):** головний чанк без plotly; TreeViewSvg не тягне plotly.

---

## Гострі кути (перевіряй себе)
1. Регресія: `scene.y` = **ціль**, X = обрана ознака (J2). Плутанина → порожній RegressionPlot.
2. `regressionCurve` — гейт за **сирим входом pipeline** (`X_model_input.shape[1]==1`), НЕ за виходом poly (1.3).
3. Регресійний вибір ознак — ОДИН селектор; `featureY` прихований (J8).
4. capability-extras — `hasattr` + `in extras_req`, ніколи за algo_id; `regressionCurve` — task-viz, не capability (J1).
5. `coef_` ndim-безпечно: 1D→as-is, 2D(shape[1]==nfeat)→L2-норма, інакше не експортуємо; `intercept` number|number[] (1.7).
6. MLP tuple: генерично в buildSpec, **числове** сортування; шар-1≥1; `cost:'slow'` → без авто-ретрену.
7. `'none'`-select → Python `None` (max_features); noneable-int→None уже з Ф1 (4.5).
8. RF-**regressor** default `max_features`=усі (не sqrt як у classifier) (1.5).
9. HistGB не має feature_importances_ — і не показуємо; min_samples_leaf винесено (default 20 завеликий для toy) (3.1/3.2).
10. Ridge/Lasso: random_state НЕ ставимо (діє лише для sag/saga | selection=random) (J7).
11. Дерево: root depth 0; вузол depth 8 — реальний з `truncated`; глибше не серіалізуємо (≤511 вузлів); regression-fill без класу (5.3/1.6).
12. builtin: `load_*` (офлайн), numpy; pandas НЕ потрібен (J4). Локалізовані імена ознак ідуть у runner через `featureNamesBase` (J8.5).
13. sine-wave: X~U(-2.5,2.5), y=sin(3x)+N(0,noise), сід зі стану (2.1).
14. VizTabs task-aware + **runtime-clamp** у самому компоненті (result.extras відомий лише після рану) (2.4).
15. Метрики регресії з движка; JS форматує/віднімає (залишки), не рахує метрики (інваріант 5).
16. Кожен новий алгоритм: відкрити → тренувати на дефолтах → покрутити 2 параметри → усі вкладки.

---

## Мапа критеріїв приймання (10-roadmap Ф2)
| Критерій | Кроки |
|---|---|
| 21 алгоритм end-to-end; чекліст на кожен | 5,6,7,8 + runner-smoke + ручний обхід |
| Поліноміальна регресія: sine-wave degree 1/3/15 показує under/over-fitting | 2.3, 6(B1), 7(sine), 8(poly-пресети), 9.1 |
| Дерево: структура рендериться, глибина >8 обрізається з бейджем | 2.5, 9.4 |
| MLP: loss-крива; авто-ретрен для slow вимкнено | 5(A8), 2.4, 9.5, usePlayground-гейт |

---

## Definition of Done Ф2
1. `tsc --noEmit`, `npm run lint`, `npm run test`, `npm run build` — зелені.
2. `npx serve -s dist`; глибокий refresh `/playground/svr` — SPA fallback.
3. End-to-end (ручний + headless як Ф0–1): усі 13 нових алгоритмів; sine-wave poly 1/3/15; дерево з обрізкою;
   MLP loss-крива; регресійні вкладки (крива/залишки/pred-vs-true); builtin iris/wine/bc/diabetes; feature-importance + coefficients;
   метрики регресії збігаються зі sklearn (≥1 кейс на сімʼю, seed 42).
4. Bundle: головна без plotly; viz lazy; TreeViewSvg без plotly.
5. Кожен алгоритм: стаття + тултіпи всіх параметрів + ≥3 пресети + тест реєстру зелений.
6. `docs/progress/phase-2.md`; відхилення — в `deviations.md`.

---

## Відхилення/доповнення для `deviations.md` (Ф2) — попередньо
- ➕ `RunResult.extras.{regressionCurve, featureImportance, coefficients(aggregation), treeStructure, lossCurve}`,
  `treeClassNames`, `TreeNodeJson`(tagged union); `DatasetSpec.{featureNamesUk, classNamesUk, targetNameUk}`; коментар про `labels*` (additive, канон 03).
- 🔧 Дозволені розгалуження runner: task / dataset.kind|fn / capability-hasattr (не algo_id).
- 🔧 MLP tuple — генерично в buildSpec (числ. сорт); `'none'`-select → Python None; `featureNamesBase` для локалізації extras.
- 🔧 sine-wave — власний генератор у runner (гілка за fn), X~U(-2.5,2.5), y=sin(3x)+N(0,noise).
- 🔧 `coef_` 2D → L2-норма по виходах (aggregation); несумісна форма → не експортуємо.
- 🔧 RF-regressor default `max_features`=усі (sklearn 1.0), не sqrt.
- 🔧 HistGB `min_samples_leaf` винесено як параметр (sklearn default 20 завеликий для toy).
- 🔧 VizTabs task-aware + runtime-clamp activeVizTab у компоненті.
- ⚠ pandas лишається відкладеним (builtin `load_*` → numpy). CSV/DataFrame — Ф5.
- 🔻 Ridge/Lasso без fixed random_state (діє лише для sag/saga | selection=random). `criterion=log_loss`(clf)/`poisson`(reg) свідомо omitted.
- 🔻 Опційні A9/B4/B10 — лише при достроковому закритті фази.

---

## Як опрацьовано рев'ю
- **Виправлено inline:** 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 1.7, 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7, 3.2, 3.5, 4.1, 4.2, 4.3, 4.4, 4.5, 5.1, 5.2, 5.3, 5.4, 6.1, 6.2, 6.3, 6.4, 6.5, 6.6, 7.1, 7.2, 7.3.
- **Уже коректно у коді Ф1 (зафіксовано в плані):** 1.8 (`PolynomialFeatures(include_bias=False)` — так у `runner.py` Ф1);
  3.1 (HistGB без feature-importance); 4.5-частина (noneable-int→null уже є).
- **Прийнято як нотатку/guardrail (задокументовано, без зміни поведінки):** 3.3 (log_loss omitted), 3.4 (poisson omitted),
  3.6 (Lasso selection), 3.8 (SVR gamma sigmoid — sigmoid у SVR не додаємо), 5.4 (node budget).
- **Свідомо інакше (з обґрунтуванням):** 3.7 (SVR лишаємо `medium`, покладаючись на наявний авто-ретрен-гейт n≤1500 + ручний
  train із попередженням, замість `slow`); 2.6 (train-residuals відкладено — test-only достатньо для сигналу узагальнення, без нового `predTrain`-масиву).
```
