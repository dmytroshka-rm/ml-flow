import { useCompareStore, bestSlotIds, metricRowKeys, METRIC_META } from '../../store/compareStore'
import { getAlgorithm } from '../../registry'
import { formatMetric } from '../../lib/format'

const LABELS: Record<string, string> = {
  accuracy: 'Точність',
  f1_macro: 'F1 (macro)',
  precision_macro: 'Precision',
  recall_macro: 'Recall',
  roc_auc: 'ROC AUC',
  r2: 'R²',
  rmse: 'RMSE',
  mae: 'MAE',
  mse: 'MSE',
  silhouette: 'Silhouette',
  davies_bouldin: 'Davies–Bouldin ↓',
}

export function CompareTable() {
  const slots = useCompareStore((s) => s.slots)
  const keys = metricRowKeys(slots)
  if (keys.length === 0) {
    return <p className="text-sm text-gray-500">Натренуй слоти, щоб побачити зведену таблицю.</p>
  }

  return (
    <div className="overflow-x-auto">
      <table className="min-w-full border-collapse text-sm">
        <thead>
          <tr className="border-b border-gray-800 text-left text-gray-400">
            <th className="px-3 py-2 font-medium">Метрика</th>
            {slots.map((slot) => (
              <th key={slot.id} className="px-3 py-2 font-medium">
                {getAlgorithm(slot.algorithmId).title}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {keys.map((key) => {
            const best = bestSlotIds(slots, key)
            const dir = METRIC_META[key]?.direction
            return (
              <tr key={key} className="border-b border-gray-900">
                <td className="px-3 py-2 text-gray-300">
                  {LABELS[key] ?? key}
                  {dir === 'min' && !LABELS[key]?.includes('↓') ? ' ↓' : ''}
                </td>
                {slots.map((slot) => {
                  const v = slot.result?.metrics[key]
                  const isBest = best.has(slot.id)
                  return (
                    <td
                      key={slot.id}
                      className={`px-3 py-2 tabular-nums ${
                        isBest ? 'font-semibold text-green-400' : 'text-gray-200'
                      }`}
                    >
                      {v === undefined ? '—' : formatMetric(v)}
                    </td>
                  )
                })}
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
