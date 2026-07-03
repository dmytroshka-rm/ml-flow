# 04 — Каталог алгоритмів

Повний перелік алгоритмів з гіперпараметрами для реєстру. Формат колонок:
**параметр | тип/діапазон | дефолт | tier | нотатки**. `log` = лог-шкала слайдера. Порядок у таблиці = порядок в UI. У всіх алгоритмів з випадковістю `fixedParams: { random_state: 42 }` (де підтримується).

Черговість реалізації — за фазами з 10-roadmap.md (у таблицях нижче колонка «Фаза»).

## A. Класифікація

### A1. `logistic-regression` — Логістична регресія — Фаза 0 (перший, «сталева нитка»)
`sklearn.linear_model.LogisticRegression` · cost: fast · extras: decision-boundary, proba-surface, coefficients

| параметр | тип | дефолт | tier | нотатки |
|---|---|---|---|---|
| C | number 0.001–1000, log | 1.0 | primary | обернена сила регуляризації |
| penalty | select: l2, l1, none | l2 | primary | l1 → потрібен solver saga/liblinear: ставити `solver` автоматично через fixed-логіку: використовуємо `solver: "saga"` завжди у fixedParams + `max_iter: 2000` |
| max_iter | int 100–5000, step 100 | 1000 | advanced | |

### A2. `knn-classifier` — K найближчих сусідів — Фаза 1
`sklearn.neighbors.KNeighborsClassifier` · fast · extras: decision-boundary, proba-surface

| параметр | тип | дефолт | tier |
|---|---|---|---|
| n_neighbors | int 1–50 | 5 | primary |
| weights | select: uniform, distance | uniform | primary |
| p | select: 1 (манхеттен), 2 (евклід) | 2 | advanced |

### A3. `svm-classifier` — Метод опорних векторів (SVC) — Фаза 1
`sklearn.svm.SVC` · medium · fixedParams: `{ probability: true }` · extras: decision-boundary, proba-surface

| параметр | тип | дефолт | tier | нотатки |
|---|---|---|---|---|
| kernel | select: rbf, linear, poly, sigmoid | rbf | primary | |
| C | number 0.01–1000, log | 1.0 | primary | |
| gamma | number 0.001–100, log | 1.0 | primary | visibleWhen kernel ∈ {rbf, poly, sigmoid}; варіант "scale" — окремий bool `gamma_auto` (tier advanced): якщо true — передаємо "scale" |
| degree | int 2–10 | 3 | primary | visibleWhen kernel ∈ {poly} |

### A4. `decision-tree-classifier` — Дерево рішень — Фаза 2
`sklearn.tree.DecisionTreeClassifier` · fast · extras: decision-boundary, feature-importance, tree-structure

| параметр | тип | дефолт | tier |
|---|---|---|---|
| max_depth | int 1–30, noneable | 5 | primary |
| min_samples_split | int 2–50 | 2 | primary |
| min_samples_leaf | int 1–50 | 1 | primary |
| criterion | select: gini, entropy | gini | advanced |

### A5. `random-forest-classifier` — Випадковий ліс — Фаза 2
`sklearn.ensemble.RandomForestClassifier` · medium · extras: decision-boundary, proba-surface, feature-importance

| параметр | тип | дефолт | tier |
|---|---|---|---|
| n_estimators | int 1–300 | 100 | primary |
| max_depth | int 1–30, noneable | None | primary |
| max_features | select: sqrt, log2, none(всі) | sqrt | advanced |
| min_samples_leaf | int 1–50 | 1 | advanced |
| bootstrap | bool | true | advanced |

### A6. `gradient-boosting-classifier` — Градієнтний бустинг — Фаза 2
`sklearn.ensemble.HistGradientBoostingClassifier` (заміна XGBoost — його в Pyodide немає) · medium · extras: decision-boundary, proba-surface

| параметр | тип | дефолт | tier |
|---|---|---|---|
| learning_rate | number 0.01–1, log | 0.1 | primary |
| max_iter | int 10–500 | 100 | primary |
| max_depth | int 1–20, noneable | None | primary |
| l2_regularization | number 0–10, step 0.1 | 0 | advanced |

### A7. `naive-bayes` — Наївний Баєс (гаусів) — Фаза 2
`sklearn.naive_bayes.GaussianNB` · fast · extras: decision-boundary, proba-surface

| параметр | тип | дефолт | tier |
|---|---|---|---|
| var_smoothing | number 1e-12–1, log | 1e-9 | advanced |

(Майже без параметрів — це саме по собі навчальний момент; підкреслити в контенті.)

### A8. `mlp-classifier` — Багатошаровий перцептрон — Фаза 2
`sklearn.neural_network.MLPClassifier` · slow · extras: decision-boundary, proba-surface, loss-curve · fixedParams: `{ max_iter: 500, early_stopping: false }`

