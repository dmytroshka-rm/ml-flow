import { lazy, Suspense, useMemo } from 'react'
import type { Data, Layout } from 'plotly.js'
import type { RunResult } from '../registry/types'
import { plotlyLayout, plotlyConfig, classColor } from './theme'

const Plot = lazy(() => import('./LazyPlot'))

interface Props {
  result: RunResult
  darkMode: boolean
}

export function SilhouettePlot({ result, darkMode }: Props) {
  const { scene, extras } = result
  const sil = extras.silhouette

  const data = useMemo<Data[]>(() => {
    if (!sil) return []
    const labels = Array.from(scene.labelsTrain)
    const values = Array.from(sil.values)

    // Групуємо за кластером (без шуму), сортуємо значення в кластері спадно, укладаємо смуги.
    const clusters = Array.from(new Set(labels.filter((l) => l !== -1))).sort((a, b) => a - b)
    const xs: number[] = []
    const ys: number[] = []
    const colors: string[] = []
    let pos = 0
    for (const c of clusters) {
      const vals: number[] = []
      for (let i = 0; i < labels.length; i++) {
        if (labels[i] === c && Number.isFinite(values[i])) vals.push(values[i] as number)
      }
      vals.sort((a, b) => b - a)
      for (const v of vals) {
        xs.push(v)
        ys.push(pos)
        colors.push(classColor(c))
        pos += 1
      }
      pos += 4 // проміжок між кластерами
    }

    return [
      {
        type: 'bar',
        orientation: 'h',
        x: xs,
        y: ys,
        marker: { color: colors },
        hovertemplate: 'силует %{x:.3f}<extra></extra>',
        showlegend: false,
      },
    ]
  }, [sil, scene])

  const layout = useMemo<Partial<Layout>>(
    () => ({
      ...plotlyLayout(darkMode),
      bargap: 0,
      showlegend: false,
      xaxis: { title: { text: 'Коефіцієнт силуету' }, range: [Math.min(-0.1, 0), 1] },
      yaxis: { showticklabels: false, title: { text: 'Точки за кластерами' } },
      shapes: sil
        ? [
            {
              type: 'line',
              x0: sil.avg,
              x1: sil.avg,
              yref: 'paper',
              y0: 0,
              y1: 1,
              line: { color: '#ef4444', width: 1.5, dash: 'dash' },
            },
          ]
        : [],
      annotations: sil
        ? [
            {
              x: sil.avg,
              yref: 'paper',
              y: 1,
              text: `середній ${sil.avg.toFixed(3)}`,
              showarrow: false,
              font: { color: '#ef4444', size: 11 },
              xanchor: 'left',
            },
          ]
        : [],
      datarevision: result.runSeq,
    }),
    [darkMode, sil, result.runSeq],
  )

  return (
    <div className="relative h-full w-full">
      <Suspense fallback={<div className="h-full w-full animate-pulse rounded bg-gray-800" />}>
        <Plot
          data={data}
          layout={layout}
          config={plotlyConfig()}
          useResizeHandler
          style={{ width: '100%', height: '100%' }}
        />
      </Suspense>
    </div>
  )
}
