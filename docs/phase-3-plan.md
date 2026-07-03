# Фаза 3 — Детальний план реалізації «Unsupervised» (кластеризація + зниження розмірності) (v2, після рев'ю)

Мета: два нові типи задач — **кластеризація** (C1–C4) і **зниження розмірності** (D1–D2) — з датасетами,
метриками, новими візуалізаціями, контентом і пресетами, що відтворюють класичні «ага-моменти».

Фаза закрита ⇔ всі критерії приймання з `docs/10-roadmap.md` (Фаза 3) виконані і чекліст пройдено вручну.

Спираємось на весь код Ф0–2. Це **найбільший стрибок за типом задачі**: у Ф0–2 усе трималося на train/test
split + supervised-scene; unsupervised split **не має**, `y` — опційний (лише для фарбування / ARI / NMI).
Головна робота — акуратно **розгалузити `_run` за `task`**, НЕ ламаючи supervised-шлях.

> **Простір обчислень — головна пастка фази (з рев'ю).** Модель фітиться через `Pipeline(scaler + model)`, тож
> `cluster_centers_`/`means_`/embedding — у **scaled-просторі**. Тому: (а) метрики якості кластерів і trustworthiness
> рахуємо на `pipe[:-1].transform(X)` (той простір, що бачив estimator), (б) центроїди для сцени —
> `inverse_transform` назад у raw, (в) сцена/осі — у **сирих** координатах. Плутанина просторів = зірочки не туди й хибні метрики.

---

## Наскрізні інваріанти Фази 3 (нове — читати перед кроками)

**K1. Розгалуження runner — тільки за `task`.** Прямо дозволено каноном (`05-compute-engine.md:106-108`:
«ЄДИНЕ допустиме розгалуження… 4 гілки за типом задачі»). Після Ф3 гілок **рівно 4 total**: `classification`,
`regression` (обидві — supervised, спільне тіло), `clustering`, `dim-reduction`. Реалізація: `_run` → диспетчер →
`_run_supervised` (нинішнє тіло Ф0–2, **логіку не чіпаємо**, лише перейменування) або `_run_unsupervised`
(всередині — гілка `clustering` / `dim-reduction`). **Жодних `if algo_id`;** поведінка — через `hasattr` і наявність параметра.

**K2. Unsupervised НЕ має split.** Кластеризація: `fit` на всіх точках. Зниження: `fit_transform(X)`.
Контроли `testSize/randomState-split/stratify` і `polynomialDegree` — **приховані** в UI і **ігноруються** runner
(гейт за `task`, runner форсує `polynomialDegree=1`). **Scaler лишається** (критичний для distance-based — навчальний момент).

**K3. Scene — та сама форма, нова семантика (additive).** Усі точки у `*Train`; `*Test` — порожні; `predTest` — порожній.
- **clustering:** `xTrain=X[:,fx]`, `yTrainCoord=X[:,fy]` (**сирі** координати, 2D-сцена); `labelsTrain` = **мітка кластера**
  (`Int32`; DBSCAN `-1` = шум). Осі = імена обраних ознак.
- **dim-reduction:** `xTrain=Z[:,0]`, `yTrainCoord=Z[:,1]` (2 компоненти `fit_transform`); `labelsTrain` = **справжня
  мітка** для фарбування (`Int32` дискретна АБО `Float64` неперервна — swiss-roll); якщо міток нема — **порожній масив**
  (один колір). Осі = «Компонента 1 / 2».
> Тип/семантику `labelsTrain` несе `sceneMeta` (K3.1), не extras. Коментар до `scene.labels*` у `types.ts` доповнити
> двома випадками (clustering=кластер, dim-reduction=істина/неперервна/порожньо) — **без прив'язки до номера рядка**.

**K3.1. `sceneMeta` — dtype/семантика міток (не extra, не shape).** runner повертає:
`sceneMeta: { labelsTrainDType: 'int32'|'float64'|'empty'; labelsSemantic: 'cluster'|'class'|'continuous'|'none' }`.
Worker гейтить читання `labelsTrain` (`toF64` при `'float64'`, інакше `toI32`); порожній → `'empty'/'none'`.

**K4. Capability-detection (як Ф2).** Кластер-мітки: `model.labels_` якщо є (KMeans/DBSCAN/Agglo), інакше
`pipe.predict(X_fit)` (GMM). Центроїди: `cluster_centers_` (KMeans) → інакше `means_` (GMM) → інакше нема
(**окремі `if`, НЕ `a or b` на numpy-масивах — інакше `ValueError: ambiguous truth value`, 1.2**).
М'які/жорсткі межі — тільки коли **fit-простір рівно 2D (`X_fit.shape[1]==2`)** і `hasattr(model,'predict')`
(scene завжди 2D — цього **недостатньо**, 1.11): KMeans/GMM — так; DBSCAN/Agglo — ні. Переюзаємо `_grid` + `pipe.predict`/
`pipe.predict_proba` (grid у **raw**-координатах, pipeline сам масштабує). Семантика для clustering — **регіони/
відповідальності кластерів**, не класів (K4.1).

**K4.1. Семантика boundary/proba для clustering.** `decisionBoundary.z` = id кластера (argmax компонента для GMM),
`probaSurface` (GMM) = **відповідальність** (max responsibility) у наявному режимі `mode:'confidence'` (з Ф1, мультиклас-
max-proba) — GMM `n_components>2` вписується без нового формату. Додати поле-мітку `kind?: 'class-region'|'cluster-region'`
(і `probaSurface.kind?: 'class-proba'|'cluster-responsibility'`) АБО коментар у типах — щоб UI/легенда не брехали.

**K5. Метрики рахує sklearn — у ПРАВИЛЬНОМУ просторі (інваріант 5).**
- Кластеризація на `X_model = pipe[:-1].transform(X_fit)` (простір estimator, 1.3): `silhouette_score`,
  `davies_bouldin_score`, `calinski_harabasz_score`; `inertia_` (лише KMeans); `n_clusters_found`;
  `n_noise` — **capability** (`hasattr(model,'core_sample_indices_')` або наявність `-1`, 2.2), не для всіх.
- ARI/NMI — лише коли у датасета є `y` **і мітки дискретні** (metadata датасета, не вгадування за dtype — swiss-roll
  має неперервний `t`, 1.12).
- Зниження: `explained_variance_ratio_` (сума перших 2 + покомпонентно, PCA); `trustworthiness` на **preprocessed**
  вході `X_model` (1.8) з `n_neighbors=min(5, max(1, n//2 - 1))`.
- **JS лише форматує** — кумулятивна дисперсія з `np.cumsum` у runner.
- **Повний guard (1.4):** `silhouette/DB/CH/silhouette_samples` визначені лише при `2 ≤ n_labels ≤ n_valid − 1`
  (де `n_valid` — не-шумові точки). Інакше метрики пропускаємо + warning (не крах).

**K6. Slow: t-SNE (та опц. spectral).** `cost:'slow'` → авто-ретрен **off** (кнопка «Обчислити»); скасування —
наявним `cancel()`/`hardRestart`. `constraints.maxSamples 1500` (тип `AlgorithmSpec.constraints.maxSamples` **уже є** з Ф0):
runner **субсемплить** X (детерміновано `RandomState(ds.randomState)`, `sel.sort()`) до ліміту ПЕРЕД fit при
`n > maxSamples`; `y` субсемплимо лише якщо `y is not None` (2.3) + warning «Показано підвибірку N із M».
Прогрес — **індетермінований спінер** (наявний `running`); покроковий PROGRESS не тягнемо (YAGNI).

**K7. `useAllFeatures` — task-aware (розширення J8).**
- **clustering:** як класифікація — за замовч. на **2 обраних ознаках** (сцена=вхід); `useAllFeatures` при `nFeatures>2`
  → fit на всіх, сцена = проєкція `(fx,fy)`, центроїди = `inverse_transform(centers)[:,[fx,fy]]`.
- **dim-reduction:** **завжди на всіх ознаках** → селектор ознак прихований; `useAllFeatures` форсовано true;
  `featureX/Y` не валідуються як координати.
- `normalize` (знає `algo.task`): clustering `allThreshold=2`; dim-reduction без feature-guard і без split-guard; poly=1.

**K8. Датасети через `task: TaskType[]` (мультизадачні).** Додаємо `'clustering'`/`'dim-reduction'` у `task`-масиви
наявних (blobs/moons/circles → +clustering; iris/wine/breast-cancer → +dim-reduction; iris → +clustering) — additive.
Нові власні генератори (`__aniso_blobs__`, `__varied_blobs__`) — гілка за `fn` (як `__sine_wave__`).
`swiss-roll` = `make_swiss_roll`; `digits` = builtin `load_digits`.

**K9. Нові extras — additive.** `centroids`, `silhouette`, `explainedVariance` (типи `ExtraKind` вже з Ф0).
**`components` (карта навантажень PCA) — НЕ оголошуємо в extras у Ф3** (зарезервований тип на майбутнє, 3.3);
PCA-registry його не декларує, щоб `buildVizTabs`/registry-тести не чекали невиконану extra.

---

## Що ЗМІНЮЄМО у вже-написаному `[РЕФАКТОР Ф2]`

1. `runner.py` — `_run` → диспетчер; винести supervised-тіло у `_run_supervised` (логіка без змін);
   `_run_unsupervised` (clustering+dim-reduction, K2–K7, з правильними просторами); власні генератори у `build_dataset`;
   субсемпл-guard (K6).
2. `types.ts` — additive: `extras.{centroids, silhouette, explainedVariance}`; `RunResult.sceneMeta` (K3.1);
   `ExperimentSpec.constraints?` (passthrough); `decisionBoundary.kind?`/`probaSurface.kind?` (K4.1);
   доповнити коментар `scene.labels*`. `AlgorithmSpec.constraints.maxSamples` — **уже існує**, лише використати.
3. `protocol.ts`/worker — typed-array `centroidsX/Y`, `silhouetteValues` (full-length, NaN для шуму); скаляр
   `silhouetteAvg` (1.6); JSON `explainedVariance`; `sceneMeta`; `labelsTrain` за `sceneMeta.labelsTrainDType`.
4. `buildSpec` — **єдина additive-зміна:** `spec.constraints = algo.constraints`. Poly/split-поля передаються як є;
   **buildSpec НЕ додає task-гілок** — runner ігнорує їх для unsupervised (1.9).
5. `normalize` — task-aware (K7).
6. `VizTabs`/`buildVizTabs` — набори для clustering/dim-reduction (гейт за extras).
7. `MetricsPanel` — задаче-залежні підписи (K5).
8. `DatasetPanel` — clustering: пара ознак **без split**; dim-reduction: **без селектора ознак** («Проєкція з N ознак у 2D»).
9. `PreprocessingPanel` — приховати split/stratify/poly для unsupervised; scaler лишити з **task-aware підписом** (2.9).
10. `Home` — секції «Кластеризація» і «Зниження розмірності» реальні.

---

## Порядок кроків

```
1 (types++) → 2 (runner: _run диспетчер + _run_unsupervised clustering, правильні простори) → 3 (worker++)
   → «залізна нитка кластеризації»: C1 kmeans + ClusterPlot + метрики end-to-end (перевірити центроїди зі scaler!)
   → 4 (norm/buildSpec/panels task-aware) → 5 (решта кластеризації C2–C4)
   → 6 (dim-reduction гілка runner + D1 pca + ProjectionPlot + ExplainedVariancePlot) → 7 (D2 tsne + slow/subsample/perplexity-clamp)
   → 8 (датасети) → 9 (viz доробка) → 10 (VizTabs/MetricsPanel/Home) → 11 (контент+пресети) → 12 (тести) → 13 (progress)
```

---

## КРОК 1 — Типи `[РЕФАКТОР Ф2]` (additive, канон 03)

```ts
// RunResult.extras (additive):
centroids?: { x: Float64Array; y: Float64Array }          // у RAW координатах сцени (після inverse_transform)
silhouette?: { values: Float64Array; avg: number }        // values: FULL length == scene.xTrain.length; NaN для шуму/невизначених
explainedVariance?: { ratios: number[]; cumulative: number[] }   // PCA; cumulative з np.cumsum (K5)
// components — НЕ оголошуємо у Ф3 (K9/3.3)

// RunResult (нове поле, K3.1):
sceneMeta: {
  labelsTrainDType: 'int32' | 'float64' | 'empty'
  labelsSemantic: 'cluster' | 'class' | 'continuous' | 'none'
}

// ExperimentSpec (passthrough субсемплу, K6):
constraints?: { maxSamples?: number }
// AlgorithmSpec.constraints.maxSamples — УЖЕ Є з Ф0 (types.ts:104-108); новий тип НЕ потрібен, лише прокинути.

// decisionBoundary / probaSurface (K4.1) — мітка семантики:
kind?: 'class-region' | 'cluster-region'          // decisionBoundary
kind?: 'class-proba'  | 'cluster-responsibility'  // probaSurface

// scene (коментар) — доповнити двома випадками (без прив'язки до номера рядка):
/** classification: класи(Int32); regression: ціль y(Float64);
 *  clustering: мітка кластера(Int32, -1=шум); dim-reduction: істинна мітка/неперервна(Int32|Float64) або порожньо. */
```
Усе additive → `deviations.md`.

---

## КРОК 2 — `runner.py`: диспетчер + `_run_unsupervised` `[РЕФАКТОР Ф2]`

### 2.1 `_run` → диспетчер (K1)
```python
def _run(spec_json, t0):
    spec = json.loads(spec_json); task = spec["task"]
    if task in ("clustering", "dim-reduction"):
        return _run_unsupervised(spec, t0)
    return _run_supervised(spec, t0)   # нинішнє тіло _run — лише перейменувати
```

### 2.2 Спільні хелпери (виправлені простори — рев'ю P0)
```python
def _fit_pipeline(X_fit, spec, params):
    steps = build_preprocessor({**spec["preprocessing"], "polynomialDegree": 1}, X_fit.shape[1])  # poly ignored (K2)
    Est = resolve_class(spec["algorithm"]["sklearnClass"])
    pipe = Pipeline(steps + [("model", Est(**params))]); pipe.fit(X_fit)
    model = pipe[-1]
    X_model = pipe[:-1].transform(X_fit) if len(pipe.steps) > 1 else X_fit   # простір estimator (1.3)
    return pipe, model, X_model

def _cluster_metric_guard(X_model, labels):
    labels = np.asarray(labels)
    valid = labels != -1
    Xs, Ls = X_model[valid], labels[valid]
    n = len(Ls); n_lab = len(np.unique(Ls)) if n else 0
    ok = 2 <= n_lab <= n - 1                       # sklearn-визначеність silhouette/DB/CH (1.4)
    return ok, valid, Xs, Ls

def _scene_centroids(pipe, model, fx, fy, use_all):
    centers = getattr(model, "cluster_centers_", None)
    if centers is None:
        centers = getattr(model, "means_", None)   # ОКРЕМИЙ if, не `a or b` на numpy (1.2)
    if centers is None:
        return None, None
    C = np.asarray(centers)
    if len(pipe.steps) > 1 and hasattr(pipe[:-1], "inverse_transform"):
        C = pipe[:-1].inverse_transform(C)          # назад у RAW (1.1); наші скейлери всі мають inverse_transform
    cols = [fx, fy] if use_all else [0, 1]
    return C[:, cols[0]], C[:, cols[1]]
```
> Fallback, якщо колись з'явиться scaler без `inverse_transform`: показувати display-центроїди як **середні raw-точки
> по мітці** у координатах сцени (для overlay краще, ніж scaled-координати на raw-осях). Наразі теоретичний
> (Standard/MinMax/Robust усі мають `inverse_transform`).

### 2.3 Гілка `clustering` (K3/K4/K5)
```python
fx, fy = _sel_features(ds, nf)
use_all = bool(ds.get("useAllFeatures")) and nf > 2
X_fit = X if use_all else X[:, [fx, fy]]
pipe, model, X_model = _fit_pipeline(X_fit, spec, params)
labels = model.labels_ if hasattr(model, "labels_") else pipe.predict(X_fit)   # GMM → predict (K4)

# scene: усі точки у *Train; осі — СИРІ fx/fy; labelsTrain = кластер (Int32)
ok, valid, Xs, Ls = _cluster_metric_guard(X_model, labels)
metrics = {}
if ok:
    metrics["silhouette"] = float(M.silhouette_score(Xs, Ls))
    metrics["davies_bouldin"] = float(M.davies_bouldin_score(Xs, Ls))
    metrics["calinski_harabasz"] = float(M.calinski_harabasz_score(Xs, Ls))
else:
    collected_warnings.append("Замало валідних кластерів для silhouette/DB/CH (треба 2 ≤ кластерів ≤ N−1).")
if hasattr(model, "inertia_"):
    metrics["inertia"] = float(model.inertia_)
# ARI/NMI — лише дискретні істинні мітки (metadata, не dtype) (1.12)
if y is not None and ds.get("labelsDiscrete", False):
    metrics["ari"] = float(M.adjusted_rand_score(y, labels))
    metrics["nmi"] = float(M.normalized_mutual_info_score(y, labels))
metrics["n_clusters_found"] = int(len(set(labels) - {-1}))
# n_noise — capability (2.2): DBSCAN або наявність -1
if hasattr(model, "core_sample_indices_") or np.any(labels == -1):
    metrics["n_noise"] = int((labels == -1).sum())

# extras
if "centroids" in extras_req:
    cX, cY = _scene_centroids(pipe, model, fx, fy, use_all)
    if cX is not None: centroidsX, centroidsY = cX, cY; extras_shape["centroids"] = True
if "silhouette" in extras_req and ok:
    sil_full = np.full(labels.shape[0], np.nan, dtype=float)
    sil_full[valid] = M.silhouette_samples(Xs, Ls)              # FULL length, NaN для шуму (1.5)
    silhouetteValues = sil_full
    extras_shape["silhouette"] = True
    extras_shape["silhouetteAvg"] = float(np.nanmean(sil_full))  # скаляр у JSON (1.6)
# межі — тільки fit-простір 2D + predict (K4/1.11)
if X_fit.shape[1] == 2 and hasattr(model, "predict"):
    if "decision-boundary" in extras_req:
        # _grid по СИРИХ fx/fy; pipe.predict(grid) → id кластера
        extras_shape["decisionBoundary"] = {"nx": GRID, "ny": GRID, "kind": "cluster-region"}
    if "proba-surface" in extras_req and hasattr(model, "predict_proba"):
        # mode:'confidence' = max responsibility (переюз Ф1), kind:'cluster-responsibility'
        extras_shape["probaSurface"] = {"nx": GRID, "ny": GRID, "mode": "confidence",
                                        "classLabel": None, "kind": "cluster-responsibility"}
```

### 2.4 Субсемпл (K6) — до fit, з guard `y is None`
```python
mx = spec.get("constraints", {}).get("maxSamples")
if mx and X.shape[0] > mx:
    sel = np.random.RandomState(ds.get("randomState", 42)).choice(X.shape[0], mx, replace=False)
    sel.sort()                                  # стабільний порядок scatter (2.3)
    X = X[sel]
    if y is not None: y = y[sel]                # НЕ падати на y=None (2.3)
    collected_warnings.append(f"Показано підвибірку {mx} із {int(...)} точок (ліміт швидкого рендера).")
```

### 2.5 `_result_arrays` (clustering)
`xTrain/yTrainCoord = сирі fx/fy`; `xTest/yTestCoord/predTest/labelsTest = порожні`; `labelsTrain = кластер (Int32)`;
`+ centroidsX/Y, silhouetteValues` (порожні, якщо нема); `db*` — переюз. `sceneMeta.labelsTrainDType='int32'`, `labelsSemantic='cluster'`.

---

## КРОК 3 — Worker + protocol `[РЕФАКТОР Ф2]`

Payload-масиви (transferables): `+centroidsX, centroidsY, silhouetteValues`. JSON-скаляри: `+explainedVariance`,
`+extrasShape.silhouetteAvg`, `+sceneMeta`, `+*.kind`. Збірка:
```ts
const labelsTrain = meta.sceneMeta.labelsTrainDType === 'float64' ? toF64('labelsTrain') : toI32('labelsTrain')
if (centroidsX.length && shape.centroids) extras.centroids = { x: centroidsX, y: centroidsY }
if (silhouetteValues.length && shape.silhouette)
  extras.silhouette = { values: silhouetteValues, avg: shape.silhouetteAvg }   // avg із runner, не рахуємо в JS (1.6)
if (shape.explainedVariance) extras.explainedVariance = shape.explainedVariance
// decisionBoundary/probaSurface — переюз, + прокинути shape.*.kind
```
`labelsTest/predTest` для unsupervised порожні (dtype байдужий). `sceneMeta` кладемо у `RunResult`.

---

## КРОК 4 — normalize / buildSpec / панелі task-aware `[РЕФАКТОР Ф2]`

- **normalize (K7):** clustering → `allThreshold=2`, split не валідуємо; dim-reduction → feature-guard off,
  `useAllFeatures` форсовано true, `polynomialDegree=1`. **Перплексіті-кламп t-SNE (1.7):** для будь-якого алго з
  параметром `perplexity` — `perplexity = min(perplexity, max(2, nSamplesState − 1))` (без algo_id; за наявністю параметра).
- **buildSpec (1.9):** **єдина зміна** — `spec.constraints = algo.constraints`. Poly/split передаємо як є; жодних task-гілок.
- **DatasetPanel (K2/K7):** clustering → пара ознак (як classification), **без** split-галочки; dim-reduction →
  **сховати** селектор ознак, показати «Проєкція з {nFeatures} ознак у 2D».
- **PreprocessingPanel (K2/2.9):** для unsupervised сховати `testSize/stratify/polynomialDegree`; scaler лишити з
  **task-aware** підписом: clustering — «Масштабування змінює відстані, а отже й кластери»; dim-reduction —
  «Масштабування змінює внесок ознак у проєкцію».

---

## КРОК 5 — Кластеризатори C1–C4 (04)

- **C1 `kmeans`** `sklearn.cluster.KMeans` · fast · extras `centroids, silhouette, decision-boundary` ·
  fixed `{n_init:"auto", random_state:42}` (n_clusters 1–15/3; init k-means++/random adv; max_iter 10–1000/300 adv).
  > `n_clusters=1` → silhouette/DB/CH відсутні (warning, не помилка). Контент: `inertia_` монотонно спадає з k —
  > «менше не завжди краще між різними k» (elbow — тема Ф4). Центроїди після scaler — `inverse_transform` (2.3 аудиту).
- **C2 `dbscan`** `sklearn.cluster.DBSCAN` · fast · extras `silhouette` (без centroids/boundary — нема `predict`) ·
  (eps 0.01–5 step0.01/0.5 — головний «ага»-слайдер; min_samples 1–50/5; metric euclidean/manhattan adv). Без random_state.
  > Tooltip eps: «діє у **масштабованому** просторі, якщо ввімкнено scaler». `min_samples=1` → багато дрібних кластерів
  > (edge для silhouette — покриває guard K5). Пам'ять DBSCAN ~O(n²) при великому eps — для n≤2000 прийнятно; за потреби
  > додати `constraints.maxSamples` і DBSCAN (не в базовому обсязі).
- **C3 `agglomerative`** `sklearn.cluster.AgglomerativeClustering` · medium · extras `silhouette` ·
  (n_clusters 2–15/3; linkage ward/complete/average/single). Без `predict`/центроїдів → без boundary (пояснити в статті).
  > `metric` не виносимо в UI (default euclidean) → `ward` завжди сумісний. Якщо колись додамо metric — guard ward↔euclidean.
- **C4 `gaussian-mixture`** `sklearn.mixture.GaussianMixture` · fast ·
  extras `centroids, silhouette, decision-boundary, proba-surface` (м'які межі — «ага» проти KMeans) ·
  fixed `{random_state:42}` (n_components 1–15/3; covariance_type full/tied/diag/spherical).
  Мітки = `predict`; центри = `means_` (inverse_transform). `probaSurface` — `predict_proba` max responsibility, shape
  `(grid, n_components)` → max по осі компонент (режим `confidence`, K4.1). Стаття: covariance_type ↔ форма меж; `aic/bic` — out-of-scope Ф3.
- **(опц.) C5 `spectral-clustering`** `SpectralClustering` · **slow** · `constraints.maxSamples 1500` — лише при достроковому закритті.

---

## КРОК 6 — Гілка `dim-reduction` runner + D1 PCA (04)

### 6.1 Гілка `dim-reduction` (K3/K5)
```python
X_all = X                                        # завжди всі ознаки (K7)
pipe, model, X_model = _fit_pipeline_transform(X_all, spec, params)   # scaler + model.fit_transform
Z = model_Z                                      # (n, n_components), Z[:, :2] — сцена
scene_x, scene_y = Z[:, 0], Z[:, 1]
# labelsTrain = y (Int32 дискретна / Float64 неперервна) або порожньо → sceneMeta
if hasattr(model, "explained_variance_ratio_"):
    evr = np.asarray(model.explained_variance_ratio_, dtype=float)
    metrics["explained_variance"] = float(evr[:2].sum())
    explainedVariance = {"ratios": evr.tolist(), "cumulative": np.cumsum(evr).tolist()}   # cumsum у runner (K5)
else:  # t-SNE
    k = min(5, max(1, X_model.shape[0] // 2 - 1))
    metrics["trustworthiness"] = float(M.trustworthiness(X_model, Z[:, :2], n_neighbors=k))   # на preprocessed X (1.8)
```
> `sceneMeta.labelsTrainDType`: swiss-roll → `'float64'`/`'continuous'`; digits/iris → `'int32'`/`'class'`; без міток → `'empty'`/`'none'`.

### 6.2 **D1 `pca`** `sklearn.decomposition.PCA` · fast · extras `explained-variance` (НЕ `components`, K9) ·
(n_components 2–10, **кламп `≤ min(nFeatures, nSamples)`** (аудит PCA); whiten bool adv). Сцена — 2 перші компоненти;
бар усіх `n_components`. Tooltip whiten: «змінює масштаб проєкції, але не «збільшує» explained variance».

---

## КРОК 7 — D2 t-SNE + slow/subsample/perplexity `[РЕФАКТОР Ф2]` (04, K6)

**D2 `tsne`** `sklearn.manifold.TSNE` · **slow** · `constraints.maxSamples 1500` ·
fixed `{n_components:2, init:"pca", random_state:42}` (perplexity 2–100/30; learning_rate 10–1000 log/200 adv;
max_iter 250–2000 step250/1000 adv). Метрика — `trustworthiness` (на preprocessed X, 1.8). `cost:'slow'` → авто-ретрен off.
- **perplexity-кламп (1.7):** `min(perplexity, n_samples − 1)` — у normalize (за станом) і hard-guard у runner (`if "perplexity" in params`).
- **Версія sklearn:** наш пін **1.6.1 ≥ 1.5** → параметр `max_iter` валідний (перейменований з `n_iter` у 1.5).
  Compat-shim `n_iter` **не потрібен** (фіксуємо нотаткою; при зміні піна — перевірити).
- Стохастичність: навіть із `random_state=42` координати залежать від версії sklearn/BLAS → smoke-тести **не** assert-ять точні координати, лише інваріанти (K12).
- UMAP **не включаємо у Ф3** (залежності/розмір/підтримка Pyodide) — у контенті згадуємо текстово (04:217). Pre-PCA до ~50 ознак для прискорення t-SNE — future-optimization (для digits 64 не критично).

---

## КРОК 8 — Датасети (06, K8)

### 8.1 Власні генератори (гілка за `fn`, K1) — `task:['clustering']`, `labelsDiscrete:true`
- **`anisotropic-blobs`** `fn='__aniso_blobs__'`: `make_blobs(n_samples, centers, cluster_std, random_state)` →
  `X = X @ [[0.6,-0.63],[-0.41,0.85]]`. Params: n_samples 50–2000/300, centers 2–8/3, cluster_std 0.1–3 step0.05/0.6.
  **Ключовий**: KMeans ламається (сферичне припущення), GMM (full covariance) — ні.
- **`varied-blobs`** `fn='__varied_blobs__'`: різні `cluster_std` на кластер, **правило для будь-якого `centers` (2.7):**
  ```python
  base = float(gp.get("base_std", 0.8))
  pattern = np.array([1.0, 2.5, 0.5, 1.7, 0.8])
  stds = base * pattern[:centers]               # контрольований контраст для «ага»-пресетів
  X, y = make_blobs(n_samples=n, centers=centers, cluster_std=stds, random_state=rs)
  ```
  Params: n_samples 50–2000/300, centers 2–5/3, base_std 0.3–2/0.8. Демонструє чутливість KMeans до **різної дисперсії/
  густини кластерів** (не просто до масштабу ознак, 2.8).

### 8.2 dim-reduction
- **`swiss-roll`** `make_swiss_roll` (n_samples 200–2000/1000; noise 0–1 step0.01/0.05). 3 ознаки; `y=t` (неперервний
  колір, K3, Float64). `task:['dim-reduction']`, `labelsDiscrete:false`.
- **`digits`** builtin `load_digits` (64 ознаки, 10 класів). `task:['dim-reduction','clustering']`, `labelsDiscrete:true`.
  **Зоряний кейс t-SNE.** Для clustering — лише через пресет `useAllFeatures:true` (5.1), не дефолт «дві ознаки=два пікселі».

### 8.3 Розширити `task`-масиви наявних (additive, K8)
- `blobs`, `moons`, `circles` → `+'clustering'` (`labelsDiscrete:true`).
- `iris`, `wine`, `breast-cancer` → `+'dim-reduction'`; `iris` → `+'clustering'`.
> Поле `DatasetSpec.labelsDiscrete?: boolean` (additive) — для гейта ARI/NMI (K5/1.12). buildSpec кладе його в `spec.dataset`.

---

## КРОК 9 — Нові візуалізації (08)

- **9.1 `ClusterPlot`** — scatter, колір = `labelsTrain` (дискретна кластер-палітра); шум `-1` → **сірі ×**;
  центроїди (`extras.centroids`) → великі ★; `decisionBoundary`/`probaSurface` (KMeans/GMM 2D) — підкладка регіонів/
  м'яких меж (переюз шарів `DecisionBoundaryPlot`, легенда «кластер», не «клас», K4.1). **Якщо `labelsTrain.length===0`
  → один trace/колір** (не індексувати `labelsTrain[i]`, 2.10). Plotly lazy.
- **9.2 `SilhouettePlot`** — «ножовий» профіль: точки з `Number.isFinite(value) && label!==-1`, згруповані за кластером,
  відсортовані; вертикальна лінія `silhouette.avg` (з runner). Plotly lazy.
- **9.3 `ProjectionPlot`** — 2D scatter компонент (`scene`), колір = `labelsTrain` (дискретна легенда або неперервна
  шкала — swiss-roll); `labelsTrain.length===0` → один колір (2.10). Осі = `featureNames`. Plotly lazy.
- **9.4 `ExplainedVariancePlot`** (PCA) — бар `explainedVariance.ratios` + лінія `cumulative` (друга вісь).
- **9.5 `MetricsPanel`** [РЕФАКТОР] — задаче-залежні картки:
  - clustering: **Silhouette** (головна) · Davies–Bouldin (менше=краще) · Calinski–Harabasz · Inertia (KMeans) ·
    ARI/NMI (лише за наявності) · «Кластерів знайдено» · «Шум» (лише за наявності, K5/2.2);
  - dim-reduction: **Пояснена дисперсія (2 комп.)** (PCA) або **Trustworthiness** (t-SNE).
  > Метрики можуть бути відсутні (guard K5) — картка не рендериться, не показуємо `undefined`.

Усі Plotly lazy (bundle-чек).

---

## КРОК 10 — `VizTabs` / `MetricsPanel` / `Home` `[РЕФАКТОР Ф2]` (K3)

`buildVizTabs(task, extras)`:
- **clustering:** Кластери(`cluster`) · Метрики(`metrics`) · [Силует(`silhouette`) — за `extras.silhouette`].
- **dim-reduction:** Проєкція(`projection`) · Метрики(`metrics`) · [Пояснена дисперсія(`explained-variance`) — за `extras.explainedVariance`].
Runtime-clamp `activeVizTab` (наявний useEffect, J5) — переюз. `Home`: секції C1–C4 і D1–D2 реальні.

---

## КРОК 11 — Контент + пресети (09) — ОБОВ'ЯЗКОВО (тест реєстру строгий)

Для КОЖНОГО нового алгоритму (6): **стаття** (6 секцій, 400–800 слів, KaTeX), **тултіп кожного параметра**, **≥3 пресети**.
Нові метрики: `content/metrics/{silhouette, davies_bouldin, calinski_harabasz, inertia, ari, nmi, explained_variance, trustworthiness}.md`.

**Пресети-«ага» (критерії приймання Ф3) — усі з ЯВНО зафіксованим scaler/noise/eps (5.2/5.3):**
- **KMeans на `anisotropic-blobs`** (`scaler:standard`, n_clusters=3 — витягнуті хмари ріже неправильно) vs
  **GMM на `anisotropic-blobs`** (`scaler:standard`, covariance_type=full — еліпси лягають правильно).
- **DBSCAN на `moons`** (`scaler:standard`, `noise` фіксовано, `eps` підібрано, min_samples=5 → 2 півмісяці) vs
  **KMeans на `moons`** (ріже навпіл).
- **t-SNE на `digits`** (perplexity 30 → 10 купок) + **PCA на `digits`** (частково перекриті) для контрасту.
- **KMeans/GMM на `digits`** — `useAllFeatures:true`, `scaler:standard`, n_clusters/n_components=10 (5.1).
- Agglomerative: linkage ward vs single (ланцюговий ефект). DBSCAN: малий eps → великий `n_noise`.
> Пресети можуть міняти датасет/scaler/ознаки (як Ф2). Стохастичні (t-SNE) — фіксований `random_state`.

---

## КРОК 12 — Тести

- `registry.test.ts`: строгий контент 6 нових; пресети валідні; `PHASE_STRICT` → усі реалізовані;
  `algorithms.tsne.constraints.maxSamples === 1500`.
- `buildVizTabs` (vizTabs.test.ts): `clustering{}` → `['cluster','metrics']`, `+silhouette` додає;
  `dim-reduction{}` → `['projection','metrics']`, `+explainedVariance` додає; runtime-clamp.
- `normalize.test.ts`: clustering `useAllFeatures` при `nFeatures>2`; dim-reduction не чіпає featureX/Y, poly=1;
  **perplexity-кламп** (n_samples=20, perplexity=100 → ≤19).
- `buildSpec.test.ts`: `spec.constraints.maxSamples` прокинуто для t-SNE; clustering extras без roc/confusion;
  `spec.dataset.labelsDiscrete` прокинуто.
- `urlState.test.ts`: round-trip `kmeans`/`pca`/`tsne` + нові датасети; невалідне → дефолт.
- **Runner smoke (headless/локально, не vitest — 05:129) — інваріанти, НЕ точні координати (t-SNE стохастичний):**
  - **kmeans/blobs (scaler=standard):** `n_clusters_found==3`; **центроїди в raw scene-range**, не біля 0 (перевірка
    inverse_transform, 1.1); `silhouette>0.5`; `decisionBoundary.kind=='cluster-region'`;
  - **kmeans centroids — не падає** на numpy-ambiguous (1.2);
  - **metrics у scaled-просторі:** синтетичний датасет, де raw- і scaled-silhouette помітно різні → runner збігається зі
    sklearn на **scaled** X (1.3);
  - **dbscan/moons:** `n_clusters_found==2`; `silhouette.values.length == xTrain.length`, шумові позиції — `NaN` (1.5);
    `centroids ∉ extras`, `decisionBoundary ∉ extras`; `n_noise` присутній;
  - **agglomerative/varied-blobs:** мітки є, silhouette рахується; без центроїдів;
  - **gmm/aniso-blobs:** `probaSurface.kind=='cluster-responsibility'`, центри = means_ (inverse_transform);
  - **guard:** датасет, де кожна точка — свій кластер → метрик нема + warning (не крах, 1.4);
  - **subsample без y:** датасет без міток + `maxSamples` → не падає (2.3);
  - **pca/digits:** `len(explainedVariance.ratios)==n_components`, `cumulative` монотонний ↑, `explained_variance∈metrics`;
  - **tsne/digits:** субсемпл до 1500 (warning); `trustworthiness∈[0,1]`; `perplexity` клампнуто при малому n; scene — 2 компоненти; explainedVariance нема;
  - **labels dtype:** swiss-roll → `sceneMeta.labelsTrainDType=='float64'`; digits → `'int32'`; без міток → `'empty'`;
  - **boundary off при useAllFeatures:** iris-clustering `useAllFeatures=true` → **немає** 2D `decisionBoundary` (1.11);
  - **gmm proba multi-component:** n_components=3 → payload plot-сумісний (max responsibility).
- **Bundle-чек:** головний чанк без plotly; нові viz — lazy.

---

## Гострі кути (перевіряй себе)

1. `_run` — диспетчер за `task` (рівно **4 гілки** total); supervised-тіло перейменоване, логіка не змінена (K1).
2. **Простори (P0 рев'ю):** сцена/центроїди — RAW (`inverse_transform`); метрики/trustworthiness — на `pipe[:-1].transform(X)`.
3. `centers` — окремі `if` (не `cluster_centers_ or means_` на numpy — ValueError, 1.2).
4. silhouette guard: `2 ≤ n_labels ≤ n_valid−1`; `values` — **full length з NaN** для шуму; `avg` — з runner (1.4/1.5/1.6).
5. Межі — лише `X_fit.shape[1]==2` + `predict` (scene 2D недостатньо, 1.11); семантика — кластер, не клас (K4.1).
6. ARI/NMI — лише дискретні `y` (metadata `labelsDiscrete`, не dtype, 1.12); `n_noise` — capability (2.2).
7. t-SNE: `perplexity < n_samples` (кламп), subsample до `maxSamples` з `sel.sort()` і guard `y is None` (1.7/2.3/K6).
8. `labelsTrain` може бути Float64 (swiss-roll) → worker гейтить за `sceneMeta.labelsTrainDType` (K3.1/2.1).
9. dim-reduction — завжди всі ознаки, селектор прихований; clustering — 2 ознаки (K7).
10. `components` (PCA) — **не** оголошуємо в extras Ф3 (K9/3.3); `explained-variance` — так.
11. Unsupervised без split; scaler лишається, poly/testSize/stratify ігнор (K2); buildSpec без task-гілок (1.9).
12. Нові власні генератори — гілка за `fn`; `varied-blobs` stds за правилом `base*pattern[:centers]` (2.7).
13. Пресети-«ага» — з ЯВНИМ scaler/eps/noise/random_state (5.2/5.3); digits-clustering лише `useAllFeatures:true` (5.1).
14. Кожен новий алгоритм: відкрити → обчислити (kmeans/pca авто; tsne — кнопка) → покрутити 2 параметри → усі вкладки.

---

## Мапа критеріїв приймання (10-roadmap Ф3)

| Критерій | Кроки |
|---|---|
| KMeans ламається на anisotropic, GMM — ні (пресети) | 5(C1,C4), 8.1(aniso), 9.1, 11 |
| DBSCAN знаходить moons, KMeans — ні (пресети) | 5(C1,C2), 8.3(moons+clustering), 9.1, 11 |
| t-SNE розділяє digits на купки (пресет) | 7(D2), 8.2(digits), 9.3, 11 |
| t-SNE не фрізить UI + скасовується кнопкою | K6, 7, cost:'slow'-гейт, cancel/hardRestart (Ф0–1) |

---

## Definition of Done Ф3

1. `tsc --noEmit`, `npm run lint`, `npm run test`, `npm run build` — зелені.
2. `npx serve -s dist`; глибокий refresh `/playground/tsne` — SPA fallback.
3. End-to-end (ручний + headless як Ф0–2): 6 нових алгоритмів; anisotropic (KMeans vs GMM); DBSCAN на moons;
   t-SNE на digits (без фрізу, скасовується); silhouette-профіль; PCA explained-variance; ARI/NMI на iris;
   **центроїди в правильних координатах зі scaler**; метрики збігаються зі sklearn (≥1 кейс на сімʼю, seed 42).
4. Bundle: головна без plotly; viz lazy.
5. Кожен алгоритм: стаття + тултіпи всіх параметрів + ≥3 пресети + тест реєстру зелений.
6. `docs/progress/phase-3.md`; відхилення — в `deviations.md`.

---

## Відхилення/доповнення для `deviations.md` (Ф3) — попередньо

- ➕ `RunResult.extras.{centroids, silhouette, explainedVariance}`; `RunResult.sceneMeta`; `ExperimentSpec.constraints?`;
  `decisionBoundary.kind?`/`probaSurface.kind?`; `DatasetSpec.labelsDiscrete?`; доповнено коментар `scene.labels*`. Additive, канон 03.
- 🔧 `_run` → диспетчер за `task` (4 гілки total); supervised-тіло без зміни логіки (канон 05:106-108).
- 🔧 Unsupervised без split; scaler лишається, poly/testSize/stratify ігноруються (гейт за task); buildSpec без task-гілок.
- 🔧 Простори: сцена/центроїди RAW (`inverse_transform`); метрики/trustworthiness на `pipe[:-1].transform(X)`.
- 🔧 Кластер-мітки/центри/межі/n_noise — capability (`labels_`/`predict`/`cluster_centers_`/`means_`/`core_sample_indices_`), не algo-id.
- 🔧 Нові власні генератори `__aniso_blobs__`, `__varied_blobs__` (гілка за fn); `varied-blobs` stds за правилом.
- 🔧 silhouette.values — full-length з NaN для шуму; `silhouetteAvg` — з runner. Guard `2 ≤ n_labels ≤ n−1`.
- 🔧 t-SNE subsample до maxSamples (детерміновано) + perplexity-кламп; `cost:'slow'` → ручний запуск.
- ⚠ `components` (PCA) відкладено; ARI/NMI лише дискретні; GMM `aic/bic` та pre-PCA для t-SNE — out-of-scope Ф3.
- 🔻 sklearn-пін 1.6.1 → `max_iter` (t-SNE) валідний, shim `n_iter` не потрібен.
- 🔻 Опційні C5/D3/D4 — лише при достроковому закритті фази. Прогрес t-SNE — індетермінований спінер.

---

## Як опрацьовано рев'ю

- **Виправлено inline (P0):** 1.1 (inverse_transform центроїдів), 1.2 (окремі if замість numpy `or`),
  1.3 (метрики на transform-просторі), 1.4 (повний guard `2≤n_lab≤n−1`), 1.5 (silhouette full-length+NaN),
  1.6 (silhouetteAvg у protocol), 1.7 (perplexity-кламп), 1.8 (trustworthiness на preprocessed + n_neighbors),
  1.9 (buildSpec формулювання), 1.11 (fit-space 2D для boundary), 1.12 (ARI/NMI лише дискретні).
- **Виправлено inline (P1):** 2.1 (sceneMeta замість labelsContinuous), 2.2 (n_noise capability),
  2.3 (subsample guard y=None + sel.sort), 2.5 (kind у boundary/proba), 2.6 (GMM confidence-режим),
  2.7 (varied-blobs stds-правило), 2.8 (формулювання «дисперсія/густина»), 2.9 (task-aware scaler-підпис),
  2.10 (labels.length===0 у plot).
- **Виправлено суперечності:** 3.1 («4 гілки» замість «4-та і 5-та»), 3.2 (=1.5), 3.3 (components не в extras Ф3).
- **Прийнято як нотатки/guardrail (аудит алгоритмів + P2):** KMeans (inertia-монотонність, n_clusters=1 warning),
  DBSCAN (eps у scaled, min_samples=1, O(n²) пам'ять), Agglomerative (ward↔euclidean, нема predict),
  GMM (covariance_type, aic/bic out-of-scope), PCA (n_components≤min(nF,nS), whiten-tooltip), t-SNE (стохастичність
  smoke, pre-PCA future).
- **Фактичні поправки до рев'ю (на користь менше роботи):** 1.10 — `AlgorithmSpec.constraints.maxSamples` **уже існує**
  (types.ts:104-108), новий тип не потрібен, лише passthrough+тест; 2.4 — пін 1.6.1 має `max_iter`, compat-shim не потрібен.
- **Редакційне (9):** «регресія проходить» (мале п), «4 гілки», «дисперсія/густина» замість «масштаб», прибрано
  прив'язку до номера рядка коментаря, UMAP «не включаємо (залежності/Pyodide)» замість «недоступний».
