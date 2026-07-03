# Відхилення від плану

Формат запису: **що** → **чому** → **на що замінено / як вирішено**.

---

## Фаза 0

### 1. Поля `RunResult.extras.decisionBoundary` перейменовано
- **Що:** канон `03-registry-and-types.md:208` — `decisionBoundary: { x, y, z: Float64Array, nx, ny }`.
  У коді: `{ xAxis, yAxis, z: Int32Array, nx, ny }`.
- **Чому:** `x`/`y` двозначні (можна прийняти за плоский mesh); це унікальні осі сітки.
  `z` для decision-boundary — класи (цілі), тож `Int32Array` точніший за `Float64Array`.
- **Вирішено:** `probaSurface.z` лишається `Float64Array` (ймовірності). Назви `xAxis`/`yAxis`
  використовуються послідовно в типах, воркері та Plot. Зафіксовано у phase-0-plan.md, КРОК 2.

### 2. `traceback` → `pythonTraceback`
- **Що:** канон суперечить сам собі — `03:228` має `RunError.pythonTraceback`,
  `05:36` у протоколі — `traceback`.
- **Чому:** потрібна одна назва наскрізь (протокол ↔ клієнт ↔ RunError).
- **Вирішено:** стандартизовано на `pythonTraceback` скрізь.

### 3. `pandas` не вантажиться на boot
- **Що:** канон `05:15` вантажить `["numpy","scikit-learn","pandas"]`.
- **Чому:** у Фазі 0 немає CSV/DataFrame-датасетів; pandas лише сповільнює boot.
- **Вирішено:** boot вантажить `['numpy','scikit-learn']`. pandas повернути у Фазі 2 (CSV).

### 4. Vitest ^2 замість ^1
- **Що:** `02-tech-stack.md:87` орієнтує на `vitest ^1`.
- **Чому:** середовище розробки — Node 25; Vitest 2 стабільніший на новому Node.
- **Вирішено:** `vitest ^2.1`, той самий API (`vitest run`, `expect`, мок-воркер). Мажор у межах інструментальної залежності, поведінка тестів незмінна.

### 5. Додано `@radix-ui/react-collapsible`
- **Що:** у списку `02-tech-stack.md` Radix-примітиви перелічені вибірково (Tooltip/Tabs/Select/Slider/Dialog/Switch).
- **Чому:** секція «Додатково» у `ParamPanel` (КРОК 11) потребує Collapsible.
- **Вирішено:** додано `@radix-ui/react-collapsible` — той самий постачальник примітивів, у дусі стеку.

---

## Фаза 1

### 6. sklearn pin 1.6.1 — API SVC(probability)/LogReg(penalty) лишаємо
- **Що:** у sklearn ≥1.8 `SVC(probability=True)` і `LogisticRegression(penalty=...)` — deprecated.
- **Чому:** Pyodide 0.27.5 пінить sklearn **1.6.1**, де ці API валідні (перевірено e2e).
  Міграція зараз зламала б генеричність runner (потрібні per-algo обгортки) — YAGNI.
- **Вирішено:** лишаємо API. **TODO перед оновленням sklearn:** SVM → `CalibratedClassifierCV(SVC(), ensemble=False)`;
  LogReg `penalty` → `l1_ratio`/`C`. Зафіксовано коментарями в `svm-classifier.ts`/`logistic-regression.ts`.

### 7. Additive-поля типів (канон дозволяє додавати)
- `RunResult.metricsTrain?`, `RunResult.runSeq` (присвоює EngineClient); `RunError.code`
  (`python-error`|`timeout`|`cancelled`|`validation-error`); `ProbaSurface.mode` (`p1`|`confidence`) + `classLabel?`;
  `DatasetSpec.generator.fixedParams?`; `extras.confusionMatrix/rocCurve/prCurve` (доведено до канону 03).
- `RunResultTransfer = Omit<RunResult,'runSeq'>` — воркер не шле runSeq.

