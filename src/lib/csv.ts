// Повний RFC-4180 CSV-парсер + аналіз колонок + побудова числової матриці (Ф5).
// Кодування ознак — правильне: one-hot/ordinal (НЕ LabelEncoder для X); LabelEncode лише для цілі.

export const CSV_MAX_ROWS = 5000
export const CSV_MAX_COLS = 50
export const CSV_MAX_ENCODED = 500 // запобіжник розростання one-hot

export interface ParsedCsv {
  rows: string[][]
}

/** RFC-4180: лапки, екрановані "", коми й переноси всередині лапок, CRLF/LF, BOM. */
export function parseCsv(input: string): ParsedCsv {
  let text = input
  if (text.charCodeAt(0) === 0xfeff) text = text.slice(1) // strip BOM
  const rows: string[][] = []
  let row: string[] = []
  let field = ''
  let inQuotes = false
  let started = false // рядок має хоч якийсь контент
  const n = text.length
  let i = 0

  const endField = () => {
    row.push(field)
    field = ''
    started = true
  }
  const endRow = () => {
    row.push(field)
    rows.push(row)
    row = []
    field = ''
    started = false
  }

  while (i < n) {
    const c = text[i]!
    if (inQuotes) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          field += '"'
          i += 2
          continue
        }
        inQuotes = false
        i++
        continue
      }
      field += c
      i++
      continue
    }
    if (c === '"') {
      inQuotes = true
      started = true
      i++
      continue
    }
    if (c === ',') {
      endField()
      i++
      continue
    }
    if (c === '\r') {
      endRow()
      if (text[i + 1] === '\n') i += 2
      else i++
      continue
    }
    if (c === '\n') {
      endRow()
      i++
      continue
    }
    field += c
    started = true
    i++
  }
  if (inQuotes) throw new Error('Незакрита лапка в CSV.')
  if (field !== '' || row.length > 0 || started) endRow()

  // Прибрати повністю порожні рядки (наслідок хвостового переносу/порожніх ліній).
  const cleaned = rows.filter((r) => !(r.every((c) => c === '')))
  if (cleaned.length === 0) throw new Error('Файл порожній.')
  return { rows: cleaned }
}

/** Строге число: trim; порожнє → null; Number() (не parseFloat) + finite. */
export function parseNumberStrict(s: string): number | null {
  const t = s.trim()
  if (t === '') return null
  const n = Number(t)
  return Number.isFinite(n) ? n : null
}

export interface ColumnInfo {
  name: string
  index: number
  numeric: boolean // усі непорожні значення — числа
  hasEmpty: boolean
  uniqueCount: number
  sample: string[]
}

export interface CsvAnalysis {
  header: string[]
  dataRows: string[][]
  columns: ColumnInfo[]
  nRows: number
}

/** Аналіз: заголовок (або згенерований), тип кожної колонки. Кидає на невалідній формі. */
export function analyzeCsv(parsed: ParsedCsv, hasHeader: boolean): CsvAnalysis {
  const { rows } = parsed
  const width = rows[0]!.length
  for (let r = 0; r < rows.length; r++) {
    if (rows[r]!.length !== width) {
      throw new Error(`Рядок ${r + 1} має ${rows[r]!.length} колонок замість ${width}.`)
    }
  }
  if (width < 2) throw new Error('Потрібно щонайменше 2 колонки (ознака + ціль).')
  if (width > CSV_MAX_COLS) throw new Error(`Забагато колонок (${width} > ${CSV_MAX_COLS}).`)

  const header = hasHeader
    ? rows[0]!.map((h, i) => h.trim() || `col_${i + 1}`)
    : Array.from({ length: width }, (_, i) => `col_${i + 1}`)
  const dataRows = hasHeader ? rows.slice(1) : rows
  if (dataRows.length === 0) throw new Error('Немає рядків даних.')
  if (dataRows.length > CSV_MAX_ROWS) throw new Error(`Забагато рядків (${dataRows.length} > ${CSV_MAX_ROWS}).`)

  const columns: ColumnInfo[] = header.map((name, index) => {
    let numeric = true
    let hasEmpty = false
    const uniq = new Set<string>()
    const sample: string[] = []
    for (const row of dataRows) {
      const raw = row[index]!
      const t = raw.trim()
      if (t === '') {
        hasEmpty = true
        continue
      }
      if (parseNumberStrict(t) === null) numeric = false
      uniq.add(t)
      if (sample.length < 3) sample.push(t)
    }
    return { name, index, numeric, hasEmpty, uniqueCount: uniq.size, sample }
  })

  return { header, dataRows, columns, nRows: dataRows.length }
}

export type FeatureEncoding = 'numeric' | 'onehot' | 'ordinal' | 'ignored'

export interface CsvBuildConfig {
  targetIndex: number
  task: 'classification' | 'regression'
  encodings: Record<number, FeatureEncoding> // index → стратегія (крім target)
}

