# Фаза 1 — Детальний план реалізації «Ядро плейграунда» (v2, після рев'ю)

Мета: **повнофункціональний плейграунд на 3 алгоритмах класифікації** (LogReg + KNN + SVM),
повний лейаут (07-ui-ux), усі види контролів, 4 датасети (2D + n-вимірний), передобробка,
4 візуалізації, шерабельний URL-стан, обробка помилок, контент і пресети.

Фаза закрита ⇔ всі критерії приймання з `docs/10-roadmap.md` (Фаза 1) виконані і чекліст пройдено вручну.

---

## Наскрізні інваріанти Фази 1 (нове — читати перед кроками)

**I1. Pin sklearn.** Pyodide 0.27.5 → **scikit-learn 1.6.1** (перевірено у Ф0). У 1.6.1
`SVC(probability=True)` і `LogisticRegression(penalty=...)` — валідні (deprecation лише в 1.8/1.9+).
Version-pin зафіксовано коментарем у `pyodide.worker.ts` і в `deviations.md`.
**TODO Ф2/Ф3 (перед оновленням sklearn):** SVM → `CalibratedClassifierCV(SVC(), ensemble=False)`;
LogReg `penalty` → `l1_ratio`/`C`. Зараз НЕ робимо (зламало б генеричність runner; YAGNI).

**I2. Детермінізм.** Кожен елемент стану, від якого залежить результат, — у стані і серіалізується.
Три РІЗНІ сіди, усі за замовч. 42:
- `datasetRandomState` — сід генератора датасета (окреме поле стану, у URL).
- `split.randomState` — сід train/test split.
- `random_state` у `fixedParams` моделі (де підтримується: LogReg, SVC; KNN детермінований).

**I3. `normalizePlaygroundState(state, algo, dataset)` — ЄДИНИЙ гейт коректності стану.**
Чиста функція; викликається після: decode з URL, зміни `:algoId`, зміни датасета, застосування пресета.
Гарантує (усе — тут, а не розсіяно по компонентах — **SRP/DRY**):
- відкидає невідомі algo-params (не в `algo.params`) і невідомі dataset-params;
- підставляє дефолти для відсутніх; клампить числові у `[min,max]`; невалідні select → default;
- `featureX ≠ featureY`, обидва в `[0, nFeatures)`;
- `useAllFeatures` дозволено лише коли `nFeatures > 2`, інакше `false`;
- застосовує **динамічні крос-параметр-обмеження** (таблиця нижче);
- `stratify` лишається лише для classification (у Ф1 завжди true-доступний).

**I4. `decodeState` — total function.** Будь-який невалідний вхід із URL → ігнор/дефолт/кламп,
ніколи не кидає. Після decode ОБОВ'ЯЗКОВО `normalizePlaygroundState`.

### Динамічні крос-параметр-обмеження (обчислюються в `normalize` + hard-guard у runner)

| Датасет/алгоритм | Обмеження | Дія в normalize | Hard-guard у runner |
|---|---|---|---|
| classification-nd | `n_informative ≤ n_features` | clamp n_informative | так (ValueError) |
| classification-nd | `n_classes ≤ 2**n_informative` (бо n_clusters_per_class=1) | підняти n_informative до `ceil(log2(n_classes))` | так |
| KNN | `n_neighbors ≤ n_train = round(n_samples*(1-testSize))` | clamp n_neighbors | так (clamp + warning) |
| PolynomialFeatures | оцінка вихідних ознак ≤ `MAX_POLY_FEATURES=1000` | обмежити `degree.max` за nFeatures (див. 9.2) | так (ValueError, якщо оцінка завелика) |

> Runner-guard-и — **захисний дубль** normalize (стан міг прийти зіпсутим шляхом, який normalize не покрив):
> замість тихого краху sklearn — контрольований ValueError/clamp+warning, які UI покаже людською мовою.

---

## Що вже є з Ф0 (будуємо поверх) і що ЗМІНЮЄМО `[РЕФАКТОР Ф0]`

Є: увесь код Ф0 (реєстр LogReg+moons, движок, базовий UI, роут `/playground`).
Змінюємо у вже-написаному:
1. Роут `/playground` → **`/playground/:algoId`**; `algorithmId` — з URL, не зі стору.
2. `runner.py` — прибрати Ф0-заглушки (ValueError на scaler/degree, тільки-decision-boundary), розширити генерично.
3. `playgroundStore` — до повного стану (I2, I3).
4. `PlaygroundPage` — до повного three-panel з акордеонами і вкладками.
5. `types.ts` — доповнити (extras канону 03 + additive-поля).
6. `MetricBadge` рядок → `MetricsPanel` (train/test).

---