### 8. Три явні сіди (детермінізм URL)
- **Що:** канон мав один сід. Розчеплено на `datasetRandomState` (генератор), `split.randomState`, model `random_state`.
- **Чому:** shareable-URL має відтворювати датасет, спліт і модель незалежно (I2).
- **Вирішено:** усі три в стані/URL, дефолт 42. `buildSpec` прибирає `random_state` з `genParams` — джерело лише `dataset.randomState`.

### 9. `PresetSpec.state` — `datasetId`+`datasetParams` замість `state.dataset: ExperimentSpec['dataset']`
- **Чому:** канонічний повний dataset-об'єкт дублює реєстр і незручний для пресета.
- **Вирішено:** шейп вирівняно зі стором (без шару-перекладача). Тест реєстру валідує `preset.state.params` проти ParamSpec.

### 10. KNN `p` — int 1/2 (не select); SVM `gamma_auto` відкладено; toast власний
- `p`: sklearn — positive numeric; навмисно обмежуємо UI до цілих 1/2 (уникаємо numeric-select-касту).
- `gamma`: лише числове (без перемикача scale/auto) — YAGNI у Ф1; одна умова visibleWhen.
- Toast: власний мінімальний `toastStore`+`ToastHost` (без `@radix-ui/react-toast`).

### 11. Динамічні крос-обмеження + препроцесор poly→scaler
- `normalize` (єдиний гейт I3) + hard-guard у runner: classification-nd (`n_informative≤n_features`,
  `n_classes≤2**n_informative`), KNN (`n_neighbors≤train`, clamp+warning), Poly (`degree.max` за оцінкою ознак, поріг 1000).
- Препроцесор: порядок **poly → scaler → model** (модель бачить масштабовані поліноміальні ознаки).
  Невідомий scaler → ValueError (не тихий ігнор).

### 12. Runner-тести — headless smoke, не Python-CI
- **Що:** рев'ю просило Python-юніт-тести runner у CI.
- **Чому:** канон `05:129` забороняє Python у CI (браузерний рантайм). 
- **Вирішено:** headless-чекліст (7 кейсів) прогнано локально; e2e через Playwright + system Chrome (як у Ф0).

### 13. URL — легкий namespacing, не повний nested
- `d`, `d.<p>`, `ds`, `a.<p>`, `pre.<p>`, `split.<p>`, `fx/fy/all/viz`. `decodeState` — total (I4).

---

## Фаза 2

### 14. Additive-поля типів (канон 03 дозволяє додавати)
- `RunResult.extras.{regressionCurve, featureImportance, coefficients, treeStructure, lossCurve}` + `treeClassNames`;
  `TreeNodeJson` — **tagged union** `value: {kind:'classification',counts,predictedClass} | {kind:'regression',prediction}`.
- `coefficients` — з полем `aggregation: 'none' | 'l2-norm-over-outputs'` та `intercept: number | number[]`.
- `DatasetSpec.{featureNamesUk, classNamesUk, targetNameUk}`; `ExperimentSpec.dataset.featureNamesBase`.
- `BaseParamSpec.default` розширено до `… | null`; `IntParamSpec.default: number | null` — для noneable-int (max_depth=None).
- `scene.labels*` перевантажені: classification=класи(Int32), regression=ціль y(Float64) — задокументовано коментарем.

### 15. Дозволені розгалуження runner (уточнення інваріанта 4)
- runner НЕ гілкує за `algo_id`. Дозволено: (1) за `task` у `_run`; (2) за `DatasetSpec.kind`/`fn` у `build_dataset`
  (builtin `load_*`, власний `__sine_wave__`); (3) capability-detection `hasattr(model, coef_|feature_importances_|tree_|loss_curve_)`.
- `regressionCurve` — task-viz-extra (не capability): рахується коли pipeline отримує рівно 1 raw-ознаку (після poly вихід більший — перевіряємо СИРИЙ вхід).

### 16. MLP `hidden_layer_1..3 → hidden_layer_sizes`
- Складання — генерично у `buildSpec` (числове сортування, відкидання 0, мінімум `[1]`), не в runner, не per-algo.

