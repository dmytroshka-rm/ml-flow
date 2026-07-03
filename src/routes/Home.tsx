import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { Search } from 'lucide-react'
import { ALGORITHMS, groupAlgorithmsByTask } from '../registry'
import type { AlgorithmSpec, TaskType } from '../registry/types'

const TASK_LABELS: Record<TaskType, string> = {
  classification: 'Класифікація',
  regression: 'Регресія',
  clustering: 'Кластеризація',
  'dim-reduction': 'Зниження розмірності',
}

const COST_LABELS: Record<string, string> = {
  fast: 'швидкий',
  medium: 'середній',
  slow: 'повільний',
}

export default function Home() {
  const [query, setQuery] = useState('')
  const groups = useMemo(() => groupAlgorithmsByTask(), [])

  const q = query.trim().toLowerCase()
  const matches = (a: AlgorithmSpec) =>
    !q ||
    a.title.toLowerCase().includes(q) ||
    a.titleEn.toLowerCase().includes(q) ||
    a.tagline.toLowerCase().includes(q)

  const orderedTasks: TaskType[] = ['classification', 'regression', 'clustering', 'dim-reduction']

  return (
    <div className="mx-auto max-w-5xl p-8">
      <h1 className="text-2xl font-bold">ML Flow</h1>
      <p className="mt-2 text-gray-400">
        Інтерактивний плейграунд для алгоритмів машинного навчання. Обери алгоритм і крути
        параметри — усе рахує scikit-learn просто у браузері.
      </p>

      <div className="relative mt-6 max-w-md">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-500" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Пошук алгоритму…"
          className="w-full rounded-lg border border-gray-700 bg-gray-900 py-2 pl-9 pr-3 text-sm text-gray-100"
        />
      </div>

      {orderedTasks.map((task) => {
        const algos = groups[task].filter(matches)
        if (algos.length === 0) return null
        return (
          <section key={task} className="mt-8">
            <h2 className="mb-3 text-lg font-semibold text-gray-200">{TASK_LABELS[task]}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {algos.map((a) => (
                <AlgoCard key={a.id} algo={a} />
              ))}
            </div>
          </section>
        )
      })}

      {q && ALGORITHMS.filter(matches).length === 0 && (
        <p className="mt-8 text-sm text-gray-500">Нічого не знайдено за запитом «{query}».</p>
      )}
    </div>
  )
}

function AlgoCard({ algo }: { algo: AlgorithmSpec }) {
  return (
    <Link
      to={`/playground/${algo.id}`}
      className="flex flex-col gap-2 rounded-lg border border-gray-800 bg-gray-900/40 p-4 transition-colors hover:border-blue-600"
    >
      <div>
        <div className="font-semibold text-gray-100">{algo.title}</div>
        <div className="text-xs text-gray-500">{algo.titleEn}</div>
      </div>
      <p className="flex-1 text-sm text-gray-400">{algo.tagline}</p>
      <div className="flex gap-2">
        <span className="rounded bg-gray-800 px-2 py-0.5 text-[11px] text-gray-300">
          {algo.category}
        </span>
        <span className="rounded bg-gray-800 px-2 py-0.5 text-[11px] text-gray-300">
          {COST_LABELS[algo.cost] ?? algo.cost}
        </span>
      </div>
    </Link>
  )
}