| параметр | тип | дефолт | tier | нотатки |
|---|---|---|---|---|
| hidden_layer_1 | int 1–100 | 16 | primary | UI-параметри hidden_layer_1..3 склеюються в tuple `hidden_layer_sizes` на боці EngineClient (0 = шар відсутній, шар 1 ≥ 1) |
| hidden_layer_2 | int 0–100 | 0 | primary | |
| hidden_layer_3 | int 0–100 | 0 | advanced | |
| activation | select: relu, tanh, logistic | relu | primary | |
| alpha | number 1e-6–10, log | 1e-4 | primary | L2 |
| learning_rate_init | number 1e-4–1, log | 1e-3 | advanced | |

### A9. `adaboost-classifier` — AdaBoost — Фаза 2 (опційно, якщо час)
`sklearn.ensemble.AdaBoostClassifier` · medium · extras: decision-boundary, feature-importance

| n_estimators | int 1–300 | 50 | primary |
|---|---|---|---|
| learning_rate | number 0.01–2, log | 1.0 | primary |

## B. Регресія

### B1. `linear-regression` — Лінійна регресія — Фаза 2
`sklearn.linear_model.LinearRegression` · fast · extras: regression-curve, coefficients

Без гіперпараметрів (навчальний момент). Поліноміальність — через глобальний препроцесинг `polynomialDegree` (спільний слайдер у панелі передобробки, працює для ВСІХ регресорів і класифікаторів).

### B2. `ridge` — Гребенева регресія (Ridge) — Фаза 2
`sklearn.linear_model.Ridge` · fast · extras: regression-curve, coefficients

| alpha | number 0.001–1000, log | 1.0 | primary |
|---|---|---|---|

### B3. `lasso` — Лассо — Фаза 2
`sklearn.linear_model.Lasso` · fast · extras: regression-curve, coefficients · fixedParams: `{ max_iter: 5000 }`

| alpha | number 0.001–100, log | 1.0 | primary |
|---|---|---|---|

### B4. `elastic-net` — ElasticNet — Фаза 2 (опційно)
`sklearn.linear_model.ElasticNet` · fast · extras: regression-curve, coefficients

| alpha | number 0.001–100, log | 1.0 | primary |
|---|---|---|---|
| l1_ratio | number 0–1, step 0.05 | 0.5 | primary |

### B5. `knn-regressor` — KNN-регресія — Фаза 2
`sklearn.neighbors.KNeighborsRegressor` · fast · extras: regression-curve
Параметри = A2.

### B6. `decision-tree-regressor` — Дерево рішень (регресія) — Фаза 2
`sklearn.tree.DecisionTreeRegressor` · fast · extras: regression-curve, tree-structure, feature-importance
Параметри = A4 (criterion: squared_error, absolute_error).

### B7. `random-forest-regressor` — Випадковий ліс (регресія) — Фаза 2
`sklearn.ensemble.RandomForestRegressor` · medium · extras: regression-curve, feature-importance
Параметри = A5.

### B8. `gradient-boosting-regressor` — Градієнтний бустинг (регресія) — Фаза 2
`sklearn.ensemble.HistGradientBoostingRegressor` · medium · extras: regression-curve
Параметри = A6.

### B9. `svr` — SVR — Фаза 2
`sklearn.svm.SVR` · medium · extras: regression-curve

| параметр | тип | дефолт | tier |
|---|---|---|---|
| kernel | select: rbf, linear, poly | rbf | primary |
| C | number 0.01–1000, log | 1.0 | primary |
| epsilon | number 0.01–5, log | 0.1 | primary |
| gamma | number 0.001–100, log | 1.0 | primary (visibleWhen rbf/poly) |

### B10. `mlp-regressor` — MLP (регресія) — Фаза 2 (опційно)
`sklearn.neural_network.MLPRegressor` · slow · Параметри = A8.

## C. Кластеризація — Фаза 3

### C1. `kmeans` — K-середніх
`sklearn.cluster.KMeans` · fast · fixedParams: `{ n_init: "auto" }` · extras: centroids, silhouette

| параметр | тип | дефолт | tier |
|---|---|---|---|
| n_clusters | int 1–15 | 3 | primary |
| init | select: k-means++, random | k-means++ | advanced |
| max_iter | int 10–1000 | 300 | advanced |

### C2. `dbscan` — DBSCAN
`sklearn.cluster.DBSCAN` · fast · extras: silhouette

| параметр | тип | дефолт | tier | нотатки |
|---|---|---|---|---|
| eps | number 0.01–5, step 0.01 | 0.5 | primary | найважливіший слайдер платформи для «ага-моменту» |
| min_samples | int 1–50 | 5 | primary | |
| metric | select: euclidean, manhattan | euclidean | advanced | |

