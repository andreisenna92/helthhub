import { describe, expect, it } from 'vitest'
import { EXCLUSIVE, RULES, generateCases } from './randomCases'
import type { CatalogCondition } from './types'

const codes = [...Object.keys(RULES), 'thinness', 'underweight', 'malnutrition', 'overweight', 'obesity_1', 'obesity_2', 'obesity_3', 'elderly', 'other']
const catalog: (CatalogCondition & { detail_options?: string[] | null })[] = codes.map((code, i) => ({
  code, name: code, sort: i, category: code.startsWith('cancer') || ['leukemia', 'lymphoma', 'myeloma', 'chemotherapy', 'radiotherapy', 'cancer_cachexia', 'mucositis', 'palliative_care'].includes(code) ? 'Oncologia' : 'Outras',
  detail_options: code === 'insulin_pump' ? ['Medtronic (MiniMed)', 'Roche (Accu-Chek)'] : null,
}))

describe('gerador de pacientes fictícios', () => {
  const many = generateCases(catalog, { count: 400, categories: null, complexity: 'complex', seed: 7 })

  it('gera a quantidade pedida e cobre o catálogo inteiro', () => {
    expect(many).toHaveLength(400)
    const used = new Set(many.flatMap((g) => g.conditions.map((c) => c.condition_code)))
    for (const c of Object.keys(RULES)) expect(used, c).toContain(c)
  })
  it('respeita sexo, idade, exclusões e dependências', () => {
    for (const g of many) {
      const cs = g.conditions.map((c) => c.condition_code)
      for (const c of cs) {
        const r = RULES[c]
        if (!r) continue
        if (r.sex) expect(g.case.sex, `${c} em ${g.case.sex}`).toBe(r.sex)
        if (r.minAge) expect(g.case.age!).toBeGreaterThanOrEqual(r.minAge)
        if (r.maxAge) expect(g.case.age!).toBeLessThanOrEqual(r.maxAge)
        for (const group of r.requires ?? []) expect(group.some((x) => cs.includes(x)), `${c} exige ${group}`).toBe(true)
      }
      for (const grp of EXCLUSIVE) expect(cs.filter((c) => grp.includes(c)).length, grp.join()).toBeLessThanOrEqual(1)
    }
  })
  it('bomba de insulina sempre com diabetes tipo 1 e fabricante informado', () => {
    const pumps = many.filter((g) => g.conditions.some((c) => c.condition_code === 'insulin_pump'))
    expect(pumps.length).toBeGreaterThan(0)
    for (const g of pumps) {
      expect(g.conditions.map((c) => c.condition_code)).toContain('diabetes_1')
      expect(g.conditions.find((c) => c.condition_code === 'insulin_pump')!.detail).toMatch(/Medtronic|Roche/)
    }
  })
  it('acamado tem atividade sedentária e IMC coerente com a classificação derivada', () => {
    for (const g of many) {
      const bmi = g.case.weight_kg! / (g.case.height_cm! / 100) ** 2
      const cs = g.conditions.map((c) => c.condition_code)
      if (cs.includes('bedridden')) expect(g.case.activity_level).toBe('sedentary')
      if (bmi >= 30 && bmi < 35) expect(cs).toContain('obesity_1')
      if (bmi >= 18.5 && bmi < 25) expect(cs.some((c) => /obesity|overweight|underweight|malnutrition/.test(c))).toBe(false)
    }
  })
  it('filtra por categoria e não inventa dosagens', () => {
    const onco = generateCases(catalog, { count: 30, categories: ['Oncologia'], complexity: 'simple', seed: 3 })
    for (const g of onco) expect(g.conditions.some((c) => catalog.find((k) => k.code === c.condition_code)!.category === 'Oncologia')).toBe(true)
    for (const g of many) expect(g.case.anamnesis.medications ?? '').not.toMatch(/\d+\s?(mg|ui|unidades|ml)\b/i)
  })
})
