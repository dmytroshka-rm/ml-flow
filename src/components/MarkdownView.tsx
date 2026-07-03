import { isValidElement, useRef, type ReactNode } from 'react'
import ReactMarkdown, { type Components } from 'react-markdown'
import remarkGfm from 'remark-gfm'
import remarkMath from 'remark-math'
import rehypeKatex from 'rehype-katex'
import { slugifyHeading, dedupeSlug } from '../lib/toc'

function nodeText(node: ReactNode): string {
  if (typeof node === 'string' || typeof node === 'number') return String(node)
  if (Array.isArray(node)) return node.map(nodeText).join('')
  if (isValidElement(node)) return nodeText((node.props as { children?: ReactNode }).children)
  return ''
}

// Спільний рендерер markdown+KaTeX для статей, тултіпів параметрів, метрик і концептів.
// withAnchors — id-slug на h2/h3 (для TOC у розділі «Навчання»).
export function MarkdownView({
  source,
  withAnchors = false,
}: {
  source: string
  withAnchors?: boolean
}) {
  // Лічильник дедупу slug у порядку появи (той самий алгоритм, що extractToc).
  const seen = useRef(new Map<string, number>())
  seen.current = new Map()

  const components: Components | undefined = withAnchors
    ? {
        h2: ({ children }) => (
          <h2 id={dedupeSlug(slugifyHeading(nodeText(children)), seen.current)}>{children}</h2>
        ),
        h3: ({ children }) => (
          <h3 id={dedupeSlug(slugifyHeading(nodeText(children)), seen.current)}>{children}</h3>
        ),
      }
    : undefined

  return (
    <div className="prose-mlflow text-sm leading-relaxed text-gray-300">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex]}
        components={components}
      >
        {source}
      </ReactMarkdown>
    </div>
  )
}
