import { describe, it, expect } from 'vitest'
import { ALGORITHMS, DATASETS, PRESETS } from './index'
import { hasAlgorithmContent, hasParamContent } from './content'
import { validateParamValue } from './validate'
import type { ParamSpec } from './types'

const KEBAB = /^[a-z0-9]+(-[a-z0-9]+)*$/

// Строгий контент: КОЖЕН параметр КОЖНОГО реалізованого алгоритму має реальний
// params/<algoId>/<name>.md (не OR-фолбек). Усі алгоритми в реєстрі вважаються готовими.
const STRICT_CONTENT_ALGOS = ALGORITHMS.map((a) => a.id)

function checkParam(param: ParamSpec, ctx: string, paramNames: Set<string>) {
  it(`${ctx}: непорожні name/label/short`, () => {
    expect(param.name.length).toBeGreaterThan(0)
    expect(param.label.length).toBeGreaterThan(0)
    expect(param.short.length).toBeGreaterThan(0)
  })

  if (param.kind === 'number' || param.kind === 'int') {
    // noneable-int може мати default=null (=None) — тоді діапазон не перевіряємо.
    if (!(param.kind === 'int' && param.default === null)) {
      it(`${ctx}: default у межах [min, max]`, () => {
        expect(param.default).toBeGreaterThanOrEqual(param.min)
        expect(param.default).toBeLessThanOrEqual(param.max)
      })
    }
  }

  if (param.kind === 'select') {
    it(`${ctx}: default серед options`, () => {
      expect(param.options.map((o) => o.value)).toContain(param.default)
    })
  }

  if (param.visibleWhen) {
    it(`${ctx}: visibleWhen.param існує`, () => {
      expect(paramNames.has(param.visibleWhen!.param)).toBe(true)
    })
  }
}

describe('registry: алгоритми', () => {
  const ids = ALGORITHMS.map((a) => a.id)

  it('id унікальні', () => {
    expect(new Set(ids).size).toBe(ids.length)
  })

  for (const algo of ALGORITHMS) {
    describe(`algorithm: ${algo.id}`, () => {
      it('id kebab-case', () => {
        expect(algo.id).toMatch(KEBAB)
      })

      it('title/titleEn/tagline непорожні', () => {
        expect(algo.title.length).toBeGreaterThan(0)
        expect(algo.titleEn.length).toBeGreaterThan(0)
        expect(algo.tagline.length).toBeGreaterThan(0)
      })

      it('sklearnClass у білому списку sklearn.*', () => {
        expect(algo.sklearnClass.startsWith('sklearn.')).toBe(true)
      })

      it('має файл контенту', () => {
        expect(hasAlgorithmContent(algo.id)).toBe(true)
      })

      it('усі presets існують у PRESETS', () => {
        expect(algo.presets.every((pid) => PRESETS.some((p) => p.id === pid))).toBe(true)
      })

      const paramNames = new Set(algo.params.map((p) => p.name))
      for (const param of algo.params) {
        checkParam(param, `param ${param.name}`, paramNames)

        if (STRICT_CONTENT_ALGOS.includes(algo.id)) {
          it(`param ${param.name}: має реальний контент params/${algo.id}/${param.name}.md`, () => {
            expect(hasParamContent(algo.id, param.name)).toBe(true)
          })
        }
      }
    })
  }
})

describe('registry: датасети', () => {
  const ids = DATASETS.map((d) => d.id)

  it('id унікальні', () => {
    expect(new Set(ids).size).toBe(ids.length)
  })

  for (const dataset of DATASETS) {
    describe(`dataset: ${dataset.id}`, () => {
      it('id kebab-case', () => {
        expect(dataset.id).toMatch(KEBAB)
      })

      if (dataset.generator) {
        const paramNames = new Set(dataset.generator.params.map((p) => p.name))
        for (const param of dataset.generator.params) {
          checkParam(param, `genParam ${param.name}`, paramNames)
        }

        it('generator.fixedParams не перетинається іменами з generator.params (#41)', () => {
          const fixed = Object.keys(dataset.generator!.fixedParams ?? {})
          for (const key of fixed) expect(paramNames.has(key)).toBe(false)
        })
      }
    })
  }
})

describe('registry: пресети', () => {
  const ids = PRESETS.map((p) => p.id)

  it('id унікальні', () => {
    expect(new Set(ids).size).toBe(ids.length)
  })

  for (const preset of PRESETS) {
    describe(`preset: ${preset.id}`, () => {
      const algo = ALGORITHMS.find((a) => a.id === preset.algorithmId)

      it('algorithmId існує в ALGORITHMS', () => {
        expect(algo).toBeDefined()
      })

      it('title/story непорожні', () => {
        expect(preset.title.length).toBeGreaterThan(0)
        expect(preset.story.length).toBeGreaterThan(0)
      })

      if (preset.state.datasetId !== undefined) {
        it('datasetId існує в DATASETS', () => {
          expect(DATASETS.some((d) => d.id === preset.state.datasetId)).toBe(true)
        })
      }

      if (algo) {
        const specByName = new Map(algo.params.map((p) => [p.name, p]))
        for (const [key, value] of Object.entries(preset.state.params ?? {})) {
          it(`param "${key}" існує в алгоритмі і значення валідне`, () => {
            const spec = specByName.get(key)
            expect(spec).toBeDefined()
            expect(validateParamValue(spec!, value)).toBeNull()
          })
        }
      }
    })
  }
})
