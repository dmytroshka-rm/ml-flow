# ML Flow

Інтерактивний браузерний плейграунд для вивчення класичного машинного навчання. Реальний
**scikit-learn** через **Pyodide** (WASM) у Web Worker — без бекенду, усі обчислення в браузері.
Крути гіперпараметри й бач наживо межі рішень, криві навчання, кластери й метрики. Інтерфейс і
пояснення — українською.

## Можливості

- 22 алгоритми: класифікація, регресія, кластеризація, зниження розмірності.
- Датасети: синтетичні генератори, класичні набори sklearn, **завантаження власного CSV**.
- Візуалізації: межі рішень, ROC/PR, дерева, важливість ознак, криві валідації/навчання/CV, elbow, проєкції, силует.
- **Порівняння** до 4 алгоритмів на спільному датасеті · **історія** експериментів (localStorage).
- Розділ **«Навчання»**: 10 наскрізних концептів + стаття про кожен алгоритм (KaTeX).
- Світла/темна тема, шерабельні URL зі станом, пресети-сценарії.

## Розробка

```bash
npm install
npm run dev      # dev-сервер (http://localhost:5173)
npm run build    # прод-білд у dist/ (+ dist/404.html для SPA-fallback)
npm run test     # Vitest
npm run lint     # ESLint
```

Двигун (Pyodide + scikit-learn 1.6.1) вантажиться з CDN jsdelivr у фоні при першому відкритті.

## Деплой (статичний сайт)

Продукт — статичний білд у `dist/`. Обери хост:

### GitHub Pages (project page, підшлях `/<repo>/`)
```bash
BASE_PATH=/<repo>/ npm run build     # напр. BASE_PATH=/ml-flow/
npx gh-pages -d dist                 # публікує dist у гілку gh-pages
```
`base` виставляє шляхи ассетів під підшлях; `dist/404.html` (копія `index.html`) обробляє deep-route
refresh (GitHub Pages віддає 404.html для невідомих шляхів, і SPA-роутер підхоплює маршрут).

### Vercel / Netlify (корінь домену)
```bash
npm run build     # BASE_PATH за замовч. '/'
```
- **Vercel**: `vercel.json` уже містить rewrite усіх шляхів на `/index.html`.
- **Netlify**: `public/_redirects` (`/* /index.html 200`) копіюється у `dist/` при білді.

### Перевірка deep-route локально
```bash
npm run build
npx serve -s dist          # SPA-fallback; або будь-який static-сервер
# відкрий /compare, /history, /learn/concept/overfitting, /playground/svm-classifier?preset=svm-overfit
```

## Архітектура (коротко)

- **Реєстр** (`src/registry/`) — єдине декларативне джерело правди для алгоритмів/датасетів/пресетів/контенту.
- **Двигун** (`src/engine/`) — Web Worker + Pyodide; генеричний `runner.py` (розгалуження лише за типом задачі).
- **Без бекенду** — жодних серверних викликів, окрім завантаження Pyodide/пакетів.
- Стек: Vite · React · TypeScript (strict) · Tailwind · Zustand · Radix UI · Plotly.js (lazy) · KaTeX.

Деталі плану — у `docs/`.