### 17. `sine-wave` — власний генератор у runner
- Гілка `fn=='__sine_wave__'`: `X~U(-2.5,2.5)`, `y=sin(3x)+N(0,noise)`, сід зі стану. Ключовий для poly-регресії (візитівка Ф2).

### 18. `coef_` 2D → L2-норма по виходах
- Мультиклас/мультивихід дає `coef_` форми `(n_outputs, n_features)` → експортуємо L2-норму по осі виходів (`aggregation`);
  несумісна форма → coefficients не експортуємо. `intercept` — скаляр або масив.

### 19. `'none'`-select → Python `None`
- Значення select `'none'` (напр. `max_features`) `buildSpec` конвертує в `null` → sklearn отримує `None`. Разом із noneable-int→null (Ф1).

### 20. RandomForestRegressor default `max_features` = усі
- Для регресора sklearn-default `max_features=1.0` (усі ознаки), НЕ `'sqrt'` як у класифікатора. Дефолт спеки — `'none'` (=усі).

### 21. HistGradientBoosting — sklearn-native заміна XGBoost + `min_samples_leaf`
- XGBoost недоступний у Pyodide → `HistGradientBoosting{Classifier,Regressor}`. Не має `feature_importances_` (тому цього extra нема).
- `min_samples_leaf` винесено в UI (sklearn-default 20 завеликий для toy-датасетів ~200 точок).

### 22. VizTabs — task-aware + runtime-clamp
- Набір вкладок будується за `task` + наявними `result.extras` (гейт за результатом). Невалідна `activeVizTab`
  клампиться у самому компоненті через `useEffect` (result.extras відомий лише після рану, normalize його не знає).

### 23. Ridge/Lasso без fixed random_state; свідомо omitted criterion-опції
- `random_state` діє лише для Ridge(solver sag/saga) / Lasso(selection='random') — при дефолтах не ставимо.
- `criterion='log_loss'` (DT/RF-clf) і `'poisson'` (DT/RF-reg) свідомо не додаємо у Ф2 (не розширюємо навчальний surface).

### 24. pandas лишається відкладеним
- builtin `load_*` повертають numpy (Bunch), не DataFrame → pandas не потрібен. CSV/DataFrame — Ф5.

### 25. Регресійні залишки — test-only
- RegressionPlot «Залишки» і «Передбачене vs Справжнє» будуються лише для тесту (без `predTrain`-масиву): цього достатньо для сигналу узагальнення.

---

## Фаза 3

### 26. Additive-поля типів (канон 03 дозволяє додавати)
- `RunResult.extras.{centroids, silhouette, explainedVariance}`; `RunResult.sceneMeta` (`labelsTrainDType`/`labelsSemantic`);
  `ExperimentSpec.constraints?.maxSamples`; `ExperimentSpec.dataset.labelsDiscrete`; `DatasetSpec.labelsDiscrete`;
  `DecisionBoundary.kind?` / `ProbaSurface.kind?` (class-region vs cluster-region / class-proba vs cluster-responsibility);
  доповнено коментар `scene.labels*` (clustering=кластер −1=шум; dim-reduction=істина/неперервна/порожньо).
- `AlgorithmSpec.constraints.maxSamples` **уже існував** з Ф0 — новий тип не додавали, лише прокинули у spec.

### 27. `_run` → диспетчер за `task` (4 гілки total)
- Дозволено каноном 05:106-108 («4 гілки за типом задачі»). Тіло Ф0–2 винесено у `_run_supervised` **без зміни логіки**
  (regression/classification проходять ті самі тести); `_run_unsupervised` → `clustering` / `dim-reduction`. Жодного `if algo_id`.

### 28. Простори обчислень (виправлення з рев'ю)
- Модель фітиться через `Pipeline(scaler+model)`, тож `cluster_centers_`/`means_`/embedding — у scaled-просторі.
- Сцена й **центроїди** — RAW (`pipe[:-1].inverse_transform`); **метрики** кластерів і **trustworthiness** — на
  `pipe[:-1].transform(X)` (простір estimator). Grid меж — у RAW (pipeline масштабує сам).

