import type { PresetSpec } from '../types'

export const tsnePresets: PresetSpec[] = [
  {
    id: 'tsne-digits',
    algorithmId: 'tsne',
    title: 'Десять купок цифр',
    story:
      'Зоряний кейс: t-SNE розкидає рукописні цифри на десять помітних згустків, зберігаючи локальні сусідства. Обчислення повільне — тисни «Тренувати».',
    state: {
      datasetId: 'digits',
      params: { perplexity: 30, max_iter: 1000 },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'projection',
    },
  },
  {
    id: 'tsne-perplexity-low',
    algorithmId: 'tsne',
    title: 'Мала перплексія — дрібні згустки',
    story:
      'Зменш перплексію до ~5: t-SNE зосереджується на найближчих сусідах і розбиває дані на багато дрібних грудок.',
    state: {
      datasetId: 'digits',
      params: { perplexity: 5, max_iter: 1000 },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'projection',
    },
  },
  {
    id: 'tsne-iris',
    algorithmId: 'tsne',
    title: 'Іриси розкладаються чисто',
    story:
      'На ірисах t-SNE відокремлює щетинистий вид від двох інших — видно локальну структуру навіть у 4-вимірних даних.',
    state: {
      datasetId: 'iris',
      params: { perplexity: 15, max_iter: 1000 },
      preprocessing: { scaler: 'standard' },
      activeVizTab: 'projection',
    },
  },
]
