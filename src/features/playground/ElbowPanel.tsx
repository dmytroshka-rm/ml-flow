import { Loader2 } from 'lucide-react'
import { useElbow } from './useCurves'
import { ElbowPlot } from '../../viz/ElbowPlot'

export function ElbowPanel({ darkMode }: { darkMode: boolean }) {
  const { entry, autoAllowed, recompute } = useElbow()

  if (entry.status === 'running') {
    const p = entry.progress
    return (
      <div className="flex h-full flex-col items-center justify-center gap-2 text-sm text-blue-300">
        <Loader2 className="animate-spin" size={20} />
        {p?.total ? `Обчислення: ${p.done} з ${p.total}` : 'Підбір k…'}
      </div>
    )
  }
  if (entry.status === 'error') {
    return (
      <div className="flex h-full items-center justify-center px-4 text-center text-sm text-red-300">
        {entry.error?.message ?? 'Помилка підбору k'}
      </div>
    )
  }
  if (entry.status === 'success' && entry.result && entry.result.kind === 'elbow') {
    return (
      <div className="flex h-full flex-col gap-2">
        <p className="text-xs text-gray-500">
          Шукай «лікоть» на WCSS і пік Silhouette — там оптимальна кількість кластерів.
        </p>
        <div className="min-h-0 flex-1">
          <ElbowPlot result={entry.result} darkMode={darkMode} />
        </div>
      </div>
    )
  }
  if (!autoAllowed) {
    return (
      <div className="flex h-full flex-col items-center justify-center gap-3 text-center text-sm text-gray-400">
        <p>Підбір k важкий для цієї конфігурації.</p>
        <button
          type="button"
          onClick={recompute}
          className="rounded bg-blue-600 px-3 py-1.5 text-white hover:bg-blue-500"
        >
          Порахувати
        </button>
      </div>
    )
  }
  return (
    <div className="flex h-full items-center justify-center text-sm text-gray-500">Підбираємо k…</div>
  )
}
