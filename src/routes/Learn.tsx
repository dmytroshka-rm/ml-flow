import { Link } from 'react-router-dom'
import { ALGORITHMS, listConcepts, groupAlgorithmsByTask } from '../registry'

const TASK_TITLES: Record<string, string> = {
  classification: 'Класифікація',
  regression: 'Регресія',
  clustering: 'Кластеризація',
  'dim-reduction': 'Зниження розмірності',
}

export default function Learn() {
  const concepts = listConcepts()
  const groups = groupAlgorithmsByTask()

  return (
    <div className="mx-auto max-w-4xl p-8">
      <h1 className="text-2xl font-bold">Навчання</h1>
      <p className="mt-2 text-gray-400">
        Наскрізні концепти машинного навчання і статті про кожен алгоритм. Кожен концепт має
        живі приклади — відкривай у плейграунді й крути.
      </p>

      <h2 className="mt-8 text-lg font-semibold text-gray-200">Концепти</h2>
      <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
        {concepts.map((c) => (
          <Link
            key={c.id}
            to={`/learn/concept/${c.id}`}
            className="rounded-lg border border-gray-800 bg-gray-900/40 p-4 transition-colors hover:border-blue-600"
          >
            <span className="font-medium text-gray-100">{c.title}</span>
          </Link>
        ))}
      </div>

      <h2 className="mt-10 text-lg font-semibold text-gray-200">Статті про алгоритми</h2>
      {(Object.keys(groups) as (keyof typeof groups)[]).map((task) =>
        groups[task].length ? (
          <div key={task} className="mt-4">
            <h3 className="text-sm uppercase tracking-wide text-gray-500">{TASK_TITLES[task]}</h3>
            <ul className="mt-2 flex flex-col gap-1.5">
              {groups[task].map((a) => (
                <li key={a.id}>
                  <Link
                    to={`/learn/algorithm/${a.id}`}
                    className="text-blue-400 hover:text-blue-300"
                  >
                    {a.title} <span className="text-gray-500">({a.titleEn})</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ) : null,
      )}
      <p className="mt-8 text-xs text-gray-600">Усього алгоритмів: {ALGORITHMS.length}.</p>
    </div>
  )
}
