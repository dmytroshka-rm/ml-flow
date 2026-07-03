# Фаза 4 — Детальний план реалізації «Інструменти аналізу + розділ „Навчання“» (v2, після рев'ю)

Мета: дати другий, **на-вимогу** вид обчислення — **криві навчання** (validation / learning / cross-validation для всіх
supervised; k-selection «elbow» для кластеризаторів із `n_clusters`) — і повноцінний освітній розділ **`/learn`** з
10 концептами, тултіпами метрик та хінтом про оверфітинг із лінком у теорію.

Фаза закрита ⇔ всі критерії приймання з `docs/10-roadmap.md` (Фаза 4) виконані і чекліст пройдено вручну.

Спираємось на весь код Ф0–3. **Це найбільший стрибок за архітектурою обчислень**: досі був рівно один вид рану
(`TRAIN` → сцена+метрики+extras). Ф4 уводить **другий канал** (`ANALYZE` → криві), який ділить той самий воркер і той
самий single-slot клієнта.

> **Пастка №1 — конкуренція двох обчислень.** У Pyodide один CPU і воркер обробляє одне повідомлення за раз. Якщо і
> scene-retrain, і curve-recompute захочуть виконатись одночасно — вони поб'ються об `latest-wins` клієнта. Тому Ф4
> **не** запускає їх паралельно: авто-обчислення щоразу рахує **рівно одне** (сцену АБО активну криву) за родиною
> активної вкладки. Клієнт лишається single-slot; узагальнюємо його «job» до `train | analyze`.

