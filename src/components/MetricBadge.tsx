import { formatMetric } from '../lib/format'

interface Props {
  label: string
  value: number
  better?: 'higher' | 'lower'
}

export function MetricBadge({ label, value }: Props) {
  return (
    <div className="rounded-lg border border-gray-700 bg-gray-900 px-3 py-2">
      <div className="text-xs uppercase tracking-wide text-gray-500">{label}</div>
      <div className="text-lg font-semibold text-gray-100">{formatMetric(value)}</div>
    </div>
  )
}
