// Короткий текст метрики для тултіпа бейджа: robust-очистка markdown/KaTeX (Ф4).
// Повний док лишається доступним кліком (TheoryPanel).

function clean(s: string): string {
  return s
    .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1') // [текст](url) → текст
    .replace(/`([^`]*)`/g, '$1') // inline code
    .replace(/\$\$?([^$]*)\$\$?/g, '$1') // $katex$ / $$katex$$ маркери
    .replace(/[*_]{1,3}/g, '') // жирний/курсив
    .replace(/\s+/g, ' ')
    .trim()
}

export function extractMetricShort(md: string, maxLen = 200): string {
  const withoutHeadings = md
    .split('\n')
    .filter((l) => !/^\s*#/.test(l))
    .join('\n')
  const firstPara =
    withoutHeadings
      .split(/\n\s*\n/)
      .map((s) => s.trim())
      .find(Boolean) ?? ''
  const out = clean(firstPara)
  return out.length > maxLen ? out.slice(0, maxLen).trimEnd() + '…' : out
}
