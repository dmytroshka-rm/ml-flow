import { lazy, Suspense, useMemo } from 'react'
import type { Data, Layout } from 'plotly.js'
import type { RunResult } from '../registry/types'
import { plotlyLayout, plotlyConfig, classColor } from './theme'

const Plot = lazy(() => import('./LazyPlot'))

interface Props {
  result: RunResult
  darkMode: boolean
}

export function ProjectionPlot({ result, darkMode }: Props) {
  const { scene, sceneMeta } = result

  const data = useMemo<Data[]>(() => {
    const xs = Array.from(scene.xTrain)
    const ys = Array.from(scene.yTrainCoord)
    const labels = Array.from(scene.labelsTrain)

    // Без міток — один колір.
    if (sceneMeta.labelsSemantic === 'none' || labels.length === 0) {
      return [
        {
          type: 'scatter',
          mode: 'markers',
          x: xs,
          y: ys,
          marker: { symbol: 'circle', size: 6, color: classColor(0), opacity: 0.75 },
          name: 'Точки',
        },
      ]
    }

    // Неперервна ціль (swiss-roll) — градієнтна шкала.
    if (sceneMeta.labelsSemantic === 'continuous') {
      return [
        {
          type: 'scatter',
          mode: 'markers',
          x: xs,
          y: ys,
          marker: {
            symbol: 'circle',
            size: 6,
            color: labels,
            colorscale: 'Viridis',
            showscale: true,
            colorbar: { title: { text: 'ціль', side: 'right' }, thickness: 12 },
          },
          name: 'Точки',
        },
      ]
    }

    // Дискретні класи — окремий trace на клас (легенда).
    const classes = Array.from(new Set(labels)).sort((a, b) => a - b)
    return classes.map((c) => {
      const cx: number[] = []
      const cy: number[] = []
      for (let i = 0; i < labels.length; i++) {
        if (labels[i] === c) {
          cx.push(xs[i] as number)
          cy.push(ys[i] as number)
        }
      }
      return {
        type: 'scatter',
        mode: 'markers',
        x: cx,
        y: cy,
        marker: { symbol: 'circle', size: 6, color: classColor(c), opacity: 0.8 },
        name: `клас ${c}`,
      } as Data
    })
  }, [scene, sceneMeta])

  const layout = useMemo<Partial<Layout>>(
    () => ({
      ...plotlyLayout(darkMode),
      xaxis: { title: { text: scene.featureNames[0] }, zeroline: false },
      yaxis: { title: { text: scene.featureNames[1] }, zeroline: false },
      datarevision: result.runSeq,
    }),
    [darkMode, scene, result.runSeq],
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