Шумові точки (label −1) малювати сірими хрестиками — окремо обробити в viz.

### C3. `agglomerative` — Агломеративна кластеризація
`sklearn.cluster.AgglomerativeClustering` · medium · extras: silhouette

| n_clusters | int 2–15 | 3 | primary |
|---|---|---|---|
| linkage | select: ward, complete, average, single | ward | primary |

### C4. `gaussian-mixture` — Суміш гаусіан (GMM)
`sklearn.mixture.GaussianMixture` · fast · extras: centroids, proba-surface (м'які межі!), silhouette

| n_components | int 1–15 | 3 | primary |
|---|---|---|---|
| covariance_type | select: full, tied, diag, spherical | full | primary |

### C5. `spectral-clustering` — Спектральна кластеризація (опційно)
`sklearn.cluster.SpectralClustering` · slow · constraints: maxSamples 1500

| n_clusters | int 2–15 | 3 | primary |
|---|---|---|---|
| affinity | select: rbf, nearest_neighbors | rbf | primary |

## D. Зниження розмірності — Фаза 3

Для цих алгоритмів сцена = проєкція на 2 компоненти, точки фарбуються справжніми мітками датасета (якщо є) — щоб було видно, чи розділилися класи.

### D1. `pca` — Метод головних компонент
`sklearn.decomposition.PCA` · fast · extras: explained-variance, components

| n_components | int 2–10 (обмежити к-стю ознак) | 2 | primary |
|---|---|---|---|
| whiten | bool | false | advanced |

Показувати: 2D-проєкція + бар-чарт explained variance ratio (з кумулятивною лінією).

### D2. `tsne` — t-SNE
`sklearn.manifold.TSNE` · slow · constraints: maxSamples 1500 · fixedParams: `{ n_components: 2, init: "pca" }`

| параметр | тип | дефолт | tier |
|---|---|---|---|
| perplexity | number 2–100 | 30 | primary |
| learning_rate | number 10–1000, log | 200 | advanced |
| max_iter | int 250–2000, step 250 | 1000 | advanced |

**UMAP недоступний у Pyodide (numba)** — у контенті t-SNE дати врізку «А що таке UMAP» текстом.

### D3. `kernel-pca` — Kernel PCA (опційно)
`sklearn.decomposition.KernelPCA` · medium

| kernel | select: rbf, poly, cosine | rbf | primary |
|---|---|---|---|
| gamma | number 0.001–100, log | 1.0 | primary |

### D4. `isomap` / `lle` — Isomap, Locally Linear Embedding (опційно, Фаза 3+)
`sklearn.manifold.Isomap`, `sklearn.manifold.LocallyLinearEmbedding` · medium · головний параметр `n_neighbors` int 2–50, дефолт 10.

## E. Передобробка (не алгоритми, а глобальна панель — Фаза 1)

| Крок | sklearn | Контрол |
|---|---|---|
| Масштабування | StandardScaler / MinMaxScaler / RobustScaler | select: none/standard/minmax/robust, дефолт standard |
| Поліноміальні ознаки | PolynomialFeatures(degree, include_bias=False) | int 1–10, дефолт 1 (=вимкнено); показувати к-сть згенерованих ознак |
| Train/test split | train_test_split | testSize slider 0.1–0.5 (деф. 0.25), randomState int (деф. 42), stratify bool (деф. true для класифікації) |

## F. Інструменти аналізу (вкладки, працюють для будь-якого sup. алгоритму — Фаза 4)

| Інструмент | sklearn | Що показує |
|---|---|---|
| Validation curve | `validation_curve` | обраний параметр по X (авто-сітка 10 значень у діапазоні зі спеки), train/test score — «серце» розуміння over/underfitting |
| Learning curve | `learning_curve` | розмір вибірки vs score |
| Cross-validation | `cross_val_score` | K-Fold (folds 3–10, деф. 5), бокс зі скорами і mean±std |

## Метрики за задачами (рахує движок завжди)

- **Класифікація:** accuracy, precision_macro, recall_macro, f1_macro, roc_auc (тільки бінарна, через predict_proba) + confusion matrix, ROC/PR-криві.
- **Регресія:** r2, mse, rmse, mae.
- **Кластеризація:** silhouette, davies_bouldin, calinski_harabasz; inertia (KMeans); ari та nmi, якщо у датасета є справжні мітки; n_clusters_found і n_noise (DBSCAN).
- **Dim reduction:** explained_variance_ratio (PCA); trustworthiness (t-SNE, `sklearn.manifold.trustworthiness`).

## Підсумок обсягу

Обов'язкові: A1–A8, B1–B3, B5–B9, C1–C4, D1–D2 (**22 алгоритми**). Опційні (тільки якщо фаза закрита достроково): A9, B4, B10, C5, D3, D4.