## Порядок кроків

```
1 (types++) → 2 (registry) → 3 (registry.test++)
      ├→ 4 (runner v2) → 5 (worker++) → 6 (engine: timeout/cancel/code)
      └→ 7 (store/theme/url/normalize) → 8 (buildSpec++)
                → 9 (UI-контроли/панелі) → 10 (viz) → 11 (контент) → 12 (пресети)
                → 13 (Home/роути) → 14 (PlaygroundPage) → 15 (тести) → 16 (progress)
```
Реалізація: 1→2→3 (реєстр зелений) → 4→5→6 (движок) → 7→8 → 9→10 → 11→12→13→14 → 15→16.
**Крок 4 (build_preprocessor v2) — ДО кроку 7**, бо дефолт `scaler='standard'` вимагає робочого препроцесора.

---

## КРОК 1 — Типи `[РЕФАКТОР Ф0]`

**`src/registry/types.ts`:**

### 1.1 Довести `extras` до канону 03 (імплементація, не відхилення)
```ts
confusionMatrix?: { matrix: number[][]; labels: string[] }
rocCurve?: { fpr: Float64Array; tpr: Float64Array; auc: number }
prCurve?: { precision: Float64Array; recall: Float64Array }
```

### 1.2 `probaSurface` — додати семантику mode (#27)
```ts
export interface ProbaSurface {
  xAxis: Float64Array; yAxis: Float64Array; z: Float64Array; nx: number; ny: number
  mode: 'p1' | 'confidence'   // 'p1' — P(клас 1) для бінарної; 'confidence' — max-proba (мультиклас)
  classLabel?: string
}
```

### 1.3 ➕ Additive-поля `RunResult`
```ts
metricsTrain?: Record<string, number>   // ті самі метрики на train (MetricsPanel gap)
runSeq: number                          // монотонний лічильник рану (datarevision, #26)
```
> `runSeq` присвоює `EngineClient` (не runner): інкремент на кожен успішний RESULT.

### 1.4 ➕ `RunError.code` (#35) — типізований для error-card і cancel/timeout
```ts
export interface RunError {
  ok: false
  code: 'python-error' | 'timeout' | 'cancelled' | 'validation-error'
  message: string
  pythonTraceback?: string
}
```

### 1.5 ➕ `DatasetSpec.generator.fixedParams` (#1, #9) — не-UI константи генератора
```ts
generator?: { fn: string; params: ParamSpec[]; fixedParams?: Record<string, unknown> }
```

Усі 1.2–1.5 — additive (канон дозволяє додавати). Записати в `deviations.md`.

---

## КРОК 2 — Реєстр: +2 алгоритми, +3 датасети, пресети, контент

### 2.1 `knn-classifier.ts` (A2)
```
n_neighbors  int 1–50   default 5   primary
weights      select uniform/distance  default uniform  primary
p            int 1–2 (1=Манхеттен, 2=Евклід)  default 2  advanced   // НЕ select
fixedParams: {}   extras: ['decision-boundary','proba-surface']   cost:'fast'
```
> 🔻 `p` — `kind:'int'` (1–2), не select. У sklearn `p` — positive numeric (p=1 Манхеттен, p=2 Евклід);
> навмисно обмежуємо UI до цілих 1/2, щоб уникнути numeric-select-кастингу. Каталог A2 пропонує select — deviation.

### 2.2 `svm-classifier.ts` (A3)
```
kernel  select rbf/linear/poly/sigmoid  default rbf   primary
C       number 0.01–1000 log            default 1.0   primary
gamma   number 0.001–100 log            default 1.0   primary   visibleWhen kernel∈[rbf,poly,sigmoid]
degree  int 2–10                        default 3     primary   visibleWhen kernel∈[poly]
fixedParams: { probability: true, random_state: 42 }   // probability=true (sklearn 1.6.1 OK, I1)
extras: ['decision-boundary','proba-surface']   cost:'medium'
```
> 🔻 `gamma_auto` (→"scale") відкладено у Ф2 (visibleWhen — одна умова; дві заради 1 кейса = YAGNI).

### 2.3 Датасети (06) — з детермінізмом і навчальною передбачуваністю
- `circles`: make_circles · n_samples 50–2000 (300), noise 0–0.5 (0.1), factor 0.1–0.9 (0.5).
  `generator.fixedParams: { random_state: 42 }`.
- `blobs`: make_blobs · n_samples 50–3000 (500), centers 2–8 (3), cluster_std 0.3–5 (1.0). task: classification.
  `generator.fixedParams: { random_state: 42 }`.
