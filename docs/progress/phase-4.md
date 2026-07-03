# Фаза 4 — Прогрес

**Статус: ЗАКРИТА ✅** (усі критерії приймання виконані, чекліст пройдено вручну й headless).

## Чекліст критеріїв приймання (10-roadmap Ф4)

- [x] Validation curve по C для SVM на moons відтворює over/underfit; поточне значення підсвічене: вкладка «Криві» →
  «Валідаційна», вертикальна пунктирна лінія = поточне C; e2e — дуга (пік test не на першому значенні, `best_idx=2`).
- [x] Sweep не блокує UI, показує прогрес (N з M): один активний ран (single-slot), tab-family-dispatch; e2e підтвердив
  **живий прогрес «N з M»** із зайнятого воркера (5 емітів у runner-smoke, «помічено» в headless).
- [x] Кожен концепт має ≥1 робочий пресет-лінк у плейграунд: 10/10 концептів, гейт `concepts.test.ts` (regex→реєстр).
- [x] Тултіпи метрик на бейджах: Radix-тултіп з `extractMetricShort`; повний док — кліком; 17 доків покрито.
- [x] Розділ `/learn`: індекс (концепти+статті), концепт із TOC-сайдбаром і «Спробуй сам»; e2e — 4 TOC-якорі, 3 пресет-лінки.
- [x] Хінт про оверфітинг (gap>0.1) з лінком: кнопка «→ Крива валідації» (відкриває validation-curve) + лінк на концепт.
- [x] Elbow для KMeans: вкладка «Підібрати k» (WCSS↓ + Silhouette пік); e2e — рендериться; smoke — пік на k=3.

## Що зроблено (кроки `docs/phase-4-plan.md`)

- **1–3 (типи/протокол/клієнт):** `AnalysisRequest` (discriminated union, переюз `cv:{folds}`) / `AnalysisResult` (+4 підтипи,
  `null` де fit не вдався); `ANALYZE`/`ANALYSIS_RESULT`; `PROGRESS` +`done/total`; клієнт `job:train|analyze` (single-slot
  latest-wins, семантика скасування); `analyze()` + wire progress.
- **4 (runner):** `run_analysis` → 4 гілки за `kind`; `_supervised_design` (крива==сцена), `_make_cv`
  (StratifiedKFold/KFold shuffle+seed), `_safe_float`→null, `_coerce_sweep(valueKind)`, `_emit`; ручний `cross_validate`-цикл
  для validation (прогрес); `learning_curve`/`cross_validate` для learning/cv; `_elbow` (WCSS + `source`, генеричний WCSS для Agglomerative).
- **3-worker:** `handleAnalyze` (чистий JSON, без `_result_arrays`), `__emit_progress__` set/None-cleanup.
- **5 (buildAnalysis):** `sweepableParams` (max_depth свіпабельний, null не в grid), `sweepValues` (log-guard min>0, int-unique,
  fold-size clamp), `elbowValues` (≤ n_samples−1), `estimatedFits`/`analysisAutoAllowed` (budget), canonical `analysisCacheKey`.
- **6 (стор+хук):** per-key `analysisStore` (LRU 50); `useCurves`/`useElbow` (лінь/кеш/прогрес/latest-token/manual).
- **7 (usePlayground):** tab-family-aware авто-обчислення.
- **8–9 (viz+tabs):** `ValidationCurvePlot` (std-коридор, зони, вертикальна лінія з guard), `LearningCurvePlot`,
  `CvScoresPlot`, `ElbowPlot`; `CurvesPanel` (селектор виду+параметра, empty/disabled без свіпу, прогрес/manual),
  `ElbowPanel`; `buildVizTabs(task,extras,algoMeta)` — `curves` для supervised, `elbow` за `n_clusters`.
- **10–11:** хінт оверфітингу → `validation-curve` (нові стор-поля `activeCurveKind`/`activeSweepParam`); тултіпи метрик
  (`extractMetricShort`).
- **12–13 (/learn):** роути concept/algorithm + legacy-редірект; `Learn` індекс, `LearnConcept` (TOC), `LearnArticle`;
  `lib/toc.ts` (спільний slug); `?preset=` (`resolveInitPatch`); реєстр `concepts.ts`; **10 концептів** (кожен ≥1 пресет-лінк).
- **14 (тести):** +buildAnalysis (13), +engine Ф4 (4: analyze/progress/latest-wins/stale), +vizTabs Ф4, +urlState preset (4),
  +concepts (2), +toc (4), +metricShort (2).

## Автоматична наскрізна перевірка

**Runner-smoke (локально sklearn 1.8, `scratchpad/rsmoke4.py`) — усі PASS:**

| Кейс (seed 42) | Результат |
|---|---|
| validation SVM/C · moons | довжини 5; finite-або-null; `best_idx=2` (дуга); 5 прогрес-емітів |
| learning-curve · SVM | trainSizes зростає; довжини 5 |
| cv-scores · SVM | `len==folds`; `mean≈nanmean` |
| elbow KMeans · blobs | `source=model-inertia`; WCSS `[600→179→6.8→…]` монотонний↓; `k=1`→silhouette None; пік silhouette `k=3` |
| elbow Agglomerative | `source=computed-wcss`; WCSS finite |
| JSON | без літерала `NaN` |

**Headless Chrome (Playwright, прод-білд, реальний Pyodide 1.6.1) — `scratchpad/pw/verify-phase4.mjs`:**

- Криві SVM: плот рендериться, **прогрес «N з M» помічено наживо** (L6 acceptance — доставка з зайнятого воркера ✅).
- Навчальна крива: рендериться (перемикання підвкладки).
- Elbow KMeans: рендериться.
- `/learn/concept/overfitting`: 4 TOC-якорі, 3 пресет-лінки.
- Пресет-лінк застосовується: `/playground/...?preset=` → плот рендериться.
- **0 console.errors, 0 pageerrors.** SPA deep-route `/playground/svm-classifier` — 200.

## Тести

**849 vitest-тестів зелені** (+31 проти Ф3): registry 732; buildSpec 21; buildAnalysis 13; normalize 23; urlState 13;
vizTabs 12; engine 14; validate 13; concepts 2; toc 4; metricShort 2.

## Bundle

- main `index.js` ≈ 922 КБ (gzip ≈ 302 КБ) — **без Plotly** (grep `newPlot`/`plotly` PASS). Зростання проти Ф3 —
  4 нові криві-плоти + панелі + 10 концептів.
- `LazyPlot` ≈ 4.68 МБ у lazy-чанку.

## Відкладено (у наступні фази / опційне)

- Селектор scoring (accuracy/f1); глосарій-автопідсвітка (09:94); детальний прогрес для learning/cv.
- Фаза 5: `/compare`, `/history`, CSV/pandas, світла тема/мобільний фолбек, деплой.

## Відомі баги

_(нема)_

## Відхилення від плану

Див. `deviations.md` (Фаза 4: пункти 34–43).
