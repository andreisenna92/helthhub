import { describe, expect, it } from 'vitest'
import { simulateMonth } from './engine.ts'
import { analyzePlan, computeTotals, estimateNeeds } from './nutrition.ts'
import type { Condition, Food, MonthInput, MonthResult, Script, Totals } from './types.ts'

const foods = new Map<number, Food>([
  [1, { id: 1, name: 'Arroz, integral, cozido', kcal: 124, protein_g: 2.6, carbs_g: 25.8, fat_g: 1.0, sat_fat_g: 0.3, fiber_g: 2.7, sodium_mg: 1 }],
  [2, { id: 2, name: 'Feijão, carioca, cozido', kcal: 76, protein_g: 4.8, carbs_g: 13.6, fat_g: 0.5, sat_fat_g: 0.1, fiber_g: 8.5, sodium_mg: 2 }],
  [3, { id: 3, name: 'Frango, peito, sem pele, grelhado', kcal: 159, protein_g: 32, carbs_g: 0, fat_g: 2.5, sat_fat_g: 0.9, fiber_g: 0, sodium_mg: 50 }],
  [4, { id: 4, name: 'Banana, prata, crua', kcal: 98, protein_g: 1.3, carbs_g: 26, fat_g: 0.1, fiber_g: 2, sodium_mg: 0 }],
  [5, { id: 5, name: 'Leite, de vaca, integral', kcal: 61, protein_g: 3.2, carbs_g: 4.7, fat_g: 3.3, sat_fat_g: 1.9, fiber_g: 0, sodium_mg: 64 }],
  [6, { id: 6, name: 'Pão, trigo, francês', kcal: 300, protein_g: 8, carbs_g: 58.6, fat_g: 3.1, sat_fat_g: 0.9, fiber_g: 2.3, sodium_mg: 648 }],
  [7, { id: 7, name: 'Brócolis, cozido', kcal: 25, protein_g: 2.1, carbs_g: 4.4, fat_g: 0.5, fiber_g: 3.4, sodium_mg: 2 }],
])

const meals = [
  { name: 'Café da manhã', items: [{ food_id: 6, grams: 50 }, { food_id: 4, grams: 120 }] },
  { name: 'Almoço', items: [{ food_id: 1, grams: 150 }, { food_id: 2, grams: 160 }, { food_id: 3, grams: 140 }, { food_id: 7, grams: 150 }] },
  { name: 'Lanche', items: [{ food_id: 4, grams: 120 }] },
  { name: 'Jantar', items: [{ food_id: 1, grams: 150 }, { food_id: 2, grams: 160 }, { food_id: 3, grams: 140 }, { food_id: 7, grams: 150 }] },
]
const totals: Totals = computeTotals(meals, foods)
const foodNames = meals.flatMap((m) => m.items.map((i) => foods.get(i.food_id)!.name))

const diabetic: Condition[] = [{ condition_code: 'diabetes_2', severity: 'moderate' }, { condition_code: 'obesity_1', severity: 'moderate' }]
const labs = [
  { analyte: 'Glicemia de jejum', value: 160, unit: 'mg/dL', ref_low: 70, ref_high: 99 },
  { analyte: 'Hemoglobina glicada (HbA1c)', value: 8.2, unit: '%', ref_high: 5.6 },
  { analyte: 'TGO (AST)', value: 28, unit: 'U/L', ref_high: 40 },
  { analyte: 'Vitamina D', value: 22, unit: 'ng/mL', ref_low: 30 },
]

function script(p: Partial<Script> = {}): Script {
  return { adherence_profile: 'high', barriers: [], habitual_intake_factor: 1.15, response_factor: 1, variability: 0.05, events: [], ...p }
}

function base(p: Partial<MonthInput> = {}): MonthInput {
  return {
    month: 0, seed: 12345, total_months: 12, lab_months: [0, 3, 6, 9, 12],
    profile: { sex: 'female', age: 45, height_cm: 162, weight_kg: 86, waist_cm: 102, body_fat_pct: 40, muscle_mass_kg: 26, activity_level: 'light', primary_goal: 'Emagrecimento e controle glicêmico' },
    conditions: diabetic, initialLabs: labs, script: script(),
    consultation: { strategies: [], referral: false },
    plan: { version: 1, totals, meals, foodNames }, state: null, ...p,
  }
}

function run12(make: (m: number) => Partial<MonthInput>): MonthResult[] {
  const out: MonthResult[] = []
  let state = null
  for (let m = 0; m < 12; m++) {
    const r = simulateMonth(base({ month: m, state, ...make(m) }))
    out.push(r); state = r.state
  }
  return out
}

