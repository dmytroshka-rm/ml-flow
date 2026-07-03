import { Link } from 'react-router-dom'

export default function About() {
  return (
    <div className="mx-auto max-w-3xl p-8 text-gray-300">
      <h1 className="text-2xl font-bold text-gray-100">Про проєкт</h1>

      <p className="mt-4 leading-relaxed">
        <b>ML Flow</b> — інтерактивний майданчик для вивчення класичного машинного навчання прямо в
        браузері. Обери дані, покрути гіперпараметри й побач наживо, як змінюється межа рішень,
        криві навчання й метрики. Кожен крок супроводжується поясненням українською.
      </p>

      <h2 className="mt-8 text-lg font-semibold text-gray-100">Як це працює</h2>
      <p className="mt-2 leading-relaxed">
        Під капотом — справжній <b>scikit-learn</b>, скомпільований у WebAssembly через{' '}
        <b>Pyodide</b>. Python виконується у <b>Web Worker</b>, тож інтерфейс ніколи не підвисає, а
        результати на 100% збігаються з тим, що ти отримаєш у власному Python-коді. <b>Бекенду
        немає</b> — усі обчислення відбуваються у твоєму браузері, дані нікуди не надсилаються.
      </p>

      <h2 className="mt-8 text-lg font-semibold text-gray-100">Що всередині</h2>
      <ul className="mt-2 list-disc pl-5 leading-relaxed">
        <li>22 алгоритми: класифікація, регресія, кластеризація, зниження розмірності.</li>
        <li>Синтетичні генератори + класичні датасети sklearn + завантаження власного CSV.</li>
        <li>Візуалізації: межі рішень, ROC/PR, дерева, криві валідації/навчання, проєкції, кластери.</li>
        <li>Режим порівняння алгоритмів і історія експериментів (локально в браузері).</li>
        <li>Освітній розділ «Навчання»: 10 концептів і стаття про кожен алгоритм.</li>
      </ul>

      <h2 className="mt-8 text-lg font-semibold text-gray-100">Стек</h2>
      <p className="mt-2 leading-relaxed">
        Vite · React · TypeScript · Tailwind · Zustand · Radix UI · Plotly.js · KaTeX ·
        Pyodide (scikit-learn 1.6.1). Статичний сайт — жодних серверних витрат, працює офлайн після
        першого завантаження.
      </p>

      <h2 className="mt-8 text-lg font-semibold text-gray-100">Межі</h2>
      <p className="mt-2 leading-relaxed">
        Це навчальна платформа: ліміт ~5000 рядків даних, без глибокого навчання (крім MLP), без
        акаунтів і хмари. Мета — інтуїція, а не продакшн.
      </p>

      <div className="mt-8 flex gap-4 text-sm">
        <Link to="/" className="text-blue-400 hover:text-blue-300">
          ← На головну
        </Link>
        <Link to="/learn" className="text-blue-400 hover:text-blue-300">
          Розділ «Навчання» →
        </Link>
      </div>
    </div>
  )
}
