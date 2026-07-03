import { describe, it, expect } from 'vitest'
import { CONCEPTS, getConceptContent } from './concepts'
import { getPreset } from './presets'
import { ALGORITHMS } from './index'
import { extractToc } from '../lib/toc'

const PRESET_LINK = /\/playground\/([a-z0-9-]+)\?[^)\s]*preset=([a-z0-9-]+)/g

describe('концепти (Ф4)', () => {
  it('усі 10 концептів оголошено', () => {
    expect(CONCEPTS).toHaveLength(10)
  })

  it('кожен концепт має контент, ≥1 h2-якір і ≥1 ВАЛІДНИЙ пресет-лінк', () => {
    for (const c of CONCEPTS) {
      const md = getConceptContent(c.id)
      expect(md, c.id).toBeTruthy()

      // TOC-якорі
      expect(extractToc(md!).length, `${c.id}: TOC`).toBeGreaterThan(0)

      // ≥1 валідний preset-лінк (алгоритм існує, пресет існує і належить йому)
      const matches = [...md!.matchAll(PRESET_LINK)]
      const valid = matches.filter(([, algoId, presetId]) => {
        const preset = getPreset(presetId!)
        return (
          ALGORITHMS.some((a) => a.id === algoId) &&
          preset !== undefined &&
          preset.algorithmId === algoId
        )
      })
      expect(valid.length, `${c.id}: валідних пресет-лінків`).toBeGreaterThanOrEqual(1)
    }
  })
})
