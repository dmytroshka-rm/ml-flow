import { useMemo } from 'react'
import type { Coefficients } from '../registry/types'
import { formatMetric } from '../lib/format'

export function CoefficientsView({ data }: { data: Coefficients }) {
  const sorted = useMemo(() => {
    const pairs = data.names.map((name, i) => ({ name, value: data.values[i] ?? 0 }))
    pairs.sort((a, b) => Math.abs(b.value) - Math.abs(a.value))
    return pairs
  }, [data])

  const maxAbs = useMemo(
    () => Math.max(1e-9, ...sorted.map((p) => Math.abs(p.value))),
    [sorted],
  )
  const intercept = Array.isArray(data.intercept) ? data.intercept.join(', ') : data.intercept

  return (
    <div className="flex flex-col gap-2 overflow-y-auto p-2">
      <div className="text-xs text-gray-500">
        Коефіцієнти для ознак <b>після передобробки</b>. Зі scaling/поліномом це не прямі
        коефіцієнти вихідних ознак.
        {data.aggregation === 'l2-norm-over-outputs' && ' Значення — L2-норма по класах.'}
      </div>
      <div className="text-sm text-gray-400">
        Зсув (intercept): <span className="text-gray-200">{formatMetric(Number(intercept))}</span>
      </div>
      <table className="w-full text-sm">
        <tbody>
          {sorted.map((p) => {
            const frac = Math.abs(p.value) / maxAbs
            return (
              <tr key={p.name} className="border-b border-gray-800/60">
                <td className="py-1 pr-2 text-gray-300">{p.name}</td>
                <td className="w-1/2 py-1">
                  <div className="flex items-center gap-1">
                    <div
                      className={`h-2 rounded ${p.value >= 0 ? 'bg-teal-500' : 'bg-rose-500'}`}
                      style={{ width: `${Math.max(2, frac * 100)}%` }}
                    />
                  </div>
                </td>
                <td className="py-1 pl-2 text-right font-mono text-gray-200">
                  {formatMetric(p.value)}
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}
