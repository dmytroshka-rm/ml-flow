import { lazy, Suspense, useMemo } from 'react'
import type { Data, Layout } from 'plotly.js'
import type { RunResult } from '../registry/types'
import { plotlyLayout, plotlyConfig, classColor, MARKER_TRAIN, MARKER_TEST } from './theme'

const Plot = lazy(() => import('./LazyPlot'))

interface Props {
  result: RunResult
  darkMode: boolean
  probaView: boolean
}

function reshape(flat: ArrayLike<number>, nx: number, ny: number): number[][] {
  return Array.from({ length: ny }, (_, row) =>
    Array.from({ length: nx }, (_, col) => flat[row * nx + col] as number),
  )
}

export function DecisionBoundaryPlot({ result, darkMode, probaView }: Props) {
  const { decisionBoundary, probaSurface } = result.extras
  const { scene } = result

  const nClasses = useMemo(() => {
    let max = 0
    for (const v of scene.labelsTrain) max = Math.max(max, v)
    for (const v of scene.labelsTest) max = Math.max(max, v)
    return max + 1
  }, [scene])

  const showProba = probaView && !!probaSurface

  const data = useMemo<Data[]>(() => {
    const traces: Data[] = []

    if (showProba && probaSurface) {
      traces.push({
        type: 'contour',
        x: Array.from(probaSurface.xAxis),
        y: Array.from(probaSurface.yAxis),
        z: reshape(probaSurface.z, probaSurface.nx, probaSurface.ny),
        showscale: true,
        opacity: 0.55,
        colorscale: probaSurface.mode === 'p1' ? 'RdBu' : 'Viridis',
        reversescale: probaSurface.mode === 'p1',
        contours: { coloring: 'heatmap' },
        colorbar: {
          title: {
            text: probaSurface.mode === 'p1' ? 'P(клас 1)' : 'Впевненість',
            side: 'right',
          },
          thickness: 12,
        },
        hoverinfo: 'skip',
        name: 'proba',
      })
    } else if (decisionBoundary) {
      const stops: [number, string][] = []
      for (let i = 0; i < nClasses; i++) {
        stops.push([i / nClasses, classColor(i)])
        stops.push([(i + 1) / nClasses, classColor(i)])
      }
      traces.push({
        type: 'contour',
        x: Array.from(decisionBoundary.xAxis),
        y: Array.from(decisionBoundary.yAxis),
        z: reshape(decisionBoundary.z, decisionBoundary.nx, decisionBoundary.ny),
        showscale: false,
        opacity: 0.3,
        colorscale: stops,
        zmin: 0,
        zmax: Math.max(1, nClasses - 1),
        contours: { coloring: 'heatmap' },
        hoverinfo: 'skip',
        name: 'boundary',
      })
    }

    traces.push({
      type: 'scatter',
      mode: 'markers',
      x: Array.from(scene.xTrain),
      y: Array.from(scene.yTrainCoord),
      marker: {
        symbol: MARKER_TRAIN,
        size: 7,
        color: Array.from(scene.labelsTrain, (l) => classColor(l)),
        line: { color: darkMode ? '#0b1220' : '#fff', width: 0.5 },
      },
      name: 'Навчання',
    })

    traces.push({
      type: 'scatter',
      mode: 'markers',
      x: Array.from(scene.xTest),
      y: Array.from(scene.yTestCoord),
      marker: {
        symbol: MARKER_TEST,
        size: 9,
        color: Array.from(scene.labelsTest, (l) => classColor(l)),
        line: { color: darkMode ? '#e5e7eb' : '#111', width: 1 },
      },
      name: 'Тест',
    })

    // Помилкові передбачення — червоне обведення поверх тестових точок.
    const pred = Array.from(scene.predTest)
    const truth = Array.from(scene.labelsTest)
    const wx: number[] = []
    const wy: number[] = []
    const xTest = Array.from(scene.xTest)
    const yTest = Array.from(scene.yTestCoord)
    for (let i = 0; i < pred.length; i++) {
      if (pred[i] !== truth[i]) {
        wx.push(xTest[i] as number)
        wy.push(yTest[i] as number)
      }
    }
    if (wx.length) {
      traces.push({
        type: 'scatter',
        mode: 'markers',
        x: wx,
        y: wy,
        marker: {
          symbol: MARKER_TEST,
          size: 12,
          color: 'rgba(0,0,0,0)',
          line: { color: '#ef4444', width: 2 },
        },
        name: 'Помилка',
      })
    }

    return traces
  }, [showProba, probaSurface, decisionBoundary, scene, nClasses, darkMode])

  const layout = useMemo<Partial<Layout>>(
    () => ({
      ...plotlyLayout(darkMode),
      xaxis: { title: { text: scene.featureNames[0] }, zeroline: false },
      yaxis: { title: { text: scene.featureNames[1] }, zeroline: false },
      datarevision: result.runSeq, // #26 — Plotly перемальовує тільки коли змінився ран
    }),
    [darkMode, scene, result.runSeq],
  )

  const noBoundary = !decisionBoundary && !probaSurface

  return (
    <div className="relative h-full w-full">
      {noBoundary && (
        <div className="pointer-events-none absolute left-1/2 top-2 z-10 -translate-x-1/2 rounded bg-gray-800/80 px-3 py-1 text-xs text-gray-200">
          Межа рішень не показується: модель тренована на всіх ознаках (більше ніж 2)
        </div>
      )}
      <Suspense
        fallback={<div className="h-full w-full animate-pulse rounded bg-gray-800" />}
      >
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