### 29. Capability-detection у кластеризації (не algo_id)
- Мітки: `labels_` або `predict` (GMM). Центри: `cluster_centers_` → `means_` (окремі `if`, не `a or b` на numpy).
- Межі/proba: лише `X_fit.shape[1]==2` + `predict`/`predict_proba` (KMeans/GMM; DBSCAN/Agglo — ні). `n_noise` — за
  `core_sample_indices_` або наявністю `-1`. GMM `probaSurface` — max responsibility у наявному режимі `mode:'confidence'`.

### 30. Guard і форма silhouette
- `silhouette/DB/CH/samples` рахуємо лише при `2 ≤ n_labels ≤ n_valid−1` (не-шумові точки); інакше пропуск + warning.
- `silhouette.values` — **full-length** (== `scene.xTrain`), `NaN` для шуму/невизначених; `avg` — з runner (не рахуємо в JS).

### 31. Власні генератори кластеризації + subsample
- `__aniso_blobs__` (make_blobs + лінійне спотворення), `__varied_blobs__` (різний cluster_std на кластер, `base*pattern[:centers]`) —
  гілка за `fn` (як `__sine_wave__`). t-SNE субсемпл до `maxSamples 1500` (детерміновано `sel.sort()`, guard `y is None`) + warning.

### 32. Гейти клампів у runner
- perplexity-кламп t-SNE (`< n_samples`), n_components-кламп PCA (`≤ min(nF, nS)`) — за наявністю параметра, не за algo_id.
  normalize робить best-effort perplexity-кламп (лише коли `datasetParams.n_samples` є); builtin довірено runner.

### 33. Свідомо out-of-scope Ф3
- ARI/NMI — лише дискретні `y` (metadata `labelsDiscrete`, не dtype); `components` (карта PCA) не оголошено в extras
  (зарезервований `ExtraKind`); GMM aic/bic, pre-PCA для t-SNE, покроковий PROGRESS t-SNE — відкладено.
  UMAP не включено (numba недоступний у Pyodide) — згадка текстом у статті t-SNE. Опційні C5/D3/D4 — не реалізовано.

## Фаза 4 — Інструменти аналізу + розділ «Навчання»

### 34. Новий канал обчислення `ANALYZE` (криві)
- Другий вид рану окремо від `TRAIN`: повідомлення `ANALYZE`/`ANALYSIS_RESULT`, точка входу `run_analysis(spec, analysis)`.
  Розгалуження ЛИШЕ за `analysis.kind` (validation-curve/learning-curve/cv-scores/elbow) — вісь, паралельна до 4 task-гілок.
- Назви `RESULT`/`RUN_ERROR` **не** перейменовано (мінімальний churn Ф0–3); `RUN_ERROR` обслуговує й analyze.
- Аналіз повертає чистий JSON (малі масиви <300) — **без transferables** і без `_result_arrays`.

### 35. Клієнт: узагальнено до job `train|analyze`
- `PendingJob` union; один `running` + один `queued`, **latest-wins по обох kinds**. Семантика скасування:
  queued→reject миттєво; running→результат ігнорується за `requestId`; реальне переривання — лише `terminate()`+reboot.
- `PROGRESS` активовано і розширено `done/total` (не лише pct/note). onProgress callback `{pct,done,total,note}`.

### 36. Авто-обчислення tab-family-aware
- `usePlayground`: на scene-табах рахуємо сцену (як раніше), на `curves`/`elbow` — аналіз (через `useCurves`). Ніколи не
  паралельно (один CPU у Pyodide). `activeVizTab` — тригер (повернення на scene-таб дораховує сцену). Чесний stale-UI не додавали
  (метрики оновлюються при поверненні; окремий бейдж — YAGNI).

