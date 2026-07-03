import { lazy, Suspense, useMemo } from 'react'
import type { Data, Layout } from 'plotly.js'
import type { RunResult } from '../registry/types'
import { plotlyLayout, plotlyConfig, classColor } from './theme'

const Plot = lazy(() => import('./LazyPlot'))

interface Props {
  result: RunResult
  darkMode: boolean
}

function reshape(flat: ArrayLike<number>, nx: number, ny: number): number[][] {
  return Array.from({ length: ny }, (_, row) =>
    Array.from({ length: nx }, (_, col) => flat[row * nx + col] as number),
  )
}

export function ClusterPlot({ result, darkMode }: Props) {
  const { scene, extras } = result
  const { decisionBoundary, centroids } = extras

  const nClusters = useMemo(() => {
    let max = 0
    for (const v of scene.labelsTrain) max = Math.max(max, v)
    return max + 1
  }, [scene])

  const data = useMemo<Data[]>(() => {
    const traces: Data[] = []

    // Підкладка регіонів кластерів (KMeans/GMM мають predict; DBSCAN/Agglo — ні).
    if (decisionBoundary) {
      const stops: [number, string][] = []
      const n = Math.max(1, nClusters)
      for (let i = 0; i < n; i++) {
        stops.push([i / n, classColor(i)])
        stops.push([(i + 1) / n, classColor(i)])
      }
      traces.push({
        type: 'contour',
        x: Array.from(decisionBoundary.xAxis),
        y: Array.from(decisionBoundary.yAxis),
        z: reshape(decisionBoundary.z, decisionBoundary.nx, decisionBoundary.ny),
        showscale: false,
        opacity: 0.25,
        colorscale: stops,
        zmin: 0,
        zmax: Math.max(1, nClusters - 1),
        contours: { coloring: 'heatmap' },
        hoverinfo: 'skip',
        name: 'регіони',
      })
    }

    // Точки: не-шум фарбуємо за кластером, шум (-1) — сірі хрестики.
    const xs = Array.from(scene.xTrain)
    const ys = Array.from(scene.yTrainCoord)
    const labels = Array.from(scene.labelsTrain)
    const nx: number[] = []
    const ny: number[] = []
    const cx: number[] = []
    const cy: number[] = []
    const cc: string[] = []
    for (let i = 0; i < xs.length; i++) {
      if (labels[i] === -1) {
        nx.push(xs[i] as number)
        ny.push(ys[i] as number)
      } else {
        cx.push(xs[i] as number)
        cy.push(ys[i] as number)
        cc.push(classColor(labels[i] as number))
      }
    }

    traces.push({
      type: 'scatter',
      mode: 'markers',
      x: cx,
      y: cy,
      marker: {
        symbol: 'circle',
        size: 7,
        color: cc,
        line: { color: darkMode ? '#0b1220' : '#fff', width: 0.5 },
      },
      name: 'Кластери',
    })

    if (nx.length) {
      traces.push({
        type: 'scatter',
        mode: 'markers',
        x: nx,
        y: ny,
        marker: { symbol: 'x', size: 7, color: '#9ca3af' },
        name: 'Шум',
      })
    }

    if (centroids && centroids.x.length) {
      traces.push({
        type: 'scatter',
        mode: 'markers',
        x: Array.from(centroids.x),
        y: Array.from(centroids.y),
        marker: {
          symbol: 'star',
          size: 16,
          color: '#111827',
          line: { color: '#fff', width: 1.5 },
        },
        name: 'Центри',
      })
    }

    return traces
  }, [decisionBoundary, centroids, scene, nClusters, darkMode])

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
