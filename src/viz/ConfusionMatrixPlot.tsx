import { lazy, Suspense, useMemo } from 'react'
import type { Data, Layout } from 'plotly.js'
import type { ConfusionMatrix } from '../registry/types'
import { plotlyLayout, plotlyConfig } from './theme'

const Plot = lazy(() => import('./LazyPlot'))

interface Props {
  cm: ConfusionMatrix
  darkMode: boolean
}

export function ConfusionMatrixPlot({ cm, darkMode }: Props) {
  const { matrix, labels } = cm

  // Нормалізація по рядку (частка) з guard rowSum===0 → 0 (#39).
  const normalized = useMemo(
    () =>
      matrix.map((row) => {
        const sum = row.reduce((a, b) => a + b, 0)
        return row.map((v) => (sum === 0 ? 0 : v / sum))
      }),
    [matrix],
  )

  const data = useMemo<Data[]>(
    () => [
      {
        type: 'heatmap',
        x: labels,
        y: labels,
        z: normalized,
        colorscale: 'Blues',
        showscale: false,
        hovertemplate: 'Справжній %{y}, передбачений %{x}<extra></extra>',
      },
    ],
    [labels, normalized],
  )

  // Анотації: абсолютна кількість + частка.
  const annotations = useMemo(
    () =>
      matrix.flatMap((row, i) =>
        row.map((count, j) => ({
          x: labels[j],
          y: labels[i],
          text: `${count}<br>${(normalized[i]![j]! * 100).toFixed(0)}%`,
          showarrow: false,
          font: {
            color: normalized[i]![j]! > 0.5 ? '#fff' : darkMode ? '#e5e7eb' : '#111',
            size: 11,
          },
        })),
      ),
    [matrix, labels, normalized, darkMode],
  )

  const layout = useMemo<Partial<Layout>>(
    () => ({
      ...plotlyLayout(darkMode),
      showlegend: false,
      xaxis: { title: { text: 'Передбачений клас' }, type: 'category' },
      yaxis: { title: { text: 'Справжній клас' }, type: 'category', autorange: 'reversed' },
      annotations,
    }),
    [darkMode, annotations],
  )

  return (
    <Suspense fallback={<div className="h-full w-full animate-pulse rounded bg-gray-800" />}>
      <Plot
        data={data}
        layout={layout}
        config={plotlyConfig()}
        useResizeHandler
        style={{ width: '100%', height: '100%' }}
      />
    </Suspense>
  )
}
