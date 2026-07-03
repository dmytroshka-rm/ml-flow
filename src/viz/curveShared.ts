import type { Data } from 'plotly.js'

export type NumOrNull = number | null
export const TRAIN_COLOR = '#88CCEE'
export const TEST_COLOR = '#CC6677'

function hexToRgba(hex: string, alpha: number): string {
  const h = hex.replace('#', '')
  const r = parseInt(h.slice(0, 2), 16)
  const g = parseInt(h.slice(2, 4), 16)
  const b = parseInt(h.slice(4, 6), 16)
  return `rgba(${r},${g},${b},${alpha})`
}

/** Лінія mean + зафарбований std-коридор. connectgaps:false — null-точки лишають розриви. */
export function bandTraces(
  x: (number | string)[],
  mean: NumOrNull[],
  std: NumOrNull[],
  color: string,
  name: string,
): Data[] {
  const upper = mean.map((m, i) => (m == null || std[i] == null ? null : m + (std[i] as number)))
  const lower = mean.map((m, i) => (m == null || std[i] == null ? null : m - (std[i] as number)))
  return [
    { type: 'scatter', mode: 'lines', x, y: upper, line: { width: 0 }, showlegend: false, hoverinfo: 'skip' },
    {
      type: 'scatter',
      mode: 'lines',
      x,
      y: lower,
      line: { width: 0 },
      fill: 'tonexty',
      fillcolor: hexToRgba(color, 0.15),
      showlegend: false,
      hoverinfo: 'skip',
    },
    {
      type: 'scatter',
      mode: 'lines+markers',
      x,
      y: mean,
      line: { color, width: 2 },
      marker: { size: 5 },
      name,
      connectgaps: false,
    },
  ]
}

/** Індекс максимуму test-кривої (ігнорує null). −1, якщо все null. */
export function bestTestIndex(testMean: NumOrNull[]): number {
  let best = -1
  let bestVal = -Infinity
  testMean.forEach((v, i) => {
    if (v != null && v > bestVal) {
      bestVal = v
      best = i
    }
  })
  return best
}
