import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Star, Trash2, RotateCcw } from 'lucide-react'
import { useHistoryStore, buildRestoreUrl } from '../store/historyStore'
import { formatMetric } from '../lib/format'

export default function History() {
  const entries = useHistoryStore((s) => s.entries)
  const togglePin = useHistoryStore((s) => s.togglePin)
  const remove = useHistoryStore((s) => s.remove)
  const clear = useHistoryStore((s) => s.clear)
  const navigate = useNavigate()
  const [filter, setFilter] = useState('')

  const algos = useMemo(
    () => Array.from(new Set(entries.map((e) => e.algorithmName))).sort(),
    [entries],
  )
  const shown = filter ? entries.filter((e) => e.algorithmName === filter) : entries

  return (
    <div className="mx-auto max-w-5xl p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold">Історія</h1>
        <div className="flex items-center gap-3">
          <select
            value={filter}
            onChange={(e) => setFilter(e.target.value)}
            className="rounded border border-gray-700 bg-gray-900 px-2 py-1 text-sm text-gray-100"
          >
            <option value="">Усі алгоритми</option>
            {algos.map((a) => (
              <option key={a} value={a}>
                {a}
              </option>
            ))}
          </select>
          {entries.length > 0 && (
            <button
              type="button"
              onClick={() => clear()}
              className="text-sm text-gray-500 hover:text-red-400"
            >
              Очистити
            </button>
          )}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="mt-8 text-gray-500">
          Історія порожня. Кожен натренований експеримент зберігається сюди автоматично.
        </p>
      ) : (
        <div className="mt-4 overflow-x-auto">
          <table className="min-w-full border-collapse text-sm">
            <thead>
              <tr className="border-b border-gray-800 text-left text-gray-400">
                <th className="px-2 py-2 font-medium"></th>
                <th className="px-2 py-2 font-medium">Час</th>
                <th className="px-2 py-2 font-medium">Алгоритм</th>
                <th className="px-2 py-2 font-medium">Датасет</th>
                <th className="px-2 py-2 font-medium">Метрика</th>
                <th className="px-2 py-2 font-medium"></th>
              </tr>
            </thead>
            <tbody>
              {shown.map((e) => (
                <tr key={e.id} className="border-b border-gray-900 hover:bg-gray-900/40">
                  <td className="px-2 py-2">
                    <button
                      type="button"
                      onClick={() => togglePin(e.id)}
                      className={e.pinned ? 'text-yellow-400' : 'text-gray-600 hover:text-gray-300'}
                      aria-label="Закріпити"
                    >
                      <Star size={15} fill={e.pinned ? 'currentColor' : 'none'} />
                    </button>
                  </td>
                  <td className="px-2 py-2 text-gray-500">
                    {new Date(e.ts).toLocaleString('uk-UA', { dateStyle: 'short', timeStyle: 'short' })}
                  </td>
                  <td className="px-2 py-2 text-gray-200">{e.algorithmName}</td>
                  <td className="px-2 py-2 text-gray-400">
                    {e.datasetName}
                    {e.datasetKind === 'csv' && ' 📄'}
                  </td>
                  <td className="px-2 py-2 tabular-nums text-gray-200">
                    {e.primaryMetricKey} {formatMetric(e.primaryMetricValue)}
                  </td>
                  <td className="px-2 py-2">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => navigate(buildRestoreUrl(e))}
                        className="flex items-center gap-1 text-xs text-blue-400 hover:text-blue-300"
                      >
                        <RotateCcw size={13} /> Відновити
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(e.id)}
                        className="text-gray-600 hover:text-red-400"
                        aria-label="Видалити"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}
