// Cálculos nutricionais e verificação educacional do plano.
// Usado no construtor de dietas (tempo real) e no motor (servidor).
// As mensagens são apoio educacional: não substituem o julgamento clínico.

import type { ActivityLevel, CaseProfile, Condition, Food, PlanMeal, Totals, Warning } from './types.ts'

export const ACTIVITY_FACTOR: Record<ActivityLevel, number> = {
  sedentary: 1.2, light: 1.375, moderate: 1.55, active: 1.725, very_active: 1.9,
}

/** Número com vírgula decimal, para mensagens em português. */
const br = (n: number, d = 1) => round(n, d).toLocaleString("pt-BR")

export function round(n: number, d = 1) {
  const f = 10 ** d
  return Math.round(n * f) / f
}

export function computeTotals(meals: PlanMeal[], foods: Map<number, Food>): Totals {
  const t: Totals = { kcal: 0, protein_g: 0, carbs_g: 0, fat_g: 0, sat_fat_g: 0, fiber_g: 0, sodium_mg: 0, iron_mg: 0, calcium_mg: 0, potassium_mg: 0, meals: 0, items: 0 }
  for (const m of meals) {
    if (m.items.length) t.meals += 1
    for (const it of m.items) {
      const f = foods.get(it.food_id)
      if (!f || !(it.grams > 0)) continue
      const k = it.grams / 100
      t.items += 1
      t.kcal += (f.kcal ?? 0) * k
      t.protein_g += (f.protein_g ?? 0) * k
      t.carbs_g += (f.carbs_g ?? 0) * k
      t.fat_g += (f.fat_g ?? 0) * k
      t.sat_fat_g += (f.sat_fat_g ?? 0) * k
      t.fiber_g += (f.fiber_g ?? 0) * k
      t.sodium_mg += (f.sodium_mg ?? 0) * k
      t.iron_mg += (f.iron_mg ?? 0) * k
      t.calcium_mg += (f.calcium_mg ?? 0) * k
      t.potassium_mg += (f.potassium_mg ?? 0) * k
    }
  }
  for (const key of Object.keys(t) as (keyof Totals)[]) if (key !== 'meals' && key !== 'items') t[key] = round(t[key], 1)
  return t
}

export function itemNutrients(f: Food, grams: number) {
  const k = grams / 100
  return { kcal: round((f.kcal ?? 0) * k, 0), protein_g: round((f.protein_g ?? 0) * k), carbs_g: round((f.carbs_g ?? 0) * k), fat_g: round((f.fat_g ?? 0) * k) }
}

export function macroSplit(t: Totals) {
  const kcal = t.protein_g * 4 + t.carbs_g * 4 + t.fat_g * 9
  if (kcal <= 0) return { protein: 0, carbs: 0, fat: 0 }
  return { protein: round((t.protein_g * 4 / kcal) * 100, 0), carbs: round((t.carbs_g * 4 / kcal) * 100, 0), fat: round((t.fat_g * 9 / kcal) * 100, 0) }
}

/** TMB por Mifflin-St Jeor e gasto total pelo fator de atividade. */
export function estimateNeeds(p: CaseProfile, weightOverride?: number) {
  const w = weightOverride ?? p.weight_kg ?? 70
  const h = p.height_cm ?? 165
  const a = p.age ?? 35
  const bmr = 10 * w + 6.25 * h - 5 * a + (p.sex === 'male' ? 5 : -161)
  const tdee = bmr * ACTIVITY_FACTOR[p.activity_level ?? 'light']
  const goal = (p.primary_goal ?? '').toLowerCase()
  let target = tdee
  if (/emagre|perda de peso|redu[cç][aã]o de peso|perder peso/.test(goal)) target = Math.max(bmr, tdee - 500)
  else if (/ganho de (massa|peso)|hipertrofia|recupera[cç][aã]o de peso|desnutri/.test(goal)) target = tdee + 300
  return { bmr: round(bmr, 0), tdee: round(tdee, 0), target: round(target, 0) }
}

export function bmi(weight: number | null | undefined, heightCm: number | null | undefined) {
  if (!weight || !heightCm) return null
  return round(weight / (heightCm / 100) ** 2, 1)
}

const has = (conds: Condition[], ...codes: string[]) => conds.some((c) => codes.includes(c.condition_code))
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

const LACTOSE = /\b(leite|queijo|iogurte|requeijao|creme de leite|doce de leite|bebida lactea|coalhada|ricota|mussarela|muçarela)\b/
const GLUTEN = /\b(trigo|pao|macarrao|biscoito|bolacha|bolo|torrada|cevada|centeio|esfiha|pizza|coxinha|lasanha|farinha de rosca)\b/
const SUGARY = /\b(acucar|refrigerante|doce|bala|chocolate|goiabada|marmelada|pudim|sorvete|achocolatado|geleia|brigadeiro)\b/

