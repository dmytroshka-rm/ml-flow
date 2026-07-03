import { useParams, Link, Navigate } from 'react-router-dom'
import { ALGORITHMS, getAlgorithmContent } from '../registry'
import { MarkdownView } from '../components/MarkdownView'

// Стаття про алгоритм. Legacy /learn/:algoId редіректить сюди (App.tsx).
export default function LearnArticle() {
  const { algoId } = useParams<{ algoId: string }>()

  if (!algoId || !ALGORITHMS.some((a) => a.id === algoId)) {
    return <Navigate to="/learn" replace />
  }

  const content = getAlgorithmContent(algoId)
  return (
    <div className="mx-auto max-w-3xl p-8">
      <Link to="/learn" className="text-sm text-blue-400 hover:text-blue-300">
        ← Усі статті
      </Link>
      <div className="mt-4">
        {content ? (
          <MarkdownView source={content} />
        ) : (
          <p className="text-gray-400">Статтю не знайдено.</p>
        )}
      </div>
      <Link
        to={`/playground/${algoId}`}
        className="mt-6 inline-block text-sm text-blue-400 hover:text-blue-300"
      >
        Відкрити в плейграунді →
      </Link>
    </div>
  )
}
