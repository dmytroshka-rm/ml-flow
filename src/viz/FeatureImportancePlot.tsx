import { lazy, Suspense, useMemo } from 'react'
import type { Data, Layout } from 'plotly.js'
import type { FeatureImportance } from '../registry/types'
import { plotlyLayout, plotlyConfig } from './theme'

const Plot = lazy(() => import('./LazyPlot'))

export function FeatureImportancePlot({
  data: fi,
  darkMode,
}: {
  data: FeatureImportance
  darkMode: boolean
}) {
  const sorted = useMemo(() => {
    const pairs = fi.names.map((name, i) => ({ name, value: fi.values[i] ?? 0 }))
    pairs.sort((a, b) => a.value - b.value) // зростання → найважливіше зверху в горизонтальному барі
    return pairs
  }, [fi])

  const data = useMemo<Data[]>(
    () => [
      {
        type: 'bar',
        orientation: 'h',
        x: sorted.map((p) => p.value),
        y: sorted.map((p) => p.name),
        marker: { color: '#44AA99' },
      },
    ],
    [sorted],
  )

  const layout = useMemo<Partial<Layout>>(
    () => ({
      ...plotlyLayout(darkMode),
      showlegend: false,
      xaxis: { title: { text: 'Важливість' } },
      margin: { t: 16, r: 12, b: 44, l: 140 },
    }),
    [darkMode],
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