- `classification-nd`: make_classification · n_samples 100–5000 (500), n_features 2–20 (5),
  n_informative 2–10 (3), n_classes 2–5 (2), class_sep 0.5–3 (1.0), flip_y 0–0.3 (0.01).
  `generator.fixedParams: { random_state: 42, n_redundant: 0, n_clusters_per_class: 1, shuffle: false }`.
  `shuffle:false` (#9) → інформативні ознаки в перших колонках → feature-selector навчально корисний.
  Динамічні обмеження n_informative/n_classes — у normalize + runner (I3-таблиця).
- `moons` (є): додати `generator.fixedParams: { random_state: 42 }` (робить сід явним; раніше йшов через runner-інжекцію).

> `random_state` у генераторі задаємо через `datasetRandomState` стану (I2), а `fixedParams.random_state`
> — дефолтне значення на випадок відсутності поля. buildSpec підставляє `datasetRandomState` у genParams
> (перекриваючи fixedParams), тож зміна сіду в UI/URL змінює датасет детерміновано.

### 2.4 Пресети (09:78) — `src/registry/presets/<algoId>.ts`, по 3, патерн underfit/overfit/balanced

**Схема `PresetSpec.state` (🔻 узгодження з каноном 03):** канон 03 задає `state.dataset: ExperimentSpec['dataset']`
(повний об'єкт із kind/fn/loader). Це незручно для пресета і дублює реєстр. Використовуємо шейп, вирівняний зі
**стором** (DRY, без шару-перекладача):
```ts
interface PresetSpec {
  id: string; algorithmId: string; title: string; story: string
  state: {
    datasetId?: string
    datasetParams?: Record<string, number>
    params?: Record<string, unknown>
    preprocessing?: Partial<PreprocessingState>
    split?: Partial<SplitState>
    activeVizTab?: string
    useAllFeatures?: boolean; featureX?: number; featureY?: number
    datasetRandomState?: number
  }
}
```
Записати в `deviations.md` (заміна `state.dataset` на `datasetId`+`datasetParams`).

Пресети (переглянуто #37 — щоб story відповідала поведінці):
- **LogReg** (лінійна модель → over/underfit тільки через poly!):
  - underfit: moons, `preprocessing:{polynomialDegree:1, scaler:'standard'}`, `params:{C:0.001}`.
  - overfit: moons noise 0.3, `preprocessing:{polynomialDegree:10, scaler:'standard'}`, `params:{C:1000}`.
  - balanced: moons, `preprocessing:{polynomialDegree:3, scaler:'standard'}`, `params:{C:1}`.
- **KNN**: underfit `n_neighbors:50` (за n_samples=300 → train 225, валідно); overfit `n_neighbors:1`; balanced `n_neighbors:15`.
- **SVM**: underfit `kernel:'linear'` на moons; overfit `kernel:'rbf', gamma:100`; balanced `kernel:'rbf', gamma:1, C:1`.

Кожен пресет проходить `validateParamValue` (крок 3). `applyPreset` — з reset до дефолтів (крок 12, #36).

### 2.5 Контент (09) — статті + тултіпи + метрики
```
content/algorithms/{logistic-regression,knn-classifier,svm-classifier}.md   # секції за 09, 400–800 слів, KaTeX
content/params/logistic-regression/{C,penalty,max_iter}.md                  # розгорнути stub-и Ф0
content/params/knn-classifier/{n_neighbors,weights,p}.md
content/params/svm-classifier/{kernel,C,gamma,degree}.md
content/metrics/{accuracy,precision_macro,recall_macro,f1_macro,roc_auc}.md
```

### 2.6 `registry/index.ts` + `content.ts`
Додати алгоритми/датасети/пресети в агрегати; у `content.ts` — glob `params/**/*.md` і `metrics/*.md`
+ `getParamContent(algoId,name)`, `getMetricContent(key)`, `hasParamContent(algoId,name)`.

---

## КРОК 3 — Тест реєстру `[РЕФАКТОР Ф0]`

Поверх 9 наявних:
- **Строгий контент для Ф1-алгоритмів** (#25): для `['logistic-regression','knn-classifier','svm-classifier']`
  КОЖЕН параметр має реальний `params/<algoId>/<name>.md` (не OR-фолбек). OR-фолбек — лише для майбутніх алгоритмів.
- Пресети (#15): `preset.algorithmId ∈ ALGORITHMS`; `preset.state.datasetId ∈ DATASETS` (якщо задано);
  кожен ключ `preset.state.params` — існуючий параметр; значення валідне за `validateParamValue`.
- Генератор: `generator.fixedParams` (якщо є) не перетинається іменами з `generator.params` (#41 — гарантує,
  що «fixed wins» у buildSpec — суто defensive, а не робочий шлях).
- Винести `validateParamValue(spec, value): string | null` у `registry/validate.ts` — **DRY** (тест + UI + normalize).

---

## КРОК 4 — `runner.py` v2 `[РЕФАКТОР Ф0]`

Розгалуження ТІЛЬКИ за `task` (I: інваріант 4). Усе інше — прапорці зі spec.

### 4.1 Генератор із детермінованим сідом (#1)
Ф0-механізм зберігаємо: якщо у сигнатурі генератора є `random_state` — інжектимо `ds["randomState"]`.
`genParams` уже містить змерджені `generator.fixedParams` (random_state, shuffle=false…) з buildSpec.
Тобто сід датасета детермінований і керований станом.

### 4.2 Динамічні guard-и генератора (#2) — контрольований ValueError замість краху sklearn
```python
if fn_name == "make_classification":   # це НЕ if-на-алгоритм: розгалуження за генератором даних, не за ML-моделлю
    ni, nf, nc = gp["n_informative"], gp["n_features"], gp.get("n_classes", 2)
    if ni > nf: raise ValueError(f"n_informative({ni}) > n_features({nf})")
    if nc > 2 ** ni: raise ValueError(f"n_classes({nc}) > 2**n_informative({2**ni})")
```
> Прагматично: цю перевірку робить і `normalize` (UI не дасть невалід), і runner (захист від зіпсутого URL).
> Розгалуження за назвою ГЕНЕРАТОРА (не за ML-алгоритмом) допустиме — це частина `build_dataset`, а не моделі.

### 4.3 Вибір ознак / useAllFeatures (#19, #20)
```python
nf_actual = X.shape[1]
fx, fy = ds.get("featureX", 0), ds.get("featureY", 1)
use_all = ds.get("useAllFeatures", False) and nf_actual > 2
X_fit = X if use_all else X[:, [fx, fy]]
X_2d  = X[:, [fx, fy]]                    # сцена завжди у 2 обраних
draw_boundary = (X_fit.shape[1] == 2)    # межа чесна лише якщо модель бачила рівно ці 2 ознаки (#20)
```
Спліт — на `X_fit`. Сцена (координати train/test) — з `X_2d` за тими самими індексами спліту.

### 4.4 Препроцесор: poly → scaler → model (#29), guard poly (#4, #28)
```python
def build_preprocessor(pre, n_input_features):
    steps = []
    degree = int(pre.get("polynomialDegree", 1))
    if degree > 1:
        est_out = comb(n_input_features + degree, degree) - 1     # оцінка к-сті ознак
        if est_out > 1000: raise ValueError(f"Poly-розширення завелике: ~{est_out} ознак")
        steps.append(("poly", PolynomialFeatures(degree, include_bias=False)))   # poly ПЕРШИЙ
    scaler = pre.get("scaler", "none")
    SCALERS = {"standard":"StandardScaler","minmax":"MinMaxScaler","robust":"RobustScaler"}
    if scaler in SCALERS:
        steps.append(("scaler", getattr(...preprocessing..., SCALERS[scaler])()))
    elif scaler != "none":
        raise ValueError(f"Невідомий scaler: {scaler}")     # #28: не ігнорувати мовчки
    return steps
```
> Порядок poly→scaler: модель отримує масштабовані ознаки ВКЛЮЧНО з поліноміальними (важливо для SVM — 05).
> `n_input_features` = `X_fit.shape[1]`.

### 4.5 KNN clamp (#3)
```python
params = dict(spec["algorithm"]["params"])
if "n_neighbors" in params:
    k_max = len(X_tr)
    if params["n_neighbors"] > k_max:
        params["n_neighbors"] = k_max
        warnings_extra.append(f"n_neighbors зменшено до {k_max} (розмір train-вибірки)")
```

### 4.6 Fit + передбачення + proba (train і test) (#10, #30)
```python
pipeline.fit(X_tr, y_tr)
y_pred_te, y_pred_tr = pipeline.predict(X_te), pipeline.predict(X_tr)
try:
    proba_te = pipeline.predict_proba(X_te); proba_tr = pipeline.predict_proba(X_tr)
except (AttributeError, ...): proba_te = proba_tr = None
classes = pipeline[-1].classes_        # ФАКТИЧНІ класи (#12)
is_binary = len(classes) == 2 and proba_te is not None and proba_te.shape[1] == 2 and len(np.unique(y_te)) == 2
```

### 4.7 Метрики train+test (одна функція, zero_division=0 — вже у Ф0)
```python
def clf_metrics(y_true, y_pred, proba, is_binary):
    m = {accuracy, precision_macro, recall_macro, f1_macro}   # zero_division=0
    if is_binary and proba is not None: m["roc_auc"] = roc_auc_score(y_true, proba[:,1])
    return m
metrics      = clf_metrics(y_te, y_pred_te, proba_te, is_binary)
metricsTrain = clf_metrics(y_tr, y_pred_tr, proba_tr, is_binary)
```
> Якщо якийсь клас не передбачено — додати warning «деякі класи не передбачені; precision=0» (#31).

### 4.8 Confusion matrix з явними labels (#11, #39)
```python
cm = confusion_matrix(y_te, y_pred_te, labels=classes)   # НЕ покладатись на n_classes зі spec
extras.confusionMatrix = { "matrix": cm.tolist(), "labels": [str(c) for c in classes] }
# нормалізацію (частка по рядку) робить UI з guard rowSum==0 → 0
```

### 4.9 decision-boundary + proba-surface (в одному рані, #6-UX)
Лише коли `draw_boundary and "decision-boundary" in extras`. Сітка 100×100 у сирих X_2d, `pipeline.predict(grid)`.
proba-surface (коли ще й proba є):
```python
pz = pipeline.predict_proba(grid)
proba_z = pz[:,1] if is_binary else pz.max(axis=1)
proba_mode = "p1" if is_binary else "confidence"
```

### 4.10 ROC/PR (тільки бінарна, за фактичними класами #12)
```python
if is_binary:
    fpr,tpr,_ = roc_curve(y_te, proba_te[:,1]); auc = roc_auc_score(...)
    prec,rec,_ = precision_recall_curve(y_te, proba_te[:,1])
```

### 4.11 `_result_arrays` — усі ключі завжди присутні (порожні, якщо нема): db*, dbProbaZ, rocFpr/rocTpr, prPrecision/prRecall. Скаляри (metrics, metricsTrain, extrasShape{confusionMatrix, proba_mode, rocAuc, boundary nx/ny}) — у JSON.

---

## КРОК 5 — Worker `[РЕФАКТОР Ф0]`
Читає фіксований набір ключів через `toF64/toI32`; збирає `extras` умовно (`.length>0` + наявність у `extrasShape`).
`confusionMatrix`, `metricsTrain`, `proba_mode`, `rocAuc` — з JSON-скалярів. Transferables — усі ненульові буфери
(додати dbProbaZ, rocFpr, rocTpr, prPrecision, prRecall до масиву).

---

## КРОК 6 — Движок: timeout, cancel, code `[РЕФАКТОР Ф0]`

`EngineClient` (#34, #35):
- `run(spec)`: таймер 60 000 мс (05:116). Спрацював → `reject({ok:false, code:'timeout', message})` + `this.cancel('timeout')`.
- `cancel(reason='cancelled')`: інвалідувати поточний `requestId` (щоб пізній RESULT ігнорувався — уже так у latest-wins),
  reject поточного/чергового **один раз** з `code=reason`, очистити таймер, terminate+restart воркера. Без double-reject.
- Таймер чистити у `completeRun`. `runSeq` інкремент на успішний RESULT (1.3).
- Протокол `PROGRESS` лишається невживаним (slow — Ф2+).

Тести (крок 15): manual cancel → reject `cancelled`; timeout (fake timers) → reject `timeout` + новий воркер;
пізній RESULT після cancel → ігнор; новий run після cancel → працює.

---

## КРОК 7 — Стори, тема, URL, normalize `[РЕФАКТОР Ф0]`

### 7.1 `playgroundStore` — повний стан
Поля: `datasetId`, `datasetParams`, `datasetRandomState:42`, `params`, `preprocessing{scaler:'standard',polynomialDegree:1}`,
`split{testSize:0.25,randomState:42,stratify:true}`, `featureX:0`,`featureY:1`,`useAllFeatures:false`,
`activeVizTab`, `probaView:false`, `autoTrain:true`, `lastResult`, `lastError`.
`algorithmId` **прибрати** (джерело — роут `:algoId`).
Дії: `applyState(partial)` (єдина точка мутації, завжди проганяє через `normalize`), `setParam`, `setDatasetParam`,
`resetParams`, `setResult`, `setError`, `setProbaView`, `setAutoTrain`.

> ⚠ scaler default **'standard'** (04:233) → крок 4 обов'язково готовий.

### 7.2 `lib/theme.ts` (#44)
`themeStore` (`'dark'|'light'`, default dark), persist вручну: key `'mlflow:theme'` з guard `typeof window`.
Тумблер у Header (sun/moon), клас на `<html>`. viz читають через `darkMode`.

### 7.3 `lib/urlState.ts` — namespaced, total (#23, #24)
Схема ключів (namespace проти колізій):
```
d=<datasetId>  d.<genParam>=…  ds=<datasetRandomState>
a.<algoParam>=…
pre.scaler=…  pre.degree=…
split.testSize=…  split.seed=…  split.stratify=0|1
fx=…  fy=…  all=0|1  viz=<tab>
```
- `encodeState`: пише лише ДІФ від дефолтів; приховані (visibleWhen) algo-params не пишемо.
- `decodeState` (**total**): невалідне число/діапазон/select/feature-індекс → ігнор; далі завжди `normalize`.
- `useUrlSync`: read на mount + зміну `:algoId`; write `replaceState` debounce 300 мс; прапорець `isApplyingUrl` проти петлі.
- Reserved-ключі задокументовані; тест на відсутність колізій між просторами.

### 7.4 `lib/normalize.ts` — `normalizePlaygroundState` (I3). Використовує `validateParamValue`, `nFeaturesOf(dataset,state)`.

---

## КРОК 8 — `buildSpec` v2 `[РЕФАКТОР Ф0]`
- `dataset`: `featureX/featureY/useAllFeatures`, `randomState = state.datasetRandomState`,
  `genParams = { ...generator.fixedParams, ...state.datasetParams }` (fixed як БАЗА, user перекриває; окрім random_state,
  який іде з datasetRandomState — єдине джерело).
- `preprocessing`: зі стану.
- `extras`: зі `algo.extras` (весь список; вкладко-залежний доррахунок — Ф4).
- `task = algo.task`. visibleWhen-гейт (є) + тести для svm gamma/degree.
- buildSpec приймає вже-нормалізований стан (normalize викликається у store.applyState).

---

## КРОК 9 — UI-контроли, панелі, feature-selector

### 9.1 `ParamControl` — `noneable` (int+noneable → світч «без обмеження»→null). YAGNI-виняток: критерій Ф1 «всі види контролів».
### 9.2 Ліва панель — **три незалежні Radix `Collapsible`** (без нової залежності, #43): Дані / Передобробка / Параметри (Параметри відкриті).
- `DatasetPanel`: Select датасета (фільтр за `task` алгоритму), генератор-параметри, `datasetRandomState` (🎲).
  `nFeatures = datasetParams.n_features ?? 2` — **зі стану, не з результату** (#19).
  Якщо `nFeatures>2`: `FeaturePairSelector` (featureX/featureY; optionsY виключає featureX, #18) + перемикач
  «Тренувати на: [двох | всіх]». Для 2D — селектор і перемикач приховані (#20).
- `PreprocessingPanel`: scaler(select), polynomialDegree(int 1–10; **degree.max динамічно**: `useAllFeatures&&nFeatures>10→1(disabled)`,
  `useAllFeatures&&nFeatures>5→2`, інакше 10; показувати попередження про кількість ознак, #4), split (testSize/seed/stratify).
- `ParamPanel` (є).
### 9.3 «?» біля параметра → відкриває TheoryPanel на md параметра (KISS: показ `params/*.md` зверху панелі). Hover = short.

---

## КРОК 10 — Візуалізації
### 10.1 `viz/theme.ts` — палітра `Safe`, маркери train=коло/test=ромб, тулбар (zoom/pan/reset/PNG, без лого), `plotlyLayout(darkMode)`. Усі viz імпортують (DRY).
### 10.2 `DecisionBoundaryPlot` — перемикач жорстка/ймовірності (за `probaView` і `extras.probaSurface`); підпис за `mode` (#27):
`p1`→«P(клас 1)», `confidence`→«Впевненість у передбаченому класі». `useAllFeatures`→межі нема, лише scatter + підпис.
`datarevision={result.runSeq}` (#26). Анімації off.
### 10.3 `ConfusionMatrixPlot` — heatmap+анотації; нормалізація по рядку з guard `rowSum===0?0:v/rowSum` (#39).
### 10.4 `RocPrPlot` — ROC/PR під-вкладки; **гейт за результатом** `Boolean(result?.extras.rocCurve)` (#38), а не за конфігом датасета; до першого рану — disabled з поясненням.
### 10.5 `MetricsPanel` — test + train(сірим); gap **`train - test > 0.1`** → жовтий хінт «перенавчання» (#5, виправлено напрям). Клік по бейджу → `metrics/<key>.md`.
### 10.6 `VizTabs` — Radix Tabs: Межа рішень · Метрики+Матриця · ROC/PR(гейт #38).

---

## КРОК 11 — Контент-рендер
`components/MarkdownView.tsx`: react-markdown + remark-gfm + remark-math + rehype-katex (усе в депах Ф0).
**Граблі #5:** `import 'katex/dist/katex.min.css'` один раз у `main.tsx`.
`TheoryPanel`: колапс у 📖, стан у localStorage key `'mlflow:theory-collapsed'` з window-guard (#44); рендер `algorithms/<algoId>.md`;
«Повна стаття →» на `/learn/:algoId`. «?» показує `params/*.md`.

---

## КРОК 12 — Пресети + toast
`applyPreset(preset)` (#36): `base = defaultsFor(preset.algorithmId, preset.state.datasetId ?? current)` →
`deepMerge(base, preset.state)` → `normalize` → `store.applyState`. Якщо `preset.algorithmId ≠` поточному → `navigate('/playground/<id>')`.
`PresetBar` (чипи) + `story`-toast.
> 🔻 Toast — власний мінімальний `toastStore`+`ToastHost` (без `@radix-ui/react-toast`). deviations.

---

## КРОК 13 — Home / роути `[РЕФАКТОР Ф0]`
Роути: `/`(каталог), **`/playground/:algoId`**, `/playground`→`<Navigate to="/playground/logistic-regression" replace/>`,
`/learn`, **`/learn/:algoId`**(заглушка, #21), `/compare`, `/about`.
`Home`: `groupAlgorithmsByTask` → секція «Класифікація» (3 картки: title+titleEn, tagline, бейджі category/cost, →`/playground/:id`)
+ client-side пошук. Інші задачі — заглушки «скоро».
`usePlayground`/`PlaygroundPage` беруть `algoId` з `useParams()`. Зміна `:algoId` → `store.applyState(normalize(defaults(algo)+decode(url)))` (#16).

---

## КРОК 14 — PlaygroundPage (лейаут 07:32)
Three-panel. Ліва (300px): 3 акордеони + Тренувати(disabled поки не ready) + авто(`autoTrain`) + [+Порівняти]-заглушка.
Центр: `VizTabs`+viz + `MetricsPanel` + `PresetBar` + warnings + **error-card**. Права: `TheoryPanel`.
**Error-card (#35):** `code`-залежно: `python-error`→message+`<details>`traceback; `timeout`→«Занадто довго — зменш дані/параметри»;
`validation-error`→людське message. Мапа типових sklearn-помилок → укр. (05:122).
**Cancel:** коли `isRunning` — кнопка «Скасувати» → `engine.cancel()`.
Файли <200 рядків (LeftPanel/CenterPanel окремо).

---

## КРОК 15 — Тести
- `registry.test.ts`: строгий контент Ф1-алгоритмів; пресети валідні; generator.fixedParams∩params=∅.
- `buildSpec.test.ts`: svm gamma/degree visibleWhen-гейт; злиття generator.fixedParams; preprocessing з UI;
  useAllFeatures/featureX/Y; extras зі algo.extras; **зміна алгоритму KNN→SVM не лишає n_neighbors** (#16);
  **зміна датасета nd→moons клампить featureX/Y і скидає useAllFeatures** (#17).
- `normalize.test.ts`: clamp діапазонів; featureX≠featureY; useAllFeatures лише при nFeatures>2; крос-обмеження nd; KNN k≤train.
- `urlState.test.ts`: round-trip; приховані не серіалізуються; **невалідні URL** (`?a.C=abc`,`?fx=1&fy=1`,`?a.kernel=bad`,`?fx=999`) → дефолт/кламп, не кидає (#24); reserved-key колізії.
- `engine.test.ts`: timeout(fake timers)+рестарт; manual cancel(code); пізній RESULT після cancel ігнор.
- `validate.test.ts`: `validateParamValue` (діапазон/options/тип).
- **Runner smoke — headless/ручний чекліст (НЕ vitest, канон 05:129, #40):** logreg+moons(boundary+cm+roc); knn+blobs centers=3(cm, no roc);
  svm+circles(probaSurface); nd useAllFeatures(no boundary); nd invalid combo(validation-error, не краш); poly-guard.
- **Bundle-чек (#42):** після build — `grep -RL plotly dist/assets/index-*.js` (головний чанк без plotly; plotly лише в LazyPlot-чанку).

---

## Гострі кути (перевіряй себе)
1. scaler default 'standard' → build_preprocessor v2 ДО кроку 7.
2. proba-surface/ROC — тільки коли є `predict_proba` і `is_binary` (за ФАКТИЧНИМИ `classes_`, не за n_classes зі spec).
3. useAllFeatures=true → межу малюємо лише якщо fit на рівно 2 ознаках; для 2D-датасета перемикач прихований.
4. PolynomialFeatures: poly→scaler; hard-guard на кількість ознак; degree.max динамічний при useAllFeatures.
5. Overfit-хінт = **train − test** > 0.1 (не навпаки).
6. classification-nd: n_informative≤n_features, n_classes≤2**n_informative; shuffle=false; усі три сіди=42.
7. KNN n_neighbors ≤ розмір train (clamp+warning).
8. Пресети: reset-до-дефолтів перед merge; LogReg over/underfit через poly, не лише через C.
9. Зміна algoId/датасета/пресет/URL → `normalize` (єдиний гейт), інакше stale-стан тече в spec.
10. URL: total decode + анти-петля (isApplyingUrl, debounce); namespaced ключі.
11. katex.min.css у main.tsx. Plotly лише в lazy-чанку (bundle-чек).
12. sklearn pin 1.6.1: SVC(probability)/LogReg(penalty) валідні; TODO-міграція задокументована.
13. Роут `/playground`→`:algoId` + redirect + оновити всі лінки.
14. cancel/timeout: reject один раз із `code`; пізній RESULT ігнорується; без double-reject.

---

## Мапа критеріїв приймання (10-roadmap Ф1)
| Критерій | Кроки |
|---|---|
| Кожен параметр 3 алго крутиться і змінює результат; приховані visibleWhen не течуть | 2,4,8,9 + buildSpec.test |
| URL відкривається в новій вкладці в ідентичний стан | 7.3, urlState.test (+ детермінізм I2) |
| 20 ознак: межа чесна (2 обрані) / відсутня (всі) за перемикачем | 4.3, 9.2, 10.2 |
| Некоректний стан неможливий (gamma при linear; stratify лише classification) | 2.2, 9.2, visibleWhen, normalize |
| Тест реєстру: контент + валідність пресетів — зелений | 3, 15 |

> #33: «stratify для регресії» з roadmap — у Ф1 (лише classification) не застосовне; тестуємо gamma/kernel-кейс.

---

## Definition of Done Ф1
1. `tsc --noEmit`, `npm run lint`, `npm run test`, `npm run build` — зелені.
2. `npx serve -s dist`; `/playground/svm-classifier` при прямому refresh — SPA fallback.
3. End-to-end (ручний + за потреби headless як у Ф0): 3 алго × (moons/circles/blobs); nd 20 ознак перемикач 2↔всі;
   proba-toggle; ConfusionMatrix; ROC/PR (бінарна); MetricsPanel train/test; 9 пресетів + toast; права панель+KaTeX+«?»;
   тема dark/light; URL round-trip у новій вкладці; error-card+traceback; Cancel зупиняє ран.
4. Метрики збігаються зі sklearn (≥1 кейс на алгоритм, seed 42).
5. Bundle: Home без plotly; viz — lazy (bundle-чек).
6. Кожен алгоритм: стаття + тултіпи + ≥3 пресети + тест реєстру зелений.
7. `docs/progress/phase-1.md`; відхилення в `deviations.md`.

---

## Відхилення/доповнення для `deviations.md` (Ф1)
- ⚠ **sklearn pin 1.6.1** — SVC(probability)/LogReg(penalty) валідні; TODO-міграція (CalibratedClassifierCV, l1_ratio) перед оновленням.
- ➕ `RunResult.metricsTrain`, `runSeq`; `RunError.code`; `ProbaSurface.mode`; `DatasetSpec.generator.fixedParams`.
- ➕ Три явні сіди (`datasetRandomState`, `split.randomState`, model `random_state`) — детермінізм URL.
- 🔻 `PresetSpec.state`: `datasetId`+`datasetParams` замість канонічного `state.dataset: ExperimentSpec['dataset']`.
- 🔻 KNN `p` — int 1/2 (не select); SVM `gamma_auto` відкладено у Ф2; toast власний (без radix-toast).
- 🔧 Динамічні крос-обмеження: classification-nd (n_informative/n_classes), KNN (k≤train), Poly-guard (degree за nFeatures).
- 🔧 Препроцесор порядок **poly→scaler**; невідомий scaler → ValueError (не тихий ігнор).

---

## Як опрацьовано рев'ю (45 пунктів)
- **Виправлено inline:** 1,2,3,4,5,9,10,11,12,15,16,17,18,19,20,21,24,25,26,27,28,29,30,31,32,34,35,36,37,38,39,41,43,44,45.
- **Прийнято частково/уточнено формулювання:** 8 (solver='saga' уже покриває L1/L2), 14 (p — positive numeric, обмежуємо до int), 22 (autoTrain уже в сторі), 33 (stratify — не для Ф1).
- **Свідомо інакше (з обґрунтуванням у тексті):** 6,7 (pin 1.6.1 → не міняємо API, лише TODO), 13 (авто-ретрен: гейт fast/medium≤1500, не вимикаємо), 23 (легкий namespacing, не повний nested), 40 (runner — headless smoke, не Python-CI, за каноном 05:129), 42 (bundle-grep замість analyzer).
```
