# Фаза 3 — Прогрес

**Статус: ЗАКРИТА ✅** (усі критерії приймання виконані, чекліст пройдено вручну й headless).

## Чекліст критеріїв приймання (10-roadmap Ф3)

- [x] KMeans ламається на anisotropic, GMM — ні: пресети `kmeans-aniso-fail` / `gmm-aniso`; e2e GMM/aniso silhouette 0.839, ARI 1.0.
- [x] DBSCAN знаходить moons, KMeans — ні: пресети `dbscan-moons` / `kmeans-moons-fail`; e2e DBSCAN/moons(eps 0.3) → 2 кластери, 14 шуму.
- [x] t-SNE розділяє digits на купки: пресет `tsne-digits`; e2e trustworthiness 0.992, вкладка «Проєкція».
- [x] t-SNE не фрізить UI + скасовується кнопкою: `cost:'slow'` → авто-ретрен вимкнено, ручний «Тренувати»; субсемпл до 1500 (worker); скасування наявним `cancel()`/`hardRestart`.

## Що зроблено (кроки `docs/phase-3-plan.md`)

- **1 (типи):** `extras.{centroids, silhouette, explainedVariance}`; `RunResult.sceneMeta` (labelsTrainDType/labelsSemantic);
  `ExperimentSpec.constraints?`; `dataset.labelsDiscrete`; `decisionBoundary.kind?`/`probaSurface.kind?`.
- **2 (runner):** `_run` → диспетчер за `task` (4 гілки total); `_run_supervised` (тіло Ф0–2, логіка без змін, +sceneMeta);
  `_run_unsupervised` → `_cluster_branch` / `_dimreduction_branch`. Правильні простори: сцена/центроїди RAW
  (`inverse_transform`), метрики/trustworthiness на `pipe[:-1].transform(X)`. Guard `2≤n_lab≤n−1`; silhouette full-length+NaN;
  n_noise/центри/межі — capability; ARI/NMI лише дискретні; субсемпл до maxSamples (+guard y=None); perplexity-кламп;
  n_components-кламп. Власні генератори `__aniso_blobs__`, `__varied_blobs__`.
- **3 (worker):** читає `centroidsX/Y`, `silhouetteValues` (typed), `explainedVariance` (JSON), `sceneMeta`, `*.kind`;
  **гейт dtype міток за sceneMeta** (заразом коректно читає й регресійні labels — раніше завжди toI32).
- **4 (normalize/buildSpec/панелі):** normalize task-aware (clustering allThreshold=2; dim-reduction useAllFeatures=true,
  poly=1; perplexity-кламп); buildSpec — `spec.constraints`+`dataset.labelsDiscrete` (без task-гілок); DatasetPanel
  (dim-reduction без селектора; clustering — пара без split); PreprocessingPanel (сховано poly/split, task-aware scaler-підпис).
- **5 (кластеризатори):** kmeans, dbscan, agglomerative, gaussian-mixture.
- **6/7 (зниження):** pca (explained-variance), tsne (slow, maxSamples 1500, trustworthiness).
- **8 (датасети):** anisotropic-blobs, varied-blobs, swiss-roll, digits; +clustering/dim-reduction у task-масиви
  наявних (moons/circles/blobs/iris/wine/breast-cancer) + `labelsDiscrete`.
- **9 (viz):** `ClusterPlot` (шум ×, центроїди ★, регіони), `SilhouettePlot` (ножовий профіль + avg-лінія),
  `ProjectionPlot` (дискретна/неперервна легенда), `ExplainedVariancePlot` (бар+кумулятив); `MetricsPanel` task-aware.
- **10 (VizTabs/Home):** task-aware набори (cluster/silhouette, projection/explained-variance); Home — секції реальні.
- **11 (контент):** 6 статей, 15 тултіпів, 8 метрик (silhouette/DB/CH/inertia/ari/nmi/explained_variance/trustworthiness);
  18 пресетів (по 3 на алгоритм).
- **12 (тести):** +vizTabs Ф3 (clustering/dim-reduction), +normalize Ф3, +buildSpec Ф3; registry строгий контент на всі 22 алго.

## Автоматична наскрізна перевірка (headless Chrome, Playwright, прод-білд)

Реальний Pyodide sklearn 1.6.1:

| Кейс (seed 42) | UI |
|---|---|
| KMeans · moons (K=3) | Silhouette 0.387, 3 кластери |
| DBSCAN · moons (eps 0.3) | Silhouette 0.173, 2 кластери, 14 шуму |
| GMM · anisotropic-blobs | Silhouette 0.839, ARI 1.0 |
| PCA · digits | Пояснена дисперсія (2 комп.) 0.216 |
| t-SNE · digits (subsample) | Trustworthiness 0.992 |

Вкладки за задачею коректні (Кластери/Силует; Проєкція/Пояснена дисперсія). **0 console.errors, 0 pageerrors.** SPA deep-route `/playground/tsne` — 200.

## Тести

**818 vitest-тестів зелені** (registry 732 — строгий контент 22 алго + 66 пресетів; buildSpec 21; normalize 23; vizTabs 10;
urlState 9; engine 10; validate 13). Runner-smoke (локально sklearn 1.8): kmeans/dbscan/agglo/gmm/pca/tsne + supervised —
метрики й extras коректні; центроїди в raw-діапазоні зі scaler; silhouette full-length; субсемпл t-SNE; swiss-roll float64-мітки.

## Bundle

- main `index.js` ≈ 902 КБ (gzip 286 КБ) — **без Plotly** (grep PASS). Зростання проти Ф2 — 4 нові viz + контент.
- `LazyPlot` ≈ 4.68 МБ у lazy-чанку.

## Відкладено (у наступні фази / опційне)

- Опційні C5 (spectral), D3 (kernel-pca), D4 (isomap/lle).
- `components` (карта навантажень PCA) — зарезервований `ExtraKind`, не оголошено в extras.
- GMM aic/bic; pre-PCA до 50 ознак для t-SNE; покроковий PROGRESS t-SNE — out-of-scope (індетермінований спінер достатній).
- Інструменти аналізу (validation/learning curve, CV, elbow для KMeans) — Ф4. pandas/CSV — Ф5.

## Відомі баги

_(нема)_

## Відхилення від плану

Див. `deviations.md` (Фаза 3: пункти 26–33).
