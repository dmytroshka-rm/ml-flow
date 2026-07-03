import type { Layout, Config } from 'plotly.js'

// Кольоробезпечна якісна палітра (Carto "Safe") для класів. Індекс = мітка класу.
export const CLASS_COLORS = [
  '#88CCEE',
  '#CC6677',
  '#DDCC77',
  '#117733',
  '#332288',
  '#AA4499',
  '#44AA99',
  '#999933',
]

export function classColor(label: number): string {
  return CLASS_COLORS[label % CLASS_COLORS.length] ?? '#888'
}

// Маркери: train = коло, test = ромб (єдина конвенція для всіх viz).
export const MARKER_TRAIN = 'circle'
export const MARKER_TEST = 'diamond'

export function plotlyLayout(darkMode: boolean): Partial<Layout> {
  return {
    paper_bgcolor: darkMode ? '#0b1220' : '#ffffff',
    plot_bgcolor: darkMode ? '#0b1220' : '#ffffff',
    font: { color: darkMode ? '#e5e7eb' : '#111827', size: 12 },
    margin: { t: 16, r: 12, b: 44, l: 48 },
    showlegend: true,
    legend: { orientation: 'h', y: -0.18 },
  }
}

export function plotlyConfig(): Partial<Config> {
  return {
    displaylogo: false,
    responsive: true,
    modeBarButtonsToRemove: ['select2d', 'lasso2d', 'autoScale2d'],
    toImageButtonOptions: { format: 'png', filename: 'ml-flow' },
  }
}