> **Пастка №2 — «latest-wins» ≠ реальне скасування Python (рев'ю 1.1).** Поки Python синхронно рахує у воркері, новіший
> запит **не** перериває його — лише ігнорується його результат (за `requestId`). Реальне переривання — **тільки**
> `worker.terminate()` + reboot (наявний `hardRestart`). Семантику зафіксовано явно (L1).

---

## Наскрізні інваріанти Фази 4 (нове — читати перед кроками)

**L1. Analysis — окремий канал; чітка семантика скасування.** Нове повідомлення `ANALYZE { requestId, spec, analysis }`
і точка входу `run_analysis(spec_json, analysis_json)`. Клієнт лишається single-slot: `PendingJob = { requestId, kind:'train'|'analyze', … }`, один `running` + один `queued`, **latest-wins по обох kinds**. Семантика (рев'ю 1.1):
```
// queued job          → reject/replace миттєво (ще не стартував у воркері)
// running job          → НЕ переривається; його РЕЗУЛЬТАТ ігнорується за requestId (stale)
// реальне переривання  → лише worker.terminate() + reboot (hardRestart)
// кнопка «Скасувати» / 60с-timeout → cancel() → hardRestart (термінує воркер, звільняє slot, boots заново)
```
Наслідок, який чесно документуємо в UI: доки важкий `analyze` реально крутиться у воркері, новіший `train` **не стартує**,
доки або Python-джоба завершиться, або користувач натисне «Скасувати» (термінація). 60с-timeout для `analyze` = той самий
шлях, що для `train`: reject + `hardRestart`.

**L2. Авто-обчислення обирає ЩО рахувати за родиною активної вкладки.** Один потік авто-ретрену (переюз дебаунсу 400 мс):
- активна вкладка ∈ scene-родина (`decision-boundary`/`regression`/`cluster`/`projection`/`metrics`/…) → рахуємо **сцену** (`engine.run`, як Ф0–3);
- активна вкладка ∈ analysis-родина (`curves`/`elbow`) → аналіз веде `useCurves` (`engine.analyze`), scene-train **не** dispatch-иться.
`activeVizTab` тепер теж тригер (повернення на scene-таб після зміни на «Кривих» → дорахунок сцени). **Чесно показуємо в
UI:** доки активна analysis-вкладка, scene-метрики можуть бути на крок «позаду» — бейдж «Сцена оновиться після повернення
на вкладку візуалізації» (рев'ю 2, Q2).

**L3. Криві — ліниві + кешовані; ключ кешу ВИКЛЮЧАЄ значення свіп-параметра.** Обчислюються лише при активації
analysis-вкладки. Крутіння **свіп-слайдера** лише рухає вертикальну лінію «поточне значення» (крива з кешу, 0 обчислень);
зміна будь-якого іншого входу → новий ключ → перерахунок. **Runner-інваріант (рев'ю 2.3):** для validation-curve/elbow
runner **завжди** перезаписує `params[sweep.param]` значеннями з `analysis.sweep.values` — ніколи не бере scene-значення
свіп-параметра для fit-ів. Тож cache-miss на «сусідньому» свіп-значенні дає **той самий** результат.

**L4. runner генеричний — розгалуження ЛИШЕ за `analysis.kind`.** Нова вісь розгалуження, паралельна до 4 task-гілок
(K1 не порушено — різні осі). Значення свіпу приходять **готовим списком** із JS (реєстр = джерело діапазонів/лог-шкали/
типу); runner **не знає** ParamSpec — лише підставляє `params[param]=_coerce(v, valueKind)`. **Жодних `if algo_id`.**
Дозволені kinds: `validation-curve`, `learning-curve`, `cv-scores`, `elbow`.

**L5. Криві використовують ту саму конфігурацію моделі, що й сцена — АЛЕ split сцени НЕ переюзається (рев'ю 2.4).** Криві
беруть: той самий датасет, той самий `preprocessing` (scaler/poly), той самий вибір ознак (`useAllFeatures`/2 обрані/1 для
регресії), той самий estimator-клас і **ті самі base-params, окрім свіп-параметра**. Train/test split сцени як розбиття
**не** використовується (крива — крос-валідація); натомість `split.randomState` — **сід для CV-splitter** (L7). Змінюється
рівно один вхід: свіп підставляє param; learning варіює розмір train; cv варіює фолди.

**L6. Прогрес «N з M» — через опційний Python-callback.** runner у циклах validation-curve/elbow кличе
`__emit_progress__(done, total)`, якщо визначений; воркер ставить його перед раном і шле `PROGRESS { requestId, pct, done,
total, note }` (рев'ю 1.2 — тепер несе **done/total**, не лише pct/note). `postMessage` із зайнятого воркера доходить до
вільного main-thread наживо. **Fallback-рішення (не «можливо», рев'ю Q3):** якщо e2e-крок «прогрес доходить під час
синхронного Python» **провалюється** — перемикаємось на worker-driven цикл (воркер кличе `run_analysis_point(...,i)` per-value,
прогрес із JS) і фіксуємо в `deviations.md`. Це бінарне acceptance-рішення на e2e-етапі. learning-curve/cv-scores — один
виклик sklearn → **індетермінований** спінер (деталізуємо лише свіп/elbow).

**L7. Метрики й криві рахує sklearn; CV-splitter детермінований (рев'ю 1.4/L7).** `cross_validate`/`learning_curve`/
`silhouette_score` — усе з sklearn; JS лише малює. **CV-splitter будуємо явно** (не покладаємось на `cv=int`, що дає
`shuffle=False`): classification → `StratifiedKFold(folds, shuffle=True, random_state=split.randomState)`; інакше `KFold(...)`.
Один splitter на криву — для validation/cv/learning однаково. Зони «недо/солодка/пере» — **орієнтовна підсвітка** (не метрика),
за argmax `testMean` + gap-евристика (L; рев'ю 5.1).

**L8. Scoring фіксований за задачею (Ф4).** `AnalysisScoring = 'accuracy' | 'r2'`: classification→accuracy, regression→r2.
UI-нотатка «криві рахуються за accuracy/R²». Селектор scoring — out-of-scope Ф4 (рев'ю Q6).

**L9. `/learn` переюзає наявний рендер.** `MarkdownView` (react-markdown + remark-math + rehype-katex) — вже є; **жодного
нового конвеєра**. TOC-якорі — через **спільні хелпери** `headingToText`/`slugifyHeading`/`extractToc` (той самий slug у
парсері й у override-компоненті рендера — рев'ю 6.4), **без нового rehype-плагіна**. «Спробуй сам» — markdown-лінки у
плейграунд із `?preset=<id>`.

**L10. Пресет-лінки концептів робочі й гейтяться тестом.** Кожен із 10 концептів має **≥1** валідний
`/playground/<algo>?...preset=<id>`-лінк (тест витягує regex-ом і валідує проти реєстру пресетів). Додаткові
non-preset-лінки (напр. `&pre.scaler=none`) дозволені, але **мінімум один preset-лінк обов'язковий** (рев'ю 6.3).
Additive-підтримка `?preset=<id>` у `useUrlSync` (L; порядок застосування — крок 12.3).

**L11. Типи — additive, discriminated union (рев'ю 1.3).** `AnalysisRequest` — **discriminated union** за `kind`, що
**реально** переюзає канонну форму `cv: { folds }` (як `ExperimentSpec.cv`) і несе `sweep: { param, values, valueKind }`
(розширення канонного `sweep` полем `valueKind`). `RunResult` **не чіпаємо**. Малі масиви кривих (<300) — у JSON, **без
transferables** (тип зветься просто `AnalysisResult`, без суфікса `Transfer` — рев'ю 8).

**L12. «Криві» — важка вкладка, lazy у двох сенсах + budget-гейт (рев'ю Q5).** (а) обчислення на активацію (L3);
(б) Plotly-виз — `React.lazy`. Вкладка «Криві» — для **всіх** supervised (гейт за task), але **validation-selector
вимкнено, якщо немає свіп-параметрів** (learning/cv усе одно працюють — рев'ю 5.3). «Підібрати k» — для кластеризаторів
із `n_clusters` (KMeans/Agglomerative; capability, не algo_id). **Auto-аналіз лише в межах budget:**
`estimatedFits ≤ 40 && nSamples ≤ 1500 && cost!=='slow'` — інакше кнопка «Порахувати криву».

---

## Що ЗМІНЮЄМО у вже-написаному `[РЕФАКТОР Ф3]`

1. `protocol.ts` — `ToWorker += ANALYZE`; `FromWorker += ANALYSIS_RESULT`; `PROGRESS` розширено `done/total`. **Назви
   `RESULT`/`RUN_ERROR` лишаємо** (мінімальний churn Ф0–3; `RUN_ERROR` обслуговує й analyze — рев'ю 8, свідоме рішення).
2. `client.ts` — `PendingJob` union `{kind:'train'|'analyze'}`; метод `analyze(spec, analysis, onProgress)`; обробка
   `ANALYSIS_RESULT` + `PROGRESS` (окремий `runProgress`-listener, не boot); семантика скасування (L1). Single-slot/
   latest-wins по суті не змінюються.
3. `pyodide.worker.ts` — `handleAnalyze` (результат — чистий JSON, без `_result_arrays`); `globals.set('__emit_progress__', fn)`
   перед раном, `runPython('__emit_progress__ = None')` у `finally` (рев'ю 8); розширити тип Pyodide на `globals.set`.
4. `runner.py` — `run_analysis` + `_analysis_*` за `kind`; винести зі `_run_supervised` спільний `_supervised_design`
   (вибір ознак + preprocessing) — щоб крива==сцена (L5, поведінку сцени не міняємо); `_make_cv`, `_safe_float`.
5. `usePlayground.ts` — авто-обчислення tab-family-aware (L2); `activeVizTab` у залежностях; analysis веде `useCurves`.
6. `buildVizTabs.ts` — сигнатура `buildVizTabs(task, extras, algoMeta?)` (чиста; `algoMeta.paramNames`); supervised += `curves`;
   `canElbow` (`n_clusters` ∈ params) += `elbow`.
7. `VizTabs.tsx` — `Tabs.Content value="curves"` → `<CurvesPanel/>` (lazy); `value="elbow"` → `<ElbowPanel/>` (lazy).
8. `MetricsPanel.tsx` — (а) badge-тултіпи (robust short з metric-md, рев'ю 5.5); (б) хінт оверфітингу → кнопка, що
   відкриває `curves` + `validation-curve` + дефолт-param (рев'ю 5.4) + лінк на концепт `overfitting`.
9. `routes/Learn.tsx` + `App.tsx` — повний розділ; нова схема роутів (12.1); legacy-редірект.
10. `store/playgroundStore.ts` — `activeCurveKind`, `activeSweepParam` (+ сеттери) для CurvesPanel/хінта (L; не URL-sync у Ф4).
11. `lib/urlState`/`useUrlSync` — additive `?preset=<id>` (порядок 12.3).

---

## Порядок кроків

```
1 (types: discriminated AnalysisRequest/Result) → 2 (protocol+client: ANALYZE, analyze(), progress done/total, cancel-семантика)
  → 3 (worker: handleAnalyze + emit_progress cleanup) → 4 (runner: run_analysis, 4 kinds, _make_cv, _safe_float, _supervised_design)
  → «залізна нитка»: validation-curve SVM/C на moons end-to-end (кеш + вертикальна лінія + прогрес N з M)
  → 5 (buildAnalysis.ts: sweepable/valueKind, log-guard, budget, canonical cache-key) → 6 (analysisStore per-key + useCurves)
  → 7 (usePlayground: tab-family dispatch) → 8 (viz: 4 плоти + CurvesPanel/ElbowPanel + empty/disabled states)
  → 9 (buildVizTabs/VizTabs) → 10 (overfitting-хінт → validation-curve) → 11 (metric-тултіпи robust)
  → 12 (/learn: роути+редірект, індекс, концепт+TOC-хелпери, ?preset= consume) → 13 (контент: 10 концептів)
  → 14 (тести) → 15 (progress+deviations)
```

---

## КРОК 1 — Типи `[additive, discriminated union, канон 03]`

```ts
export type AnalysisScoring = 'accuracy' | 'r2'
export type SweepValueKind = 'int' | 'number'

// Discriminated union за kind (рев'ю 1.3): без optional-полів, runner точно знає доступні поля.
export type AnalysisRequest =
  | { kind: 'validation-curve'; scoring: AnalysisScoring; cv: { folds: number }
      sweep: { param: string; values: number[]; valueKind: SweepValueKind } }
  | { kind: 'learning-curve';   scoring: AnalysisScoring; cv: { folds: number }
      trainFractions: number[] }                                   // [0.1..1.0]
  | { kind: 'cv-scores';        scoring: AnalysisScoring; cv: { folds: number } }
  | { kind: 'elbow';            sweep: { param: 'n_clusters'; values: number[]; valueKind: 'int' } }

// Результати — малі масиви у JSON (L11). null там, де fit/score не вдався (рев'ю 1.7/3.3).
type NumOrNull = number | null
export interface ValidationCurveResult {
  kind: 'validation-curve'; param: string; values: number[]; scoring: AnalysisScoring
  trainMean: NumOrNull[]; trainStd: NumOrNull[]; testMean: NumOrNull[]; testStd: NumOrNull[]
}
export interface LearningCurveResult {
  kind: 'learning-curve'; scoring: AnalysisScoring; trainSizes: number[]   // абсолютні (sklearn)
  trainMean: NumOrNull[]; trainStd: NumOrNull[]; testMean: NumOrNull[]; testStd: NumOrNull[]
}
export interface CvScoresResult {
  kind: 'cv-scores'; scoring: AnalysisScoring; folds: number
  scores: NumOrNull[]; mean: NumOrNull; std: NumOrNull
}
// k-selection (рев'ю 1.5/4.1): чесна назва — WCSS, не inertia; source розрізняє джерело.
export interface ElbowResult {
  kind: 'elbow'; param: 'n_clusters'; values: number[]
  wcss: NumOrNull[]; silhouette: NumOrNull[]; source: 'model-inertia' | 'computed-wcss'
}
export type AnalysisResult =
  | ValidationCurveResult | LearningCurveResult | CvScoresResult | ElbowResult
```
Усе additive → `deviations.md`. `RunResult` не чіпаємо.

---

## КРОК 2 — protocol + client `[РЕФАКТОР Ф3]`

### 2.1 protocol.ts
```ts
// main → worker
| { type: 'ANALYZE'; requestId: number; spec: ExperimentSpec; analysis: AnalysisRequest }
// worker → main
| { type: 'ANALYSIS_RESULT'; requestId: number; result: AnalysisResult; timingMs?: number }
| { type: 'PROGRESS'; requestId: number; pct: number; done?: number; total?: number; note?: string }  // +done/total
```
`RESULT`/`RUN_ERROR` — без змін (обслуговують і analyze).

### 2.2 client.ts (single-slot зберігаємо; семантика L1)
- `PendingJob = { requestId; kind:'train'|'analyze'; spec; analysis?; resolve; reject; onProgress? }`.
- `startRun` шле `TRAIN` або `ANALYZE`.
- `handleMessage`: `ANALYSIS_RESULT` → `completeRun(resolve(result))`; `PROGRESS` → якщо `requestId===running?.requestId`
  → `running.onProgress?.({ pct, done, total, note })`.
- Метод: `analyze(spec, analysis, onProgress?): Promise<AnalysisResult>` — latest-wins/queued як `run()`.
- `run()`+`analyze()` ділять один `running`/`queued`; обирає їх `usePlayground` за вкладкою (L2) — клієнт лише serialize.
- Timeout 60с і на analyze → `cancel('timeout')` → `hardRestart` (L1).

---

## КРОК 3 — worker `[РЕФАКТОР Ф3]`

```ts
case 'ANALYZE': await handleAnalyze(msg); break
```
`handleAnalyze`:
```ts
const emit = (done:number,total:number) =>
  post({ type:'PROGRESS', requestId, done, total, pct: Math.round(done/total*100), note:`${done} з ${total}` })
try {
  py.globals.set('__emit_progress__', emit)
  const raw = await py.runPythonAsync(`run_analysis(${q(specJson)}, ${q(analysisJson)})`)
  const envelope = JSON.parse(raw)                       // рев'ю 8: явний envelope, не scalars.ok
  if (envelope.ok === false) { post({ type:'RUN_ERROR', requestId, code:envelope.code, message:envelope.message, pythonTraceback:envelope.traceback }); return }
  post({ type:'ANALYSIS_RESULT', requestId, result: envelope.result, timingMs: envelope.timingMs })
} catch (err) { post({ type:'RUN_ERROR', requestId, code:'python-error', message:errMessage(err) }) }
finally { py.runPython('__emit_progress__ = None') }     // рев'ю 8: не тримати замикання з requestId
```
Тип Pyodide: `globals: { get(name); set(name, value): void }`. **Аналіз не використовує `_result_arrays`** (L11).

---

## КРОК 4 — runner.py: `run_analysis` `[РЕФАКТОР Ф3]`

### 4.1 Спільні хелпери
```python
from sklearn.model_selection import KFold, StratifiedKFold, cross_validate, learning_curve

def _supervised_design(spec):
    """Той самий вибір ознак + preprocessing-inputs, що й сцена (L5). Витяг зі _run_supervised — поведінку не міняємо."""
    return X_model_input, y, pre_dict, Est, base_params, is_clf     # steps будуємо на кожен fit (свіжий естіматор)

def _make_cv(spec, folds, is_clf):                                   # рев'ю 1.4: детермінований splitter
    rs = int(spec.get("split", {}).get("randomState", 42))
    return (StratifiedKFold if is_clf else KFold)(n_splits=int(folds), shuffle=True, random_state=rs)

def _safe_float(x):                                                  # рев'ю 1.7: NaN/inf → None (валідний JSON)
    x = float(x)
    return x if np.isfinite(x) else None

def _mean_std(a):
    a = np.asarray(a, dtype=float)
    return _safe_float(np.nanmean(a)), _safe_float(np.nanstd(a))

def _coerce_sweep(v, kind):                                          # рев'ю 1.8: тип із дескриптора, не з base.get
    return int(round(float(v))) if kind == "int" else float(v)

def _emit(done, total):
    fn = globals().get("__emit_progress__")
    if fn is not None: fn(done, total)
```

### 4.2 Точка входу + диспетчер (L4)
```python
def run_analysis(spec_json, analysis_json):
    t0 = time.perf_counter()
    try:
        spec, an = json.loads(spec_json), json.loads(analysis_json)
        k = an["kind"]
        res = {"validation-curve": _validation_curve, "learning-curve": _learning_curve,
               "cv-scores": _cv_scores, "elbow": _elbow}[k](spec, an)  # KeyError → ValueError нижче
        return json.dumps({"ok": True, "result": res, "timingMs": (time.perf_counter()-t0)*1000})
    except (ValueError, KeyError) as e:
        return json.dumps({"ok": False, "code": "validation-error", "message": str(e), "traceback": traceback.format_exc()})
    except Exception as e:
        return json.dumps({"ok": False, "code": "python-error", "message": str(e), "traceback": traceback.format_exc()})
```

### 4.3 validation-curve — ручний цикл (прогрес + L3/L7). `error_score=np.nan` → санітизація (рев'ю 3.2/3.3)
```python
def _validation_curve(spec, an):
    Xin, y, pre, Est, base, is_clf = _supervised_design(spec)
    sweep, scoring = an["sweep"], an["scoring"]; cv = _make_cv(spec, an["cv"]["folds"], is_clf)
    tr_m, tr_s, te_m, te_s = [], [], [], []                          # рев'ю 1.6: чотири ОКРЕМІ списки
    for i, v in enumerate(sweep["values"]):
        params = {**base, sweep["param"]: _coerce_sweep(v, sweep["valueKind"])}   # L3: завжди перезапис свіп-параметра
        pipe = Pipeline(build_preprocessor(pre, Xin.shape[1]) + [("model", Est(**params))])
        out = cross_validate(pipe, Xin, y, cv=cv, scoring=scoring,
                             return_train_score=True, error_score=np.nan)          # не крашимось на bad fold
        a, b = _mean_std(out["train_score"]); c, d = _mean_std(out["test_score"])
        tr_m.append(a); tr_s.append(b); te_m.append(c); te_s.append(d)
        _emit(i + 1, len(sweep["values"]))
    return {"kind":"validation-curve","param":sweep["param"],"values":list(sweep["values"]),
            "scoring":scoring,"trainMean":tr_m,"trainStd":tr_s,"testMean":te_m,"testStd":te_s}
```

### 4.4 learning-curve / cv-scores (один виклик; індетермінований прогрес)
```python
def _learning_curve(spec, an):
    Xin, y, pre, Est, base, is_clf = _supervised_design(spec)
    cv = _make_cv(spec, an["cv"]["folds"], is_clf)
    pipe = Pipeline(build_preprocessor(pre, Xin.shape[1]) + [("model", Est(**base))])
    sizes, tr, te = learning_curve(pipe, Xin, y, train_sizes=an["trainFractions"], cv=cv,
                                   scoring=an["scoring"], error_score=np.nan)        # малі class-folds → nan→null
    return {"kind":"learning-curve","scoring":an["scoring"],"trainSizes":[int(s) for s in sizes],
            "trainMean":[_mean_std(r)[0] for r in tr], "trainStd":[_mean_std(r)[1] for r in tr],
            "testMean":[_mean_std(r)[0] for r in te], "testStd":[_mean_std(r)[1] for r in te]}

def _cv_scores(spec, an):
    Xin, y, pre, Est, base, is_clf = _supervised_design(spec)
    cv = _make_cv(spec, an["cv"]["folds"], is_clf)
    pipe = Pipeline(build_preprocessor(pre, Xin.shape[1]) + [("model", Est(**base))])
    sc = cross_validate(pipe, Xin, y, cv=cv, scoring=an["scoring"], error_score=np.nan)["test_score"]
    m, s = _mean_std(sc)
    return {"kind":"cv-scores","scoring":an["scoring"],"folds":int(an["cv"]["folds"]),
            "scores":[_safe_float(x) for x in sc], "mean":m, "std":s}
```

### 4.5 elbow / k-selection (кластеризація; WCSS чесно, L; рев'ю 1.5/4.1)
```python
def _within_cluster_ss(X, labels):                                   # генеричний WCSS у estimator-просторі
    return float(sum(((X[labels==l] - X[labels==l].mean(axis=0))**2).sum() for l in np.unique(labels)))

def _elbow(spec, an):
    # переюз unsupervised-конструкції (scaler+model, Ф3); свіп n_clusters (значення вже клампнуті з JS до n_samples-1)
    wcss, sil, source = [], [], None
    for i, k in enumerate(an["sweep"]["values"]):
        pipe, steps = _fit_unsup(X_fit, spec, {**base, "n_clusters": int(k)}); pipe.fit(X_fit)
        model = pipe[-1]; X_model = _transform_scaled(pipe, steps, X_fit)
        labels = np.asarray(model.labels_ if hasattr(model,"labels_") else pipe.predict(X_fit))
        if hasattr(model, "inertia_"): wcss.append(_safe_float(model.inertia_)); source = "model-inertia"
        else: wcss.append(_safe_float(_within_cluster_ss(X_model, labels))); source = source or "computed-wcss"
        ok, valid, Xs, Ls = _cluster_metric_guard(X_model, labels)   # k=1 або k>=n → None
        sil.append(_safe_float(M.silhouette_score(Xs, Ls)) if ok else None)
        _emit(i + 1, len(an["sweep"]["values"]))
    return {"kind":"elbow","param":"n_clusters","values":[int(k) for k in an["sweep"]["values"]],
            "wcss":wcss,"silhouette":sil,"source":source or "computed-wcss"}
```

---

## КРОК 5 — `buildAnalysis.ts` (JS; реєстр = джерело; L4)

Чисті функції:
- `sweepableParams(algo)` — `kind:'number'|'int'` з числовим `min/max`. **noneable-int (max_depth) — свіпабельний**
  (беремо лише числові значення, `null` у grid не включаємо — рев'ю 3.5). Виключаємо select/bool.
- `sweepValues(param, n=10)`:
  - `logScale` → **guard `min>0 && max>0`** (інакше throw — рев'ю 3.6); геометрична сітка;
  - інакше лінійна; `kind:'int'` → `round`+`unique` (може бути <n точок);
  - **clamp int-grid під розмір train-fold** (рев'ю 3.4): для параметрів, чутливих до розміру навчання (детект за іменем,
    напр. `n_neighbors`), `max ≤ minTrainFoldSize = floor(nSamples*(cv-1)/cv)` — це guard за **математичною валідністю**,
    без `if algo_id`.
- `elbowValues(algo, nSamples)` — `n_clusters` grid, **clamp `max ≤ min(param.max, nSamples-1)`** (рев'ю 4.2).
- `defaultSweepParam(algo)` — перший `primary` свіпабельний; фолбек — перший свіпабельний; `null`, якщо нема (→ validation
  disabled, L12/5.3).
- `scoringFor(task)` → `'accuracy' | 'r2'`.
- `estimatedFits(req)` = `validation:|values|*folds` · `learning:|fractions|*folds` · `cv:folds` · `elbow:|values|`.
- `analysisAutoAllowed(algo, nSamples, req)` = `algo.cost!=='slow' && estimatedFits(req)≤40 && nSamples≤1500` (рев'ю Q5).
- `buildAnalysisRequest(state, algo, kind, param?)` — збирає union-варіант (values/valueKind із `sweepValues`; cv з state
  або 5; trainFractions `[0.1..1.0]`).
- `analysisCacheKey(state, algo, req)` — **canonical** (рев'ю 2.2): `stableHash(canonicalize({schema:1, dataset, datasetParams,
  datasetRandomState, preprocessing, split, featureX, featureY, useAllFeatures, algoId, task, paramsWithoutSweep(sorted),
  analysis:{kind, scoring, cv, sweep:{param, values.map(roundStable), valueKind}?, trainFractions?}}))`. **Виключає**
  `state.params[sweep.param]` (L3). Стабільне сортування ключів; округлення float свіп-значень.

`buildSpec(state)` **не чіпаємо** — analysis бере готовий scene-spec + окремий `AnalysisRequest`.

---

## КРОК 6 — `analysisStore` (per-key) + `useCurves` (рев'ю 2.1)

```ts
interface AnalysisEntry {
  status: 'idle'|'running'|'success'|'error'
  result?: AnalysisResult
  progress?: { pct: number; done?: number; total?: number; note?: string }
  error?: RunError
}
interface AnalysisStore {
  entries: Map<string, AnalysisEntry>          // per-key стан (не глобальний!) — рев'ю 2.1
  runningKey: string | null                    // один активний (worker single-slot)
  getEntry(key): AnalysisEntry                 // дефолт {status:'idle'}
  setRunning(key, progress?); putResult(key, result); setError(key, error)
  clear()                                       // + LRU: maxEntries=50 (рев'ю 2.2)
}
```
`useCurves(kind, param)`:
1. `key = analysisCacheKey(...)`; якщо `entries.get(key)?.result` — повернути (0 обчислень).
2. Інакше, якщо ready + вкладка активна + `analysisAutoAllowed` → `engine.analyze(scene_spec, req, p→setRunning(key,p))`;
   latest-token guard; `putResult(key,result)`. Якщо `!analysisAutoAllowed` (slow/над budget) → **не** авто; кнопка «Порахувати».
3. Повертає `{ entry, recompute }`. Вертикальна лінія — з `state.params[param]` (не з кешу; L3).

---

## КРОК 7 — `usePlayground`: tab-family dispatch `[РЕФАКТОР Ф3]` (L2)

- Чиста `tabFamily(activeVizTab): 'scene' | 'analysis'` (`curves`/`elbow` → analysis).
- Ефект: `family==='scene'` → наявний `debouncedRun()` (без змін). `family==='analysis'` → scene-train **не** запускаємо
  (аналіз веде `useCurves` у CurvesPanel/ElbowPanel).
- `activeVizTab` додати в залежності (повернення на scene-таб → дорахунок сцени).
- Один потік → scene і analysis **ніколи** не dispatch-яться в одному тіку. metrics-таб — scene-родина.

---

## КРОК 8 — Візуалізації (08 §13–15, §9) — усі Plotly lazy

- **8.1 `ValidationCurvePlot`** — X=`values` (лог-вісь якщо logScale), Y=train/test mean + std-коридор (fill, лише де не-null);
  вертикальна лінія поточного значення **з guard** (рев'ю 5.2): малюємо лише коли `Number.isFinite(cur) && (!logScale||cur>0)`;
  якщо `cur` поза діапазоном — бейдж «Поточне значення поза діапазоном кривої». Орієнтовні зони (рев'ю 5.1): `bestIdx=argmax testMean`;
  overfit-зона справа з `gap=trainMean−testMean > поріг` (для r2 обережно з від'ємними); підпис «орієнтовні області».
- **8.2 `LearningCurvePlot`** — X=`trainSizes`, Y=train/test mean + std-коридор.
- **8.3 `CvScoresPlot`** — бар по фолдах + горизонталь mean; підпис `mean ± std` (вкладка/лейбл — «Крос-валідація (фолди)», рев'ю 8).
- **8.4 `ElbowPlot`** — X=`values`(k), ліва вісь WCSS↓, права silhouette; маркер піка silhouette; `connectgaps:false`
  (null-точки не рвуть криву негарно). Підпис осі — **«WCSS»** (не inertia) + note про `source` (рев'ю 4.1).
- **8.5 `CurvesPanel`** (host) — селектор виду (Валідаційна / Навчальна / Крос-валідація); для валідаційної — селектор
  свіп-параметра. **Empty/disabled (рев'ю 5.3):** якщо `sweepableParams.length===0` → валідаційна вимкнена, дефолт на
  learning/cv. Прогрес «N з M» (`entry.progress.done/total`); для не-auto — кнопка «Порахувати криву»; порожній стан.
- **8.6 `ElbowPanel`** (host) — `useCurves('elbow','n_clusters')` + `ElbowPlot` + прогрес; кнопка для non-auto.

Усі нові плоти — `lazy(()=>import('./LazyPlot'))` (як Ф3). Bundle-чек: головна без plotly.

---

## КРОК 9 — `buildVizTabs` / `VizTabs` `[РЕФАКТОР Ф3]` (L12)

```ts
buildVizTabs(task, extras, algoMeta?) // algoMeta.paramNames: string[]  — чиста, без імпорту реєстру
// supervised (clf+reg): завжди
tabs.push({ id:'curves', label:'Криві' })
// clustering: elbow якщо є параметр n_clusters (capability)
if (algoMeta?.paramNames.includes('n_clusters')) tabs.push({ id:'elbow', label:'Підібрати k' })
```
`VizTabs`: `value="curves"` → `<CurvesPanel/>`; `value="elbow"` → `<ElbowPanel/>` (lazy). Runtime-clamp `activeVizTab` — переюз.

---

## КРОК 10 — Хінт оверфітингу → validation-curve (08:24; рев'ю 5.4)

`MetricsPanel` (наявний `overfit` gap>0.1): кнопка «→ Крива валідації» викликає проброшений колбек, що робить
`setActiveVizTab('curves')` **+** `setActiveCurveKind('validation-curve')` **+** `setActiveSweepParam(defaultSweepParam(algo))`
(крок 10-стор); плюс лінк на `/learn/concept/overfitting`. Регресія: працює за `r2` (є). Немає `metricsTrain` → немає хінта.

---

## КРОК 11 — Тултіпи метрик (roadmap Ф4 п.4; рев'ю 5.5)

Бейджі `MetricsPanel` у Radix-тултіп (Tooltip.Provider уже є у PlaygroundPage): hover → **robust short**
`extractMetricShort(md)` — прибрати заголовок, markdown-лінки (лишити текст), inline-code/KaTeX-маркери, схлопнути пробіли,
кламп ~160 симв. Клік → повний док у TheoryPanel (як зараз). Тест на всі 17 доків. Ключ без доку → без тултіпа (guard).

---

## КРОК 12 — Розділ `/learn` (07, 09) `[РЕФАКТОР Ф3]`

### 12.1 Роути + порядок (рев'ю 6.1)
```
/learn                       → індекс: 10 концептів (картки) + список статей алгоритмів
/learn/concept/:conceptId    → concepts/<id>.md + TOC + «Спробуй сам»
/learn/algorithm/:algoId     → наявний рендер статті (перенести сюди)
/learn/:legacyId             → редірект на /learn/algorithm/:legacyId (лише якщо це algoId; інакше 404/index)
```
`/learn/concept/...` і `/learn/algorithm/...` реєструються **перед** legacy — тест перевіряє, що legacy не перехоплює concept.

### 12.2 Концепт-сторінка + спільні TOC-хелпери (рев'ю 6.4)
- `lib/toc.ts`: `headingToText(rawHeadingmd)`, `slugifyHeading(text)` (стабільний slug для укр., `encodeURIComponent`-безпечний),
  `extractToc(md): {level, text, slug}[]`. **Один** `slugifyHeading` використовує і парсер, і override h2/h3 у `MarkdownView`.
- `LearnConcept.tsx`: сайдбар-TOC (клік скролить до `id`) + `MarkdownView` з override-заголовками; «Спробуй сам» — секція md.
- `content/concepts/index.ts`: `{ id, title, order }[]` + eager `?raw`-імпорт; `getConceptContent(id)`, `listConcepts()`.

### 12.3 `?preset=<id>` — порядок застосування (рев'ю 6.2)
```
initialState = defaults(algoId)
  |> applyPresetIfValid(search.preset, algoId)     // лише якщо пресет існує і належить algoId
  |> applyExplicitUrlState(search)                 // явні query-параметри стану мають пріоритет
// після init пресет вважається "consumed" — WRITE-гілка URL-sync його не перезастосовує
```
`useUrlSync`: разовий consume прапорцем (ref), щоб write-sync не зациклив. Тест round-trip + повторне-не-застосування.

---

## КРОК 13 — Контент: 10 концептів (09) — ОБОВ'ЯЗКОВО

`content/concepts/*.md` (укр., KaTeX, тон 09): `what-is-ml`, `train-test-split`, `overfitting`, `cross-validation`,
`classification-metrics`, `regression-metrics`, `clustering-metrics`, `feature-scaling`, `curse-of-dimensionality`,
`ensembles`. Кожен: інтуїція → суть → **«Спробуй сам» з ≥1 валідним `preset=<id>`-лінком** (L10). Крос-лінки `[[]]`-стилю
(звичайні md-лінки на `/learn/concept/...`).
- `overfitting` — 3 пресет-ілюстрації на **різних** алгоритмах (09:63): poly-регресія degree15, дерево глибоке/мілке, SVM великий C.
- `feature-scaling` — пресет `scaler=none` vs `standard` (KNN/SVM); ≥1 з них — валідний `preset=<id>`.
Метрик-доки (17) — **вже всі є** (крок 11 лише підключає). Нових метрик Ф4 не додає. Генерація — скрипт у scratchpad + ручна вичитка.

---

## КРОК 14 — Тести

- `buildAnalysis.test.ts`: `sweepableParams` (max_depth **свіпабельний**, null не в grid; select/bool — ні);
  `sweepValues` (log геометрична; **throw при logScale && min≤0**; linear; int-unique; clamp `n_neighbors` під fold-size);
  `elbowValues` clamp `≤ nSamples-1`; `defaultSweepParam` (+ `null` коли нема); `estimatedFits`/`analysisAutoAllowed`
  (budget 40 / nSamples 1500 / slow); `analysisCacheKey` **не** залежить від значення свіп-параметра, залежить від
  датасета/scaler/іншого param/cv; стабільний до порядку ключів.
- `vizTabs.test.ts`: supervised (clf+reg) містить `curves`; kmeans/agglomerative — `elbow`; dbscan/gmm/pca/tsne — ні.
- `engine.test.ts` (мок-воркер): `analyze()` round-trip (ANALYZE→ANALYSIS_RESULT); `PROGRESS` → `onProgress({pct,done,total})`;
  **latest-wins між `run()` і `analyze()`**; **stale running result** після заміни/timeout **не** резолвиться і не кладеться;
  **timeout** → reject + hardRestart (воркер перезапущено).
- `analysisStore`/`useCurves`: cache-hit не dispatch-ить; зміна свіп-param — той самий key (0 перерахунків); зміна scaler —
  новий key; per-key error не тече на інший key; LRU обмежує розмір.
- `urlState.test.ts`: `?preset=<id>` застосовує стан; **чужий/невалідний** пресет ігнорується; **не** перезастосовується
  після write-sync.
- `concepts.test.ts`: усі 10 мають контент; кожен має ≥1 валідний `preset=<id>`-лінк (regex→реєстр); `extractToc` знаходить
  ≥1 якір; slug детермінований (укр./inline-code/KaTeX/дублікати).
- `toc.test.ts`: `slugifyHeading` однаковий у парсері й рендері; дублікати заголовків → унікальні slug.
- **Runner smoke (headless/локально sklearn — інваріанти, НЕ крихкі monotonic; рев'ю 7):**
  - validation-curve SVM/C на moons: довжини == `|values|`; **усі точки finite-або-null**; на 1 значенні збіг із прямим
    `cross_validate` (той самий splitter); `bestIdx` не на першому значенні для curated-пресету (toleranced).
  - int-свіп KNN/n_neighbors: значення лишаються int; grid клампнуто під fold-size (немає падінь).
  - learning-curve: `trainSizes` строго зростає, довжина == `|trainFractions|`; усі finite-або-null (малі class-folds → null ок).
  - cv-scores: `len(scores)==folds`; `mean≈nanmean(scores)`; finite-або-null.
  - elbow KMeans/blobs (`n_init:'auto'`, `random_state:42`): `wcss[i+1] ≤ wcss[i] + 1e-8` (toleranced, рев'ю 4.3);
    `source=='model-inertia'`; пік silhouette у `[3,4]` (toleranced); `k=1` → silhouette None, wcss є.
  - elbow Agglomerative: `source=='computed-wcss'`; WCSS finite; silhouette визначено де ok.
  - прогрес: під час validation-curve приходить ≥2 `PROGRESS` із коректними `done/total` (перевірка доставки з зайнятого
    воркера, L6) — **e2e acceptance-крок для fallback-рішення**.
  - крива==сцена: 1 значення свіпу дає метрику, узгоджену зі scene-конфігом (L5).
  - NaN-safety: датасет/фолд, що дає nan-score, серіалізується у `null` і `JSON.parse` не падає (рев'ю 1.7).
- **Bundle-чек:** головна без plotly; нові плоти lazy.

---

## КРОК 15 — Прогрес + відхилення (рев'ю 8)

`docs/progress/phase-4.md` (чекліст критеріїв, зроблене/відкладене/баги); `docs/progress/deviations.md` — пункти нижче.
Оновити memory `e2e-verify-recipe.md` (референс-метрики Ф4 + `verify-phase4.mjs`).

---

## Гострі кути (перевіряй себе)

1. **latest-wins ≠ переривання Python (L1):** queued → reject миттєво; running → результат ігнорується; реальний стоп —
   лише terminate+reboot. Timeout/Скасувати = hardRestart.
2. **Один активний ран (L2):** scene і analysis ніколи не dispatch-яться разом; обирає `tabFamily`. Чесний UI-бейдж про stale-сцену.
3. **Кеш-ключ виключає свіп-param (L3); canonical + LRU (рев'ю 2.2).** runner **завжди** перезаписує свіп-param із values (L3/2.3).
4. **Крива==сцена, АЛЕ split не переюзається (L5):** `split.randomState` — лише сід CV-splitter; `_make_cv` shuffle=True (рев'ю 1.4).
5. **Прогрес done/total (рев'ю 1.2)** у protocol/store/callback узгоджені; доставка з зайнятого воркера — e2e + fallback (L6).
6. runner: розгалуження лише за `analysis.kind`; `_coerce_sweep(v, valueKind)` (рев'ю 1.8); чотири окремі списки (рев'ю 1.6);
   `error_score=np.nan`+`_safe_float`→null (рев'ю 1.7/3.3).
7. **Elbow=WCSS, не inertia (рев'ю 1.5/4.1):** `model.inertia_` де є (KMeans, `source='model-inertia'`), інакше генеричний
   WCSS (`computed-wcss`); підпис осі «WCSS».
8. `sweepableParams`: max_depth свіпабельний (null не в grid, рев'ю 3.5); logScale guard min>0 (рев'ю 3.6); int-clamp під
   fold-size / k під n_samples-1 (рев'ю 3.4/4.2).
9. Curves-tab для всіх supervised, але validation вимкнено без свіп-параметрів (рев'ю 5.3); auto лише в межах budget (рев'ю Q5).
10. Вертикальна лінія: guard finite + log>0 + бейдж поза-діапазону (рев'ю 5.2); зони — «орієнтовні» + gap-евристика (рев'ю 5.1).
11. `/learn`: переюз MarkdownView; **спільний** `slugifyHeading` (рев'ю 6.4); роути concept/algorithm розведено, legacy-редірект (рев'ю 6.1).
12. `?preset=` — порядок defaults→preset→explicit, consume один раз (рев'ю 6.2); ≥1 валідний preset-лінк на концепт (рев'ю 6.3/L10).
13. Метрик-тултіпи: robust `extractMetricShort` (рев'ю 5.5); 17 доків покриті.
14. Кожен концепт: ≥1 **робочий** пресет-лінк (гейт тестом).

---

## Мапа критеріїв приймання (10-roadmap Ф4)

| Критерій | Кроки |
|---|---|
| Validation curve по C для SVM на moons відтворює over/underfit; поточне значення підсвічене | 4.3, 5, 6, 8.1, 8.5 |
| Sweep не блокує UI, показує прогрес (N з M) | L1/L2, L6, 3, 4.3 |
| Кожен концепт має ≥1 робочий пресет-лінк у плейграунд | 12.3, 13, 14 (concepts.test) |
| Тултіпи метрик на бейджах | 11 |
| Розділ `/learn` з 10 концептів, сайдбар-якорі, «Спробуй сам» | 12, 13 |
| Хінт про оверфітинг (gap) з лінком на концепт | 10 |
| Elbow для KMeans | 4.5, 8.4, 8.6, 9 |

---

## Definition of Done Ф4

1. `tsc --noEmit`, `npm run lint`, `npm run test`, `npm run build` — зелені.
2. `npx serve -s dist`; глибокий refresh `/learn/concept/overfitting`, `/learn/algorithm/svm-classifier`,
   `/playground/svm-classifier?preset=…` — SPA fallback + legacy-редірект.
3. End-to-end (ручний + headless як Ф0–3): validation curve SVM/C на moons (дуга + вертикальна лінія + прогрес «N з M»,
   UI не фрізить); learning curve; CV-бар; elbow для KMeans (пік silhouette); `/learn` індекс + концепт із TOC і робочим
   пресет-лінком; тултіп метрики; хінт оверфітингу → відкриває validation-curve. Метрики кривих збігаються зі sklearn (seed 42).
4. Bundle: головна без plotly; нові плоти lazy.
5. 10 концептів: контент + ≥1 робочий пресет-лінк кожен + тести зелені.
6. `docs/progress/phase-4.md`; відхилення — в `deviations.md`.

---

## Відхилення/доповнення для `deviations.md` (Ф4) — попередньо

- ➕ Типи `AnalysisRequest` (discriminated union, переюз канонного `cv:{folds}` + `sweep` з `valueKind`) / `AnalysisResult`
  (+4 підтипи, `null` де fit не вдався). `RunResult` не змінено.
- 🔧 Новий канал: `ANALYZE`/`ANALYSIS_RESULT` + `run_analysis` (диспетчер за `analysis.kind` — вісь, паралельна до 4 task-гілок).
- 🔧 `PROGRESS` розширено `done/total`; активовано. `RESULT`/`RUN_ERROR` назви лишено (мінімальний churn; `RUN_ERROR` і для analyze).
- 🔧 Клієнт: `job: train|analyze`, single-slot latest-wins; семантика скасування (running не переривається — лише terminate).
- 🔧 Авто-обчислення tab-family-aware (scene vs analysis; ніколи не паралельно — один CPU Pyodide); чесний stale-бейдж.
- 🔧 Криві ліниві+кешовані; canonical cache-key виключає значення свіп-параметра; LRU 50.
- 🔧 CV-splitter явний `StratifiedKFold/KFold(shuffle=True, random_state=split.randomState)` — не `cv=int` (shuffle=False).
- 🔧 `error_score=np.nan` + санітизація у `null` (навчальний UI не крашиться на bad fold); замість `validation_curve` —
  ручний `cross_validate`-цикл (для progress).
- 🔧 elbow/k-selection: WCSS (не inertia) з `source`; генеричний WCSS для Agglomerative; підпис «WCSS».
- 🔧 Прогрес «N з M» через опційний `__emit_progress__` (Python→JS callback); fallback — worker-driven цикл (за e2e).
- 🔧 `/learn` роути розведено (concept/algorithm) + legacy-редірект; TOC без нового rehype-плагіна (спільний slug);
  `?preset=<id>` — разова точка входу.
- ⚠ Scoring фіксований accuracy/r2; селектор scoring, глосарій-автопідсвітка (09:94) — out-of-scope Ф4/Ф5.
- ⚠ learning-curve/cv-scores — індетермінований прогрес (один виклик sklearn).

---

## Як опрацьовано рев'ю

**Прийнято inline (must-fix, повністю):**
- 1.1 — семантика скасування (queued/running/stale/terminate) явно у L1 + гострий кут 1.
- 1.2 — `PROGRESS` несе `done/total`; callback `{pct,done,total,note}`; store зберігає об'єкт (2.1, 4.3, 6, 8.5).
- 1.3 — `AnalysisRequest` переписано на **discriminated union**; реально переюзає `cv:{folds}` (крок 1, L11).
- 1.4 — `_make_cv` (`StratifiedKFold/KFold`, shuffle=True, `random_state=split.randomState`) для validation/cv/learning (L7, 4.1).
- 1.5 / 4.1 — elbow → **WCSS + `source`** (Варіант B: `model.inertia_` де є, інакше генеричний WCSS; підпис «WCSS»).
- 1.6 — чотири окремі списки `tr_m, tr_s, te_m, te_s = [], [], [], []` (4.3).
- 1.7 / 3.3 — `error_score=np.nan` + `_safe_float`→`null`; типи результатів дозволяють `null`; JSON валідний.
- 1.8 — `valueKind` у дескрипторі; `_coerce_sweep(v, valueKind)` (не `base.get`).
- 3.5 — `sweepableParams` дозволяє noneable-numeric (max_depth), `null` не в grid.
- Step 15 — додано (крок 15).

**Прийнято inline (should-fix):**
- 2.1 — per-key `analysisStore` (`entries` Map + `runningKey`).
- 2.2 — canonical cache-key (stable sort, roundStable, `schema:1`) + LRU 50.
- 2.3 — інваріант «runner завжди перезаписує свіп-param» (L3, гострий кут 3).
- 2.4 — L5 переписано: split сцени не переюзається, лише сід CV.
- 3.1/3.2 — deviations-нотатка «не `validation_curve`, а ручний цикл»; окремі train/test scoring через `return_train_score`.
- 3.4/4.2 — clamp int-grid під fold-size і k під `n_samples-1` (крок 5, guard за валідністю, не algo_id).
- 3.6 — log-guard `min>0` (throw + тест).
- 5.1 — «орієнтовні» зони + gap-евристика (обережно з r2<0).
- 5.2 — guard вертикальної лінії (finite + log>0) + бейдж поза-діапазону.
- 5.3 — empty/disabled validation без свіп-параметрів (learning/cv працюють).
- 5.4 — хінт відкриває саме `validation-curve` (+ `activeCurveKind`/`activeSweepParam` у сторі, крок 10).
- 5.5 — `extractMetricShort` (robust stripping) + тест на 17 доків.
- 6.1/6.2/6.3/6.4 — route-тести+порядок; порядок `?preset=` + consume; ≥1 preset-лінк; спільний `slugifyHeading`.
- 7.1/7.2/7.3/7.4 — smoke-assertions пом'якшено (finite/shape/manual-equality/tolerance); додано відсутні тести (stale/timeout/NaN/budget/routes/lazy).
- Q5 — budget-гейт `estimatedFits≤40 && nSamples≤1500 && cost!=='slow'`.

**Дрібні (8) — прийнято:** `scalars.ok`→envelope; `__emit_progress__ = None` у finally; «N з 10»→«N з M» усюди;
cv-scores лейбл «Крос-валідація (фолди)»; «validation для всіх supervised» уточнено (потрібен свіп-param);
`AnalysisResult` без суфікса `Transfer`.

**Свідомі відступи від рекомендацій рев'ю (з причиною):**
- **10.1/8 — НЕ перейменовую `RESULT`→`RUN_RESULT` і `RUN_ERROR`→`JOB_ERROR`.** Причина: ці назви вросли у Ф0–3
  (client/worker/тести); перейменування — чистий churn без функціонального виграшу. Додаю лише `ANALYSIS_RESULT`;
  `RUN_ERROR` (несе `requestId`+`code`) обслуговує й analyze — pending job уже знає свій `kind`. Зафіксовано в deviations.
- **3.2 — `error_score=np.nan`, НЕ `'raise'`.** Рев'ю у 3.2 пропонує `raise`, але у 1.7/3.3 сам віддає перевагу «null+warning»
  для навчального UI. Обрав послідовно `np.nan`+санітизацію (не крашити криву через один поганий фолд) — це узгоджує 1.7/3.3.

**Відповіді на відкриті питання (узгоджено з рев'ю):** Q1 — окремий `ANALYZE` (типи виправлено, L11); Q2 — прийнято +
чесний stale-бейдж; Q3 — e2e-крок із **бінарним** fallback-рішенням (L6); Q4 — схема+route-тести; Q5 — fits-budget; Q6 — фікс accuracy/r2 + UI-нотатка.
```