### 37. Криві: лінь + per-key кеш; ключ виключає значення свіп-параметра
- `analysisStore` — per-key (`entries` Map, `runningKey`), LRU 50. `useCurves` авто-рахує лише в межах budget
  (`estimatedFits ≤ 40 && nSamples ≤ 1500 && cost!=='slow'`), інакше кнопка «Порахувати». Canonical cache-key (stable sort,
  roundStable, `schema:1`) **виключає** `params[sweep.param]` → крутіння свіп-слайдера лише рухає вертикальну лінію.
- runner **завжди** перезаписує свіп-param значеннями з `sweep.values` (ніколи не бере scene-значення для fit).

### 38. Детермінований CV-splitter + NaN-safety
- `_make_cv`: `StratifiedKFold/KFold(shuffle=True, random_state=split.randomState)` — не `cv=int` (той дає shuffle=False).
- `error_score=np.nan` + `_safe_float`→`null` (навчальний UI не крашиться на поганому фолді); замість `validation_curve` —
  ручний `cross_validate`-цикл (для прогресу «N з M»). Значення свіпу типізуються `valueKind` (`_coerce_sweep`), не за estimator-default.

### 39. Elbow = WCSS (не inertia)
- `ElbowResult.wcss` + `source: 'model-inertia'|'computed-wcss'`: KMeans → `inertia_`; Agglomerative → генеричний WCSS у
  scaled-просторі. Підпис осі «WCSS», не «inertia». Гейт вкладки «Підібрати k» — за наявністю параметра `n_clusters`.

### 40. Прогрес «N з M» через Python→JS callback
- runner кличе опційний `__emit_progress__(done,total)` у циклах validation/elbow; воркер ставить його перед раном і
  чистить (`__emit_progress__ = None`) у `finally`. Доставка з зайнятого воркера підтверджена e2e (headless) — fallback
  на worker-driven цикл **не** знадобився.

### 41. Розділ `/learn`
- Роути розведено: `/learn` (індекс), `/learn/concept/:id`, `/learn/algorithm/:id`; `/learn/:legacyId` → стаття (сумісність).
- TOC — спільні хелпери `lib/toc.ts` (`slugifyHeading`/`extractToc`), той самий slug у парсері й у `MarkdownView` (override h2/h3,
  дедуп-лічильник). **Без** нового rehype-плагіна. 10 концептів; кожен має ≥1 валідний `?preset=<id>`-лінк (гейт тестом).
- `?preset=<id>`: порядок defaults→preset→explicit у `resolveInitPatch`; `encodeState` не пише `preset` → «спожитий» на першому write.

### 42. Тултіпи метрик + хінт оверфітингу
- Бейджі метрик у Radix-тултіп з `extractMetricShort` (robust-очистка markdown/KaTeX; повний док — кліком). Хінт оверфітингу
  відкриває саме `curves`+`validation-curve` (нові UI-поля стору `activeCurveKind`/`activeSweepParam`, не серіалізуються) + лінк на концепт.

### 43. Свідомо out-of-scope Ф4
- Scoring фіксований accuracy/r2 (селектор — ні); learning/cv — індетермінований прогрес (один виклик sklearn); глосарій-
  автопідсвітка (09:94) — відкладено у Ф5. Порівняння/історія/CSV/деплой — Ф5.

## Фаза 5 — Порівняння, історія, поліровка, деплой

### 44. CSV — рантайм-датасет поза статичним реєстром
- `kind:'csv'` у `ExperimentSpec.dataset` (+`token`) і `DatasetSpec.csvToken`. CSV не в `DATASETS`; `csvStore` реєструє
  синтетичний `DatasetSpec` через `registerRuntimeDataset` (реєстр лишається статичним джерелом правди для алгоритмів).
- `getDataset`/`getDatasetsForTask`/`decodeState` визнають рантайм-датасети (та ж сесія); після reload CSV зникає → фолбек.

