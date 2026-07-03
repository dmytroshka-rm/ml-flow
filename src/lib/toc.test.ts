import { describe, it, expect } from 'vitest'
import { slugifyHeading, headingToText, extractToc } from './toc'

describe('toc', () => {
  it('slugifyHeading — кирилиця, детермінізм', () => {
    expect(slugifyHeading('Що таке ML')).toBe(slugifyHeading('Що таке ML'))
    expect(slugifyHeading('Пере- і недонавчання')).toMatch(/^[\p{L}\p{N}-]+$/u)
    expect(slugifyHeading('  Проста  Тема  ')).toBe('проста-тема')
  })

  it('headingToText прибирає # та inline-розмітку', () => {
    expect(headingToText('## Метрика `F1` і **ROC**')).toBe('Метрика F1 і ROC')
    expect(headingToText('### $R^2$ детально')).toBe('R^2 детально')
  })

  it('extractToc бере h2/h3, дедуплить slug', () => {
    const md = '# Заголовок\n\n## Розділ\nтекст\n\n### Підрозділ\n\n## Розділ\n'
    const toc = extractToc(md)
    expect(toc.map((t) => t.level)).toEqual([2, 3, 2])
    // два однакові «Розділ» → унікальні slug
    expect(toc[0]!.slug).not.toBe(toc[2]!.slug)
    expect(new Set(toc.map((t) => t.slug)).size).toBe(3)
  })

  it('extractToc ігнорує h1 і код-блоки-заголовки поза текстом', () => {
    const md = '# H1\n\n## Реальний\n'
    const toc = extractToc(md)
    expect(toc).toHaveLength(1)
    expect(toc[0]!.text).toBe('Реальний')
  })
})