export function findConflicts(foodNames: string[], conds: Condition[], anamnesis: Record<string, unknown> = {}): Warning[] {
  const out: Warning[] = []
  const names = foodNames.map((n) => ({ raw: n, n: norm(n) }))
  const pick = (re: RegExp) => [...new Set(names.filter((x) => re.test(x.n)).map((x) => x.raw))].slice(0, 3)
  if (has(conds, 'lactose_intolerance')) {
    const f = pick(LACTOSE)
    if (f.length) out.push({ level: 'alert', code: 'lactose', message: `O paciente tem intolerância à lactose e o plano inclui ${f.join(', ')}.` })
  }
  if (has(conds, 'celiac')) {
    const f = pick(GLUTEN)
    if (f.length) out.push({ level: 'alert', code: 'gluten', message: `O paciente tem doença celíaca e o plano inclui alimentos com glúten: ${f.join(', ')}.` })
  }
  if (has(conds, 'diabetes_1', 'diabetes_2', 'insulin_resistance')) {
    const f = pick(SUGARY)
    if (f.length) out.push({ level: 'attention', code: 'sugar', message: `Há alimentos ricos em açúcar (${f.join(', ')}) num paciente com alteração glicêmica. Confira se é intencional.` })
  }
  const allergyText = norm(String(anamnesis.allergies ?? ''))
  if (allergyText.trim()) {
    const terms = allergyText.split(/[,;/]| e /).map((s) => s.trim()).filter((s) => s.length >= 3)
    for (const term of terms) {
      const f = names.filter((x) => x.n.includes(term)).map((x) => x.raw)
      if (f.length) out.push({ level: 'alert', code: 'allergy', message: `Alergia registrada a "${term}": o plano inclui ${[...new Set(f)].slice(0, 3).join(', ')}.` })
    }
  }
  const restrictions = norm(String(anamnesis.restrictions ?? ''))
  if (/vegetarian|vegan/.test(restrictions)) {
    const f = pick(/\b(carne|frango|peixe|bacalhau|atum|sardinha|presunto|salsicha|linguica|bife|file|figado|camarao|porco|bovina|peru)\b/)
    if (f.length) out.push({ level: 'alert', code: 'diet_pattern', message: `O paciente relata alimentação vegetariana e o plano inclui ${f.join(', ')}.` })
  }
  return out
}

/** Verificação educacional do plano diante do caso. */
export function analyzePlan(t: Totals, profile: CaseProfile, conds: Condition[], foodNames: string[]): Warning[] {
  const w: Warning[] = []
  if (t.items === 0) return [{ level: 'info', code: 'empty', message: 'Adicione alimentos para ver a análise do plano.' }]
  const needs = estimateNeeds(profile)
  const weight = profile.weight_kg ?? 70
  if (t.kcal < needs.bmr) w.push({ level: 'alert', code: 'below_bmr', message: `O plano tem ${round(t.kcal, 0)} kcal, abaixo da taxa metabólica basal estimada (${needs.bmr} kcal). Planos assim costumam ter baixa adesão e risco de perda de massa magra.` })
  else if (t.kcal < needs.target * 0.8) w.push({ level: 'attention', code: 'kcal_low', message: `Energia ${round((1 - t.kcal / needs.target) * 100, 0)}% abaixo da meta estimada (${needs.target} kcal).` })
  else if (t.kcal > needs.target * 1.2) w.push({ level: 'attention', code: 'kcal_high', message: `Energia ${round((t.kcal / needs.target - 1) * 100, 0)}% acima da meta estimada (${needs.target} kcal).` })
  const ptnKg = t.protein_g / weight
  if (ptnKg < 0.8) w.push({ level: 'attention', code: 'protein_low', message: `Proteína de ${br(ptnKg, 2)} g/kg, abaixo de 0,8 g/kg.` })
  if (has(conds, 'kidney_disease') && ptnKg > 1.0) w.push({ level: 'alert', code: 'protein_kidney', message: `Paciente com doença renal e proteína de ${br(ptnKg, 2)} g/kg. Revise a oferta proteica.` })
  else if (ptnKg > 2.2) w.push({ level: 'attention', code: 'protein_high', message: `Proteína muito alta (${br(ptnKg, 2)} g/kg).` })
  const split = macroSplit(t)
  if (split.carbs < 45 || split.carbs > 65) w.push({ level: 'info', code: 'carbs_range', message: `Carboidratos em ${split.carbs}% da energia (faixa usual: 45–65%).` })
  if (split.fat < 20 || split.fat > 35) w.push({ level: 'info', code: 'fat_range', message: `Gorduras em ${split.fat}% da energia (faixa usual: 20–35%).` })
  if (t.fiber_g < 25) w.push({ level: has(conds, 'diabetes_2', 'dyslipidemia', 'ibs') ? 'attention' : 'info', code: 'fiber_low', message: `Fibras: ${round(t.fiber_g, 0)} g. A recomendação usual para adultos é de pelo menos 25 g por dia.` })
  const satPct = t.kcal > 0 ? (t.sat_fat_g * 9) / t.kcal * 100 : 0
  if (satPct > 10) w.push({ level: has(conds, 'dyslipidemia', 'cardiovascular_event_history', 'metabolic_syndrome') ? 'alert' : 'attention', code: 'satfat', message: `Gordura saturada em ${round(satPct, 0)}% da energia (meta usual: abaixo de 10%).` })
  if (has(conds, 'hypertension') && t.sodium_mg > 2000) w.push({ level: 'alert', code: 'sodium', message: `Paciente hipertenso com ${round(t.sodium_mg, 0)} mg de sódio nos alimentos do plano (sem contar o sal de preparo).` })
  if (has(conds, 'anemia') && t.iron_mg < (profile.sex === 'female' ? 18 : 8)) w.push({ level: 'attention', code: 'iron', message: `Paciente com anemia e ${br(t.iron_mg, 1)} mg de ferro no plano.` })
  if (t.meals < 3) w.push({ level: 'attention', code: 'few_meals', message: `O plano tem ${t.meals} refeição(ões) com alimentos. Confira a distribuição ao longo do dia.` })
  return [...findConflicts(foodNames, conds, profile.anamnesis ?? {}), ...w]
}