describe('nutrição', () => {
  it('calcula totais a partir dos gramas e dos valores por 100 g', () => {
    const t = computeTotals([{ name: 'x', items: [{ food_id: 3, grams: 200 }] }], foods)
    expect(t.kcal).toBe(318)
    expect(t.protein_g).toBe(64)
    expect(t.items).toBe(1)
  })
  it('estima TMB por Mifflin-St Jeor e meta de emagrecimento com déficit', () => {
    const n = estimateNeeds({ sex: 'female', age: 45, height_cm: 162, weight_kg: 86, activity_level: 'light', primary_goal: 'Emagrecimento' })
    expect(n.bmr).toBe(1487) // 860 + 1012,5 - 225 - 161 = 1486,5
    expect(n.target).toBe(Math.round(n.tdee - 500))
  })
  it('aponta plano abaixo da TMB, sódio em hipertenso e glúten em celíaco', () => {
    const tiny = computeTotals([{ name: 'x', items: [{ food_id: 6, grams: 200 }] }], foods)
    const w = analyzePlan(tiny, base().profile, [{ condition_code: 'hypertension', severity: 'moderate' }, { condition_code: 'celiac', severity: 'moderate' }], ['Pão, trigo, francês'])
    const codes = w.map((x) => x.code)
    expect(codes).toContain('below_bmr')
    expect(codes).toContain('gluten')
    expect(codes).not.toContain('sodium') // 1296 mg < 2000
  })
})

describe('motor de simulação', () => {
  it('é determinístico com a mesma semente', () => {
    expect(simulateMonth(base())).toEqual(simulateMonth(base()))
  })

  it('paciente aderente perde peso de forma gradual e melhora a glicemia', () => {
    const r = run12(() => ({}))
    const final = r[11]
    expect(final.weight_kg).toBeLessThan(86)
    expect(86 - final.weight_kg).toBeGreaterThan(3)
    for (let i = 1; i < 12; i++) expect(Math.abs(r[i].weight_kg - r[i - 1].weight_kg)).toBeLessThanOrEqual(r[i - 1].weight_kg * 0.04 + 0.01)
    const g12 = final.labs.find((l) => l.analyte === 'Glicemia de jejum')!.value
    expect(g12).toBeLessThan(160)
  })

  it('mesma dieta, paciente com baixa adesão: resultado pior', () => {
    const good = run12(() => ({}))[11]
    const bad = run12(() => ({ script: script({ adherence_profile: 'low', barriers: ['emotional_eating', 'resistance'] }) }))[11]
    expect(bad.weight_kg).toBeGreaterThan(good.weight_kg + 2)
    expect(bad.adherence_pct).toBeLessThan(good.adherence_pct)
  })

  it('mesma dieta em pacientes diferentes não gera resultados idênticos', () => {
    const a = simulateMonth(base())
    const b = simulateMonth(base({ seed: 999, profile: { ...base().profile, sex: 'male', age: 30, height_cm: 178, weight_kg: 95 } }))
    expect(a.weight_kg - 86).not.toBeCloseTo(b.weight_kg - 95, 1)
  })

  it('abordar a barreira financeira melhora a adesão', () => {
    const s = script({ adherence_profile: 'moderate', barriers: ['financial'] })
    const ignored = simulateMonth(base({ script: s }))
    const handled = simulateMonth(base({ script: s, consultation: { strategies: ['budget'], referral: false } }))
    expect(handled.adherence_pct).toBeGreaterThan(ignored.adherence_pct)
  })

  it('substância inadequada: sem conduta gera efeito adverso; com orientação e encaminhamento resolve', () => {
    const ev = script({ events: [{ month: 2, type: 'substance', title: 'Uso de emagrecedor irregular', report: 'Comprei um remédio para emagrecer pela internet.' }] })
    const ignored = run12(() => ({ script: ev }))
    expect(ignored[1].patient_report).toContain('remédio para emagrecer')
    expect(ignored[2].alerts.some((a) => a.title.includes('efeito adverso'))).toBe(true)
    const ast3 = ignored[2].state.labs['TGO (AST)'].value
    expect(ast3).toBeGreaterThan(28)

    const handled = run12((m) => ({ script: ev, consultation: m >= 2 ? { strategies: ['substance_guidance'], referral: true, referral_to: 'médico' } : { strategies: [], referral: false } }))
    expect(handled[2].alerts.some((a) => a.title.includes('efeito adverso'))).toBe(false)
    expect(handled[2].state.substance_active).toBe(false)
  })

  it('não inventa exames: só reporta os definidos pelo professor, e só nos meses de exame', () => {
    const r = run12(() => ({}))
    expect(r[0].labs).toHaveLength(0) // mês 1 não é mês de exame
    expect(r[2].labs.map((l) => l.analyte).sort()).toEqual(labs.map((l) => l.analyte).sort())
    expect(r[2].labs.find((l) => l.analyte === 'Vitamina D')!.value).toBe(22)
  })

  it('alimento incompatível gera sintoma no relato e reduz a adesão', () => {
    const lactose = [...diabetic, { condition_code: 'lactose_intolerance', severity: 'moderate' as const }]
    const withMilk = [...meals, { name: 'Ceia', items: [{ food_id: 5, grams: 200 }] }]
    const names = withMilk.flatMap((m) => m.items.map((i) => foods.get(i.food_id)!.name))
    const r = simulateMonth(base({ conditions: lactose, plan: { version: 1, meals: withMilk, totals: computeTotals(withMilk, foods), foodNames: names } }))
    const ok = simulateMonth(base({ conditions: lactose }))
    expect(r.patient_report).toContain('estufamento')
    expect(r.adherence_pct).toBeLessThan(ok.adherence_pct)
  })

  it('explica as regras aplicadas para o professor', () => {
    const r = simulateMonth(base())
    expect(r.trace.rules.length).toBeGreaterThan(0)
    expect(r.trace.energy.tdee).toBeGreaterThan(r.trace.energy.bmr)
  })
})
