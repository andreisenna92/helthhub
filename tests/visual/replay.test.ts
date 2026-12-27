// Reproduz localmente a simulação E2E gravada no Supabase (mesma semente) para conferir que o motor é determinístico
// e gerar dados para as capturas de tela. Uso: FIXTURES=/caminho/fixtures.json npx vitest run tests/visual/replay.test.ts
import { readFileSync, writeFileSync } from 'node:fs'
import { test } from 'vitest'
import { simulateMonth } from '../../supabase/functions/_shared/engine/engine.ts'
import { computeTotals } from '../../supabase/functions/_shared/engine/nutrition.ts'
import type { Food, MonthResult, PlanMeal } from '../../supabase/functions/_shared/engine/types.ts'

test.skipIf(!process.env.FIXTURES)('replay', () => {
  const d = JSON.parse(readFileSync(process.env.FIXTURES!, 'utf8'))
  const foods = new Map<number, Food>(d.foods.map((f: Food) => [f.id, Object.fromEntries(Object.entries(f).map(([k, v]) => [k, typeof v === 'string' && k !== 'name' && k !== 'source' ? Number(v) : v]))]))
  const c = d.cases[0], s = d.scripts ?? d.case_scripts[0]
  const plan1: PlanMeal[] = d.meal_plan_versions[0].meals
  const plan2: PlanMeal[] = [{ name: 'Café da manhã', time: '07:00', items: [{ food_id: 182, grams: 120 }, { food_id: 410, grams: 80 }] }, { name: 'Almoço', time: '12:00', items: [{ food_id: 561, grams: 200 }, { food_id: 410, grams: 150 }] }, { name: 'Jantar', time: '19:00', items: [{ food_id: 561, grams: 150 }, { food_id: 410, grams: 120 }] }]
  let state = null
  const out: MonthResult[] = []
  for (let m = 0; m < 5; m++) {
    const meals = m >= 3 ? plan2 : plan1
    const strategies = m === 0 ? ['budget', 'meal_routine'] : m >= 3 ? ['budget', 'meal_routine', 'motivational'] : ['meal_routine']
    const r = simulateMonth({
      month: m, seed: d.simulations[0].seed, total_months: 12, lab_months: [0, 3, 6, 9, 12],
      profile: { sex: c.sex, age: c.age, height_cm: +c.height_cm, weight_kg: +c.weight_kg, waist_cm: +c.waist_cm, body_fat_pct: null, muscle_mass_kg: null, activity_level: c.activity_level, primary_goal: c.primary_goal, anamnesis: c.anamnesis },
      conditions: d.case_conditions.map((x: { condition_code: string; severity: 'moderate' }) => ({ condition_code: x.condition_code, severity: x.severity })),
      initialLabs: d.case_labs.map((l: { value: string }) => ({ ...l, value: +l.value })),
      script: { ...s, habitual_intake_factor: +s.habitual_intake_factor, response_factor: +s.response_factor, variability: +s.variability },
      consultation: { strategies, referral: false },
      plan: { version: m >= 3 ? 2 : 1, totals: computeTotals(meals, foods), meals, foodNames: meals.flatMap((x) => x.items.map((i) => foods.get(i.food_id)!.name)) },
      state,
    })
    state = r.state
    out.push(r)
    console.log(`mês ${r.month}: adesão ${r.adherence_pct}% peso ${r.weight_kg} exames ${r.labs.map((l) => `${l.analyte}=${l.value}`).join(', ')} alertas ${r.alerts.length}`)
  }
  writeFileSync(process.env.FIXTURES!.replace('.json', '.replay.json'), JSON.stringify({ out, plan2 }))
})
