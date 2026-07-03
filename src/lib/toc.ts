// Спільні хелпери TOC для розділу «Навчання» (Ф4). ЄДИНИЙ slugify — і парсер (extractToc),
// і рендер (MarkdownView override) використовують його, тож якорі збігаються.

export interface TocItem {
  level: 2 | 3
  text: string
  slug: string
}

function stripInline(s: string): string {
  return s
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1') // [текст](url) → текст
    .replace(/[`*_$]/g, '') // code/bold/italic/katex-маркери
    .replace(/\s+/g, ' ')
    .trim()
}

/** Текст заголовка з markdown-рядка (без ведучих #). */
export function headingToText(raw: string): string {
  return stripInline(raw.replace(/^#+\s*/, ''))
}

/** Стабільний slug (підтримує кирилицю через \p{L}). */
export function slugifyHeading(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\p{L}\p{N}]+/gu, '-')
    .replace(/^-+|-+$/g, '')
}

/** Робить slug унікальним у межах документа (лічильник у порядку появи). */
export function dedupeSlug(slug: string, seen: Map<string, number>): string {
  const n = seen.get(slug) ?? 0
  seen.set(slug, n + 1)
  return n === 0 ? slug || 'section' : `${slug || 'section'}-${n + 1}`
}

/** Витягує h2/h3 з markdown-джерела у порядку документа. */
export function extractToc(md: string): TocItem[] {
  const seen = new Map<string, number>()
  const out: TocItem[] = []
  for (const line of md.split('\n')) {
    const m = /^(#{2,3})\s+(.*)$/.exec(line.trim())
    if (!m) continue
    const level = (m[1]!.length === 2 ? 2 : 3) as 2 | 3
    const text = headingToText(m[2]!)
    if (!text) continue
    out.push({ level, text, slug: dedupeSlug(slugifyHeading(text), seen) })
  }
  return out
}
