import { create } from 'zustand'
import type { DatasetSpec } from '../registry/types'
import { registerRuntimeDataset } from '../registry'
import { engine } from '../engine/client'
import type { CsvBuildResult } from '../lib/csv'

export interface CsvDatasetMeta {
  id: string // = token ('csv:...')
  title: string
  fingerprint: string
  task: 'classification' | 'regression'
  nRows: number
  nFeatures: number
}

interface CsvStore {
  datasets: CsvDatasetMeta[]
  add: (built: CsvBuildResult, fileName: string, task: 'classification' | 'regression', fingerprint: string) => string
  tokenForFingerprint: (fp: string) => string | undefined
}

let counter = 0
const newToken = () => `csv:${Date.now().toString(36)}-${++counter}`

export const useCsvStore = create<CsvStore>((set, get) => ({
  datasets: [],

  add: (built, fileName, task, fingerprint) => {
    const existing = get().datasets.find((d) => d.fingerprint === fingerprint)
    if (existing) return existing.id // той самий файл+конфіг → переюз токена

    const token = newToken()
    const spec: DatasetSpec = {
      id: token,
      title: fileName,
      task: [task],
      kind: 'csv',
      description: `Завантажений CSV: ${built.nRows} рядків, ${built.nFeatures} ознак.`,
      nFeatures: built.nFeatures,
      maxSamples: 5000,
      labelsDiscrete: task === 'classification',
      csvToken: token,
      // Локалізовані імена ознак — для extras (coefficients/importance).
      featureNamesUk: built.featureNames,
    }
    registerRuntimeDataset(spec)
    engine.registerCsv({
      token,
      xBuffer: built.x.buffer as ArrayBuffer,
      nRows: built.nRows,
      nFeatures: built.nFeatures,
      yBuffer: built.y.buffer as ArrayBuffer,
      yDtype: task === 'classification' ? 'int32' : 'float64',
      task,
      featureNames: built.featureNames,
      targetName: built.targetName,
      targetClasses: built.targetClasses,
    })

    const meta: CsvDatasetMeta = {
      id: token,
      title: fileName,
      fingerprint,
      task,
      nRows: built.nRows,
      nFeatures: built.nFeatures,
    }
    set((s) => ({ datasets: [...s.datasets, meta] }))
    return token
  },

  tokenForFingerprint: (fp) => get().datasets.find((d) => d.fingerprint === fp)?.id,
}))
