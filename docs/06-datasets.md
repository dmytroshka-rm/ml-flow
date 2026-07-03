# 06 — Датасети

## Принципи

1. Пріоритет — **2D-синтетика з генераторами**: вона дає найкращі візуалізації меж рішень і миттєве розуміння. Класичні датасети — другим ешелоном (для «реальних даних» і feature importance).
2. Параметри генераторів описуються тими ж `ParamSpec`, що й гіперпараметри → UI-панель датасета рендериться тим самим компонентом, що й панель параметрів алгоритму.
3. Все генерується/вантажиться в Python (sklearn.datasets) — дані не перетинають кордон воркера в сирому вигляді, окрім координат для сцени.
4. Кожен датасет має `description` укр.: що це, звідки, що цікаво спробувати.

## Генератори (kind: 'generator') — Фаза 0–1

### `moons` — Два півмісяці · make_moons · task: classification, clustering
| параметр | тип | дефолт |
|---|---|---|
| n_samples | int 50–2000, step 50 | 300 |
| noise | number 0–0.5, step 0.01 | 0.2 |

Найкращий дефолтний датасет платформи: нелінійний, наочний. **Дефолт для Фази 0.**

### `circles` — Концентричні кола · make_circles · classification, clustering
| n_samples | int 50–2000 | 300 |
|---|---|---|
| noise | number 0–0.5 | 0.1 |
| factor | number 0.1–0.9 | 0.5 |

### `blobs` — Плями (гаусові кластери) · make_blobs · classification, clustering
| n_samples | int 50–3000 | 500 |
|---|---|---|
| centers | int 2–8 | 3 |
| cluster_std | number 0.3–5 | 1.0 |

### `anisotropic-blobs` — Витягнуті плями · make_blobs + лінійна трансформація · clustering
Ті ж параметри, що blobs; у раннері після генерації множимо на фіксовану матрицю `[[0.6,-0.6],[-0.4,0.8]]`. Класика для «KMeans ламається, GMM(full) — ні».

### `varied-blobs` — Кластери різної щільності · make_blobs зі списком std · clustering
| n_samples | int 50–3000 | 500 |
|---|---|---|
(cluster_std фіксовано [1.0, 2.5, 0.5]) — класика для демонстрації переваги DBSCAN.

### `classification-nd` — Синтетична класифікація N ознак · make_classification · classification
| n_samples | int 100–5000 | 500 |
|---|---|---|
| n_features | int 2–20 | 5 |
| n_informative | int 2–10 | 3 |
| n_classes | int 2–5 | 2 |
| class_sep | number 0.5–3 | 1.0 |
| flip_y (шум міток) | number 0–0.3 | 0.01 |

Для >2 ознак — селектор пари ознак для viz (див. 07-ui-ux.md).

### `regression-1d` — Регресія, 1 ознака · make_regression · regression
| n_samples | int 50–2000 | 200 |
|---|---|---|
| noise | number 0–50 | 10 |

### `sine-wave` — Синусоїда з шумом · власний генератор у раннері (`y = sin(3x) + noise`) · regression
| n_samples | int 50–1000 | 200 |
|---|---|---|
| noise | number 0–1 | 0.2 |

Ключовий для полінoміальної регресії та over/underfitting у регресії.

### `regression-nd` — Регресія N ознак · make_regression · regression
| n_samples | int 100–5000 | 500 |
|---|---|---|
| n_features | int 2–20 | 5 |
| n_informative | int 1–10 | 3 |
| noise | number 0–50 | 10 |

### `swiss-roll` — Швейцарський рулет · make_swiss_roll · dim-reduction
| n_samples | int 100–2000 | 800 |
|---|---|---|
| noise | number 0–2 | 0.1 |

3D → 2D розгортка; фарбування за позицією вздовж рулету.

## Класичні (kind: 'builtin') — Фаза 2+

Усі — офлайн-лоадери `sklearn.datasets.load_*` (НЕ `fetch_*` — ті ходять у мережу).

| id | loader | task | ознак | нотатки |
|---|---|---|---|---|
| iris | load_iris | classification, clustering, dim-reduction | 4 | класика; 3 класи |
| wine | load_wine | classification, dim-reduction | 13 | добре для PCA + feature importance |
| breast-cancer | load_breast_cancer | classification | 30 | бінарна, ROC-крива |
| digits | load_digits | classification, dim-reduction, clustering | 64 | зоряний кейс t-SNE/PCA; прев'ю цифр — опційно |
| diabetes | load_diabetes | regression | 10 | реальна регресія |

Назви ознак і класів локалізувати мапою в `DatasetSpec` (iris: «довжина чашолистка, см»…).

## CSV-завантаження (kind: 'csv') — Фаза 5

- Парсинг на боці JS (PapaParse або власний простий парсер), валідація: ≤5000 рядків, ≤50 колонок, числові колонки (нечислові — dropdown «ігнорувати/закодувати LabelEncoder»).
- Користувач обирає цільову колонку і тип задачі; дані передаються у воркер одним Float64Array + метадані.
- Зберігати в IndexedDB, щоб переживало перезавантаження (опційно).

## Правила сцени (viz) для будь-якого датасета

- Якщо ознак = 2 → сцена = самі ознаки.
- Якщо ознак > 2 → користувач обирає **пару ознак** (два селекти, дефолт — перші дві) і перемикач «Тренувати на: [двох обраних | всіх ознаках]»:
  - «двох обраних» → межа рішень чесна (модель бачила лише їх). Дефолт.
  - «всіх ознаках» → межу рішень не малюємо (нечесно зрізати), показуємо scatter передбачень + метрики; у контенті пояснити чому.
- Регресія: сцена — обрана ознака X vs ціль y, крива моделі поверх.
- Dim reduction: сцена — координати проєкції.
