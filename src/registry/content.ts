// Мапа Markdown-контенту. import.meta.glob збирає всі .md у білд-час.
// import: 'default' — без нього отримаємо module object, не string.

const algorithmContent = import.meta.glob('../content/algorithms/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

// params/<algoId>/<name>.md
const paramContent = import.meta.glob('../content/params/**/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

// metrics/<key>.md
const metricContent = import.meta.glob('../content/metrics/*.md', {
  query: '?raw',
  import: 'default',
  eager: true,
}) as Record<string, string>

export function hasAlgorithmContent(id: string): boolean {
  return Object.prototype.hasOwnProperty.call(
    algorithmContent,
    `../content/algorithms/${id}.md`,
  )
}

export function getAlgorithmContent(id: string): string | undefined {
  return algorithmContent[`../content/algorithms/${id}.md`]
}

export function hasParamContent(algoId: string, name: string): boolean {
  return Object.prototype.hasOwnProperty.call(
    paramContent,
    `../content/params/${algoId}/${name}.md`,
  )
}

export function getParamContent(algoId: string, name: string): string | undefined {
  return paramContent[`../content/params/${algoId}/${name}.md`]
}

export function getMetricContent(key: string): string | undefined {
  return metricContent[`../content/metrics/${key}.md`]
}
