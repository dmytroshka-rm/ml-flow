import { useParams, Navigate } from 'react-router-dom'
import { ALGORITHMS } from '../registry'
import { PlaygroundPage } from '../features/playground/PlaygroundPage'

export default function Playground() {
  const { algoId } = useParams<{ algoId: string }>()

  // Невідомий алгоритм у URL → на дефолтний (total-guard роуту).
  if (!algoId || !ALGORITHMS.some((a) => a.id === algoId)) {
    return <Navigate to="/playground/logistic-regression" replace />
  }

  // key=algoId — гарантує повний ремоунт (і re-init стору) при зміні алгоритму.
  return <PlaygroundPage key={algoId} algoId={algoId} />
}
