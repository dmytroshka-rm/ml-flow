import type { PresetSpec } from '../types'

const ds = { datasetId: 'moons', datasetParams: { n_samples: 300, noise: 0.2 } }

export const mlpClassifierPresets: PresetSpec[] = [
  {
    id: 'mlp-clf-small',
    algorithmId: 'mlp-classifier',
    title: 'Мала мережа',
    story: '4 нейрони в одному шарі — мережа заслабка, щоб вигнути межу під півмісяці.',
    state: { ...ds, params: { hidden_layer_1: 4, hidden_layer_2: 0, hidden_layer_3: 0 } },
  },
  {
    id: 'mlp-clf-balanced',
    algorithmId: 'mlp-classifier',
    title: 'Збалансовано',
    story: 'Один шар на 16 нейронів навчається плавної нелінійної межі; глянь на loss-криву.',
    state: { ...ds, params: { hidden_layer_1: 16, hidden_layer_2: 0, hidden_layer_3: 0 } },
  },
  {
    id: 'mlp-clf-wide',
    algorithmId: 'mlp-classifier',
    title: 'Широка мережа',
    story: 'Два шари по 100 нейронів на шумних даних — велика ємність тягне до перенавчання.',
    state: {
      datasetId: 'moons',
      datasetParams: { n_samples: 300, noise: 0.3 },
      params: { hidden_layer_1: 100, hidden_layer_2: 100, hidden_layer_3: 0, alpha: 1e-6 },
    },
  },
]
