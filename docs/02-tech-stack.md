# 02 — Технологічний стек

Стек зафіксовано. Не заміняти бібліотеки без явної згоди власника проєкту.

## Основа

| Шар | Технологія | Версія | Навіщо |
|---|---|---|---|
| Мова | TypeScript | ^5.x, `strict: true` | типобезпека реєстру — критична |
| UI | React | ^18 | стандарт, максимум прикладів для реалізатора |
| Збірка | Vite | ^5 | швидкий dev, `?raw`-імпорти для .md/.py, `?worker` для воркерів |
| Роутинг | react-router-dom | ^6 | прості декларативні роути, lazy-сторінки |
| Стан | Zustand | ^4 | мінімумボйлерплейту; окремі стори на фічу |
| Стилі | Tailwind CSS | ^3 | швидка верстка без дизайн-системи; темна тема через `dark:` |
| Компоненти | Radix UI (primitives) | latest | доступні Tooltip/Tabs/Select/Slider/Dialog без стилів — стилізуємо Tailwind'ом |
| Іконки | lucide-react | latest | легкі, узгоджені |

## Обчислення

| Шар | Технологія | Деталі |
|---|---|---|
| Python у браузері | **Pyodide** | остання стабільна (≥0.26), завантаження з CDN (jsdelivr) або self-host у `public/` — вирішити у Фазі 0 на користь self-host, якщо CDN дає нестабільність |
| Пакети | numpy, scikit-learn, pandas | ставляться через `pyodide.loadPackage` (попередньо зібрані wheel'и з дистрибутива Pyodide — НЕ micropip з PyPI для цих трьох) |
| Ізоляція | Web Worker (module worker через Vite `?worker`) | Pyodide ніколи не в main thread |

**Недоступне в Pyodide (зафіксовано, не намагатися):** `xgboost`, `lightgbm`, `umap-learn`, `catboost`. Замінники в каталозі: `HistGradientBoostingClassifier/Regressor`, t-SNE.

## Візуалізація

| Що | Технологія | Чому |
|---|---|---|
| Всі наукові графіки | **Plotly.js** через `react-plotly.js` | з коробки: scatter, contour (межі рішень!), heatmap (confusion matrix), лінії (ROC, learning curves), zoom/pan/hover. Позбавляє десятків годин кастомного canvas-коду |
| Бандл | `plotly.js-dist-min` + lazy import | Plotly важкий (~1 МБ gzip) → динамічний імпорт лише на сторінках з графіками |
| Дерева рішень (структура) | власний простий SVG-рендер з JSON-структури дерева | Plotly це не вміє; рендер простий (рекурсивні прямокутники+лінії) |

## Контент

| Що | Технологія |
|---|---|
| Markdown-рендер | `react-markdown` + `remark-gfm` |
| Формули | `remark-math` + `rehype-katex` + `katex` (не забути імпорт `katex/dist/katex.min.css`) |
| Зберігання контенту | `.md` файли в `src/content/`, імпорт через Vite `?raw` (eager glob: `import.meta.glob('...', { as: 'raw', eager: true })`) |

## Якість

| Що | Технологія |
|---|---|
| Тести | Vitest — юніт-тести на: валідацію реєстру (кожен алгоритм має контент, дефолти в діапазонах, унікальні id), утиліти, протокол движка (з мок-воркером) |
| E2E | не в MVP; замість цього ручний чекліст у кожній фазі (див. 10-roadmap.md) |
| Лінт/формат | ESLint + Prettier, дефолтні конфіги, без кастомщини |

## Деплой

- Статичний білд `vite build` → GitHub Pages або Vercel. Нічого серверного.
- Якщо Pyodide self-host: скрипт у `package.json`, який скачує дистрибутив у `public/pyodide/` (і цей шлях у `.gitignore`).
- Заголовки COOP/COEP **не потрібні** (SharedArrayBuffer не використовуємо).

## Відхилені альтернативи (щоб не переглядати рішення повторно)

- **FastAPI/Flask бекенд** — відхилено: інфраструктура, затримки, вартість; див. 01-architecture.md.
- **TensorFlow.js / brain.js / ml.js** — відхилено: немає повного набору класичних алгоритмів, поведінка відрізняється від sklearn.
- **MDX** замість react-markdown — відхилено: зайва складність збірки; контенту не потрібні вбудовані компоненти (інтерактив досягається пресетами-лінками).
- **Next.js** — відхилено: SSR не потрібен (усе клієнтське), Vite простіший.
- **D3 з нуля** — відхилено: Plotly покриває 95% потреб декларативно.
- **Redux** — відхилено: Zustand достатньо.
- **Comlink** — відхилено: власний протокол на 4 типи повідомлень простіший за прозорий RPC і дає контроль над прогресом/скасуванням.

## package.json — очікувані залежності (орієнтир)

```jsonc
{
  "dependencies": {
    "react": "^18", "react-dom": "^18", "react-router-dom": "^6",
    "zustand": "^4",
    "react-plotly.js": "^2", "plotly.js-dist-min": "^2",
    "react-markdown": "^9", "remark-gfm": "^4", "remark-math": "^6",
    "rehype-katex": "^7", "katex": "^0.16",
    "@radix-ui/react-tooltip": "*", "@radix-ui/react-tabs": "*",
    "@radix-ui/react-select": "*", "@radix-ui/react-slider": "*",
    "@radix-ui/react-dialog": "*", "@radix-ui/react-switch": "*",
    "lucide-react": "*"
  },
  "devDependencies": {
    "typescript": "^5", "vite": "^5", "@vitejs/plugin-react": "^4",
    "tailwindcss": "^3", "autoprefixer": "*", "postcss": "*",
    "vitest": "^1", "eslint": "^8", "prettier": "^3"
  }
}
```

Pyodide НЕ в npm-залежностях: вантажиться скриптом у воркері з CDN/self-host (`loadPyodide` з `pyodide.js`). Точний механізм — у 05-compute-engine.md.
