import { useMemo, useState } from 'react'
import type { TreeNodeJson } from '../registry/types'
import { classColor } from './theme'

const NODE_W = 130
const NODE_H = 52
const GAP_X = 24
const GAP_Y = 40

interface Positioned {
  node: TreeNodeJson
  x: number
  y: number
}
interface Edge {
  x1: number
  y1: number
  x2: number
  y2: number
  label: string
}

// Розкладка: листки/обрізані вузли отримують послідовний x, внутрішні — середнє дітей.
function layout(root: TreeNodeJson): { nodes: Positioned[]; edges: Edge[]; cols: number; rows: number } {
  const nodes: Positioned[] = []
  const edges: Edge[] = []
  let leaf = 0
  let maxDepth = 0

  function place(node: TreeNodeJson, depth: number): number {
    maxDepth = Math.max(maxDepth, depth)
    const hasChildren = !!node.left && !!node.right && !node.truncated
    let col: number
    if (hasChildren) {
      const lc = place(node.left!, depth + 1)
      const rc = place(node.right!, depth + 1)
      col = (lc + rc) / 2
    } else {
      col = leaf++
    }
    const cx = col * (NODE_W + GAP_X) + NODE_W / 2
    const cy = depth * (NODE_H + GAP_Y) + NODE_H / 2
    nodes.push({ node, x: cx - NODE_W / 2, y: cy - NODE_H / 2 })
    if (hasChildren) {
      for (const [child, lbl] of [
        [node.left!, '≤'],
        [node.right!, '>'],
      ] as const) {
        const ccol = nodeCol(child)
        const ccx = ccol * (NODE_W + GAP_X) + NODE_W / 2
        const ccy = (depth + 1) * (NODE_H + GAP_Y) + NODE_H / 2
        edges.push({ x1: cx, y1: cy + NODE_H / 2, x2: ccx, y2: ccy - NODE_H / 2, label: lbl })
      }
    }
    return col
  }

  // допоміжне: колонка вже розміщеного вузла (шукаємо у nodes за посиланням)
  function nodeCol(n: TreeNodeJson): number {
    const p = nodes.find((pn) => pn.node === n)
    return p ? (p.x + NODE_W / 2) / (NODE_W + GAP_X) : 0
  }

  place(root, 0)
  return { nodes, edges, cols: leaf, rows: maxDepth + 1 }
}

export function TreeViewSvg({
  tree,
  classNames,
  darkMode,
}: {
  tree: TreeNodeJson
  classNames?: string[]
  darkMode: boolean
}) {
  const { nodes, edges, cols, rows } = useMemo(() => layout(tree), [tree])
  const [scale, setScale] = useState(1)

  const width = cols * (NODE_W + GAP_X)
  const height = rows * (NODE_H + GAP_Y)
  const edgeColor = darkMode ? '#4b5563' : '#9ca3af'
  const textColor = darkMode ? '#e5e7eb' : '#111827'

  return (
    <div className="flex h-full flex-col">
      <div className="mb-1 flex items-center gap-2 text-xs text-gray-400">
        <button className="rounded bg-gray-800 px-2 py-0.5" onClick={() => setScale((s) => Math.min(2, s + 0.15))}>
          +
        </button>
        <button className="rounded bg-gray-800 px-2 py-0.5" onClick={() => setScale((s) => Math.max(0.3, s - 0.15))}>
          −
        </button>
        <button className="rounded bg-gray-800 px-2 py-0.5" onClick={() => setScale(1)}>
          скинути
        </button>
        <span>прокрути для панорами</span>
      </div>
      <div className="min-h-0 flex-1 overflow-auto rounded border border-gray-800">
        <svg
          width={width * scale}
          height={height * scale}
          viewBox={`0 0 ${width} ${height}`}
          style={{ display: 'block' }}
        >
          {edges.map((e, i) => (
            <g key={i}>
              <line x1={e.x1} y1={e.y1} x2={e.x2} y2={e.y2} stroke={edgeColor} strokeWidth={1} />
              <text
                x={(e.x1 + e.x2) / 2}
                y={(e.y1 + e.y2) / 2}
                fill={textColor}
                fontSize={11}
                textAnchor="middle"
              >
                {e.label}
              </text>
            </g>
          ))}
          {nodes.map((p, i) => (
            <TreeNode key={i} p={p} classNames={classNames} textColor={textColor} />
          ))}
        </svg>
      </div>
    </div>
  )
}

function TreeNode({
  p,
  classNames,
  textColor,
}: {
  p: Positioned
  classNames?: string[]
  textColor: string
}) {
  const { node } = p
  const val = node.value
  const fill = val.kind === 'classification' ? classColor(val.predictedClass) : '#64748b'
  const isLeaf = !node.left && !node.right

  const leafLabel =
    val.kind === 'classification'
      ? classNames?.[val.predictedClass] ?? `клас ${val.predictedClass}`
      : `y = ${fmt(val.prediction)}`
  const title = node.feature ? `${clip(node.feature)} ${fmt(node.threshold)}` : leafLabel

  return (
    <g transform={`translate(${p.x},${p.y})`}>
      <rect
        width={NODE_W}
        height={NODE_H}
        rx={6}
        fill={fill}
        fillOpacity={isLeaf ? 0.75 : 0.25}
        stroke={fill}
        strokeWidth={1}
      />
      <text x={NODE_W / 2} y={20} fill={textColor} fontSize={12} textAnchor="middle" fontWeight={600}>
        {title}
      </text>
      <text x={NODE_W / 2} y={36} fill={textColor} fontSize={10} textAnchor="middle" opacity={0.8}>
        n = {node.samples}
        {val.kind === 'classification'
          ? ` · [${val.counts.map((c) => Math.round(c)).join(', ')}]`
          : ''}
      </text>
      {node.truncated && (
        <text x={NODE_W / 2} y={48} fill="#f59e0b" fontSize={9} textAnchor="middle">
          ✂ обрізано
        </text>
      )}
    </g>
  )
}

function fmt(n?: number): string {
  if (n === undefined) return ''
  return Number(n.toPrecision(3)).toString()
}
function clip(s: string): string {
  return s.length > 12 ? s.slice(0, 11) + '…' : s
}
