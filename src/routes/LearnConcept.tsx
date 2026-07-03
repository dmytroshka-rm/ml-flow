import { useMemo } from 'react'
import { useParams, Link, Navigate } from 'react-router-dom'
import { getConcept, getConceptContent } from '../registry'
import { MarkdownView } from '../components/MarkdownView'
import { extractToc } from '../lib/toc'

export default function LearnConcept() {
  const { conceptId } = useParams<{ conceptId: string }>()
  const concept = conceptId ? getConcept(conceptId) : undefined
  const content = conceptId ? getConceptContent(conceptId) : undefined

  const toc = useMemo(() => (content ? extractToc(content) : []), [content])

  if (!concept || !content) {
    return <Navigate to="/learn" replace />
  }

  return (
    <div className="mx-auto grid max-w-5xl grid-cols-1 gap-8 p-8 lg:grid-cols-[1fr_220px]">
      <div className="min-w-0">
        <Link to="/learn" className="text-sm text-blue-400 hover:text-blue-300">
          ← Усі концепти
        </Link>
        <div className="mt-4">
          <MarkdownView source={content} withAnchors />
        </div>
      </div>

      {toc.length > 0 && (
        <nav className="hidden lg:block">
          <div className="sticky top-6">
            <div className="text-xs uppercase tracking-wide text-gray-500">Зміст</div>
            <ul className="mt-2 flex flex-col gap-1.5 text-sm">
              {toc.map((t) => (
                <li key={t.slug} className={t.level === 3 ? 'pl-3' : ''}>
                  <a href={`#${t.slug}`} className="text-gray-400 hover:text-gray-200">
                    {t.text}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      )}
    </div>
  )
}