### 45. CSV register-once КОПІЄЮ (не transfer)
- `REGISTER_CSV`(окремі `xBuffer`/`yBuffer`+`yDtype`)/`CSV_REGISTERED`/`UNREGISTER_CSV`. Шлемо structured-clone копію
  (postMessage без transfer-list) — канонічний буфер у клієнта не detach-иться. `EngineClient.csvRegistry` тримає канонічні
  payload-и; ре-реєстрація після рестарту (`workerKnownTokens` очищається на `hardRestart`, re-register на `READY`) + lazy перед train.
- `runner.build_dataset` гілка `kind:'csv'` (генерична, читає `__datasets__[token]`); `register_csv`/`unregister_csv` у runner.

### 46. CSV-парсер і кодування — коректність даних
- Власний **повний RFC-4180** парсер (лапки/екрановані `""`/коми й переноси в полях/CRLF/BOM); строгий `Number()`-детект
  (не `parseFloat`). Кодування ознак — **one-hot/ordinal** (LabelEncoder для X — методологічно неправильно; лише для цілі).
  Пропущені: порожня ціль/числова ознака/NaN/Inf → зрозуміла помилка. Не-підтримка (`;`/TSV/десяткова кома/не-UTF-8) — задокументована.

### 47. Порівняння — послідовно з generation-guard
- `compareStore`: до 4 слотів, `dirty`/`cancelled`-статуси, `currentSpecHash`/`lastRunSpecHash`; `runAllDirty` з `runId`-guard
  (stale-результат не пишеться); переюз `buildSpec` через синтетичний core; таблиця — **union УСПІШНИХ** ключів + `METRIC_META`
  (напрямок підсвітки); зміна task датасета скидає несумісні слоти. Повне редагування параметрів на слот.

### 48. Історія — авто-запис із дедупом (без крихкого дебаунсу)
- `historyStore` (persist v1 + `migrate`/hydrate-валідація + `safeStorage`-guard для не-браузерних оточень); повні `metrics`;
  dedup `algo|kind|(fp|dataset)|qs`; caps 250/50/200 (pinned не витісняється); `buildRestoreUrl` (навігує компонент).
- **Відхилення від плану (рев'ю B3):** замість дебаунсу 1.5с — прямий запис на кожен успішний ран. Причина: авто-ретрен
  залежить від `status` і перезапускає ефект (ready→running→ready), що **нескінченно ресетило** 1.5с-дебаунс → нічого не
  писалось. Дедуп-за-`qs` у сторі й так колапсує ідентичні авто-ретрени, а distinct-стани журналюються одразу.

### 49. Світла тема — фліп сірої палітри (0 змін у компонентах)
- Сіра шкала Tailwind перевизначена на CSS-змінні; темна = стандартна шкала, світла = **дзеркальна** (50↔950 …). Тож
  surfaces (gray-900/950) світлішають, текст (gray-100/200) темніє — уся app-палітра фліпається централізовано без `dark:`-дублів
  і без правки ~40 компонентів. No-flash pre-hydration скрипт у `index.html`.

### 50. Перф — lazy роути
- `React.lazy` роут-компонентів (`Playground`/`Compare`/`History`/`Learn*`/`About`) → головний чанк 943 КБ → **220 КБ**;
  Plotly лишається у lazy-чанку.

### 51. Деплой-готовність (не live-деплой)
- `vite base` через `BASE_PATH`; `basename` нормалізований із `import.meta.env.BASE_URL`; postbuild `dist/index.html`→`dist/404.html`
  (не raw public — рев'ю E1); `vercel.json` rewrites + `public/_redirects`; `npm run deploy` (gh-pages); README + `git init`.
- Критерій роадмепу «живий лінк» закривається лише після push користувача (потрібні його remote/хостинг) — режим live-deployed.

### 52. Свідомо out-of-scope Ф5
- IndexedDB-персист CSV (restore за fingerprint у тій же сесії; після reload — «завантаж повторно»). Селектор scoring кривих,
  глосарій-автопідсвітка (з Ф4). Deep-мобільна поліровка compare/wizard — базова адаптивність є, не блокер (00:63).
