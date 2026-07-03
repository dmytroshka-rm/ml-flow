import { useEffect, lazy, Suspense } from 'react'
import { Navigate, Route, Routes } from 'react-router-dom'
import { Header } from './components/Header'
import { ToastHost } from './components/ToastHost'
import { engine } from './engine/client'
import { useEngineStore } from './store/engineStore'
import Home from './routes/Home'

// Lazy-роути: головна відкривається без завантаження важких сторінок (перф-аудит Ф5).
const Playground = lazy(() => import('./routes/Playground'))
const Learn = lazy(() => import('./routes/Learn'))
const LearnArticle = lazy(() => import('./routes/LearnArticle'))
const LearnConcept = lazy(() => import('./routes/LearnConcept'))
const Compare = lazy(() => import('./routes/Compare'))
const History = lazy(() => import('./routes/History'))
const About = lazy(() => import('./routes/About'))

export default function App() {
  useEffect(() => {
    const store = useEngineStore.getState()
    const unsub1 = engine.onStatusChange((s) => store.setStatus(s))
    const unsub2 = engine.onProgress((p) => store.setBootProgress(p))
    const unsub3 = engine.onReady((v) => store.setVersions(v))
    // Прогрів через ~1с після маунту, щоб не конкурувати з першим рендером.
    const timer = setTimeout(() => void engine.warmup(), 1000)
    return () => {
      clearTimeout(timer)
      unsub1()
      unsub2()
      unsub3()
    }
  }, [])

  return (
    <div className="flex h-full flex-col">
      <Header />
      <main className="min-h-0 flex-1">
        <Suspense
          fallback={<div className="p-8 text-sm text-gray-500">Завантаження…</div>}
        >
        <Routes>
          <Route path="/" element={<Home />} />
          <Route
            path="/playground"
            element={<Navigate to="/playground/logistic-regression" replace />}
          />
          <Route path="/playground/:algoId" element={<Playground />} />
          <Route path="/learn" element={<Learn />} />
          <Route path="/learn/concept/:conceptId" element={<LearnConcept />} />
          <Route path="/learn/algorithm/:algoId" element={<LearnArticle />} />
          {/* legacy: /learn/:algoId → стаття алгоритму (сумісність старих лінків) */}
          <Route path="/learn/:algoId" element={<LearnArticle />} />
          <Route path="/compare" element={<Compare />} />
          <Route path="/history" element={<History />} />
          <Route path="/about" element={<About />} />
        </Routes>
        </Suspense>
      </main>
      <ToastHost />
    </div>
  )
}