export interface CsvBuildResult {
  x: Float64Array
  y: Float64Array | Int32Array
  nRows: number
  nFeatures: number
  featureNames: string[]
  targetName: string
  targetClasses?: string[]
  warnings: string[]
}

function djb2(s: string): string {
  let h = 5381
  for (let i = 0; i < s.length; i++) h = (h * 33) ^ s.charCodeAt(i)
  return (h >>> 0).toString(36)
}

export function fingerprintCsv(text: string, config: CsvBuildConfig, hasHeader: boolean): string {
  return djb2(`${hasHeader ? 'h' : 'n'}|${config.targetIndex}|${config.task}|${JSON.stringify(config.encodings)}|${text.length}|${text.slice(0, 2000)}`)
}

/** Побудова числової матриці за конфігом. Кидає зрозумілі помилки (пропущені, кардинальність тощо). */
export function buildCsvDataset(analysis: CsvAnalysis, config: CsvBuildConfig): CsvBuildResult {
  const { dataRows, columns } = analysis
  const nRows = dataRows.length
  const warnings: string[] = []
  const targetCol = columns[config.targetIndex]
  if (!targetCol) throw new Error('Не обрано цільову колонку.')

  // ── Ціль ──────────────────────────────────────────────────────────────
  let y: Float64Array | Int32Array
  let targetClasses: string[] | undefined
  if (config.task === 'regression') {
    const arr = new Float64Array(nRows)
    for (let r = 0; r < nRows; r++) {
      const v = parseNumberStrict(dataRows[r]![config.targetIndex]!)
      if (v === null) throw new Error(`Ціль (регресія): рядок ${r + 1} — не число або порожньо.`)
      arr[r] = v
    }
    y = arr
  } else {
    const labels = dataRows.map((row) => row[config.targetIndex]!.trim())
    if (labels.some((l) => l === '')) throw new Error('Ціль класифікації має порожні значення.')
    const classes = Array.from(new Set(labels)).sort()
    if (classes.length < 2) throw new Error('Для класифікації потрібно ≥2 класи.')
    if (classes.length > Math.min(50, nRows)) throw new Error(`Забагато класів (${classes.length}).`)
    if (classes.length > 20) warnings.push(`Багато класів (${classes.length}) — метрики можуть бути нестабільні.`)
    const idx = new Map(classes.map((c, i) => [c, i]))
    const arr = new Int32Array(nRows)
    for (let r = 0; r < nRows; r++) arr[r] = idx.get(labels[r]!)!
    y = arr
    targetClasses = classes
  }

  // ── Ознаки ────────────────────────────────────────────────────────────
  const featureCols = columns.filter(
    (c) => c.index !== config.targetIndex && (config.encodings[c.index] ?? 'numeric') !== 'ignored',
  )
  if (featureCols.length === 0) throw new Error('Не обрано жодної ознаки.')

  // Побудова стовпців: numeric → 1; ordinal → 1; onehot → k.
  const featColumns: number[][] = [] // кожен елемент — стовпець довжини nRows
  const featureNames: string[] = []

  for (const col of featureCols) {
    const enc: FeatureEncoding = config.encodings[col.index] ?? (col.numeric ? 'numeric' : 'onehot')
    const cells = dataRows.map((row) => row[col.index]!.trim())

    if (enc === 'numeric') {
      const column = new Array<number>(nRows)
      for (let r = 0; r < nRows; r++) {
        const v = parseNumberStrict(cells[r]!)
        if (v === null) throw new Error(`Ознака «${col.name}»: рядок ${r + 1} — порожньо/не число (числова ознака).`)
        column[r] = v
      }
      featColumns.push(column)
      featureNames.push(col.name)
    } else if (enc === 'ordinal') {
      const cats = Array.from(new Set(cells.map((c) => c || '__missing__'))).sort()
      const map = new Map(cats.map((c, i) => [c, i]))
      featColumns.push(cells.map((c) => map.get(c || '__missing__')!))
      featureNames.push(col.name)
      warnings.push(`«${col.name}»: ordinal-кодування вводить штучний порядок категорій.`)
    } else {
      // one-hot
      const cats = Array.from(new Set(cells.map((c) => c || '__missing__'))).sort()
      if (cats.length > 20) throw new Error(`Ознака «${col.name}»: забагато категорій (${cats.length}) для one-hot.`)
      for (const cat of cats) {
        featColumns.push(cells.map((c) => ((c || '__missing__') === cat ? 1 : 0)))
        featureNames.push(`${col.name}=${cat}`)
      }
    }
  }

  const nFeatures = featColumns.length
  if (nFeatures > CSV_MAX_ENCODED) throw new Error(`Після кодування забагато ознак (${nFeatures}).`)

  // Row-major X.
  const x = new Float64Array(nRows * nFeatures)
  for (let r = 0; r < nRows; r++) {
    for (let f = 0; f < nFeatures; f++) x[r * nFeatures + f] = featColumns[f]![r]!
  }

  return {
    x,
    y,
    nRows,
    nFeatures,
    featureNames,
    targetName: targetCol.name,
    targetClasses,
    warnings,
  }
}
