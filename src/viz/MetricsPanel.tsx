import * as Tooltip from '@radix-ui/react-tooltip'
import { Link } from 'react-router-dom'
import type { RunResult } from '../registry/types'
import { formatMetric } from '../lib/format'
import { getMetricContent } from '../registry'
import { extractMetricShort } from '../lib/metricShort'

const METRIC_LABELS: Record<string, string> = {
  accuracy: 'Точність',
  precision_macro: 'Precision',
  recall_macro: 'Recall',
  f1_macro: 'F1 (macro)',
  roc_auc: 'ROC AUC',
  r2: 'R²',
  rmse: 'RMSE',
  mae: 'MAE',
  mse: 'MSE',
  // Кластеризація
  silhouette: 'Silhouette',
  davies_bouldin: 'Davies–Bouldin ↓',
  calinski_harabasz: 'Calinski–Harabasz',
  inertia: 'Inertia',
  ari: 'ARI',
  nmi: 'NMI',
  n_clusters_found: 'Кластерів знайдено',
  n_noise: 'Шум (точок)',
  // Зниження розмірності
  explained_variance: 'Пояснена дисперсія (2 комп.)',
  trustworthiness: 'Trustworthiness',
}

interface Props {
  result: RunResult
  onShowMetricDoc?: (key: string) => void
  onOpenValidationCurve?: () => void
}

export function MetricsPanel({ result, onShowMetricDoc, onOpenValidationCurve }: Props) {
  const { metrics, metricsTrain } = result

  // Перенавчання: gap = train − test за головною метрикою (accuracy | R²). #5
  const primaryKey = 'accuracy' in metrics ? 'accuracy' : 'r2'
  const testP = metrics[primaryKey] ?? 0
  const trainP = metricsTrain?.[primaryKey]
  const gap = trainP !== undefined ? trainP - testP : 0
  const overfit = gap > 0.1

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap gap-3">
        {Object.entries(metrics).map(([key, value]) => {
          const doc = getMetricContent(key)
          const short = doc ? extractMetricShort(doc) : ''
          const badge = (
            <button
              type="button"
              onClick={() => onShowMetricDoc?.(key)}
              className="rounded-lg border border-gray-700 bg-gray-900 px-3 py-2 text-left transition-colors hover:border-blue-600"
            >
              <div className="text-xs uppercase tracking-wide text-gray-500">
                {METRIC_LABELS[key] ?? key}
              </div>
              <div className="text-lg font-semibold text-gray-100">{formatMetric(value)}</div>
              {metricsTrain?.[key] !== undefined && (
                <div className="text-xs text-gray-500">train {formatMetric(metricsTrain[key])}</div>
              )}
            </button>
          )
          if (!short) return <div key={key}>{badge}</div>
          return (
            <Tooltip.Root key={key}>
              <Tooltip.Trigger asChild>{badge}</Tooltip.Trigger>
              <Tooltip.Portal>
                <Tooltip.Content
                  side="top"
                  align="start"
                  className="max-w-xs rounded bg-gray-800 px-3 py-2 text-xs leading-relaxed text-gray-100 shadow-lg"
                >
                  {short}
                  <div className="mt-1 text-[10px] text-gray-400">Клікни — докладніше</div>
                  <Tooltip.Arrow className="fill-gray-800" />
                </Tooltip.Content>
              </Tooltip.Portal>
            </Tooltip.Root>
          )
        })}
        <div className="rounded-lg border border-gray-700 bg-gray-900 px-3 py-2">
          <div className="text-xs uppercase tracking-wide text-gray-500">Час</div>
          <div className="text-lg font-semibold text-gray-100">
            {formatMetric(result.timingMs)} мс
          </div>
        </div>
      </div>

      {overfit && (
        <div className="rounded-lg border border-yellow-700/50 bg-yellow-900/20 px-3 py-2 text-sm text-yellow-300">
          ⚠ Ознака перенавчання: {METRIC_LABELS[primaryKey] ?? primaryKey} на навчанні на{' '}
          {formatMetric(gap)} вища за тестову. Модель запам’ятала дані замість узагальнення.
          <div className="mt-1.5 flex flex-wrap gap-3 text-xs">
            {onOpenValidationCurve && (
              <button
                type="button"
                onClick={onOpenValidationCurve}
                className="text-yellow-200 underline hover:text-yellow-100"
              >
                → Крива валідації
              </button>
            )}
            <Link
              to="/learn/concept/overfitting"
              className="text-yellow-200 underline hover:text-yellow-100"
            >
              Що таке перенавчання?
            </Link>
          </div>
        </div>
      )}
    </div>
  )
}
