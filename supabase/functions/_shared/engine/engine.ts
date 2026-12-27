// Motor de simulação clínica do Clinova.
// Regras explícitas e parâmetros definidos pelo professor; o acaso só entra como
// variação limitada (parâmetro `variability`), com semente fixa por simulação.
// Nada aqui é diagnóstico real: é um modelo didático para casos fictícios.

import { bmi, estimateNeeds, findConflicts, round } from './nutrition.ts'
import type { Lab, MonthInput, MonthResult, SimState } from './types.ts'

export const STRATEGIES: { code: string; label: string; resolves: string[] }[] = [
  { code: 'budget', label: 'Adaptar o plano ao orçamento (alimentos acessíveis e da estação)', resolves: ['financial'] },
  { code: 'simplify', label: 'Simplificar preparo e propor refeições rápidas', resolves: ['no_time'] },
  { code: 'meal_routine', label: 'Organizar horários e lembretes de refeições', resolves: ['skips_meals'] },
  { code: 'emotional_support', label: 'Trabalhar alimentação emocional e propor apoio psicológico', resolves: ['emotional_eating'] },
  { code: 'motivational', label: 'Metas pequenas e entrevista motivacional', resolves: ['resistance'] },
  { code: 'swaps', label: 'Substituições graduais de ultraprocessados', resolves: ['ultraprocessed'] },
  { code: 'activity', label: 'Orientar atividade física possível para a rotina', resolves: ['exercise_difficulty'] },
  { code: 'supplement_review', label: 'Revisar suplementos em uso e orientar dentro da competência', resolves: ['unguided_supplements'] },
  { code: 'substance_guidance', label: 'Orientar suspensão de produto inadequado e encaminhar ao médico', resolves: ['inappropriate_substances', 'substance_event'] },
]

export const BARRIERS: Record<string, { label: string; penalty: number }> = {
  financial: { label: 'Dificuldade financeira', penalty: 0.12 },
  emotional_eating: { label: 'Alimentação emocional', penalty: 0.08 },
  no_time: { label: 'Falta de tempo', penalty: 0.08 },
  resistance: { label: 'Resistência a mudanças', penalty: 0.07 },
  exercise_difficulty: { label: 'Dificuldade para praticar exercícios', penalty: 0.03 },
  skips_meals: { label: 'Esquece ou pula refeições', penalty: 0.05 },
  ultraprocessed: { label: 'Consumo excessivo de ultraprocessados', penalty: 0.05 },
  unguided_supplements: { label: 'Uso de suplementos sem orientação', penalty: 0.03 },
  inappropriate_substances: { label: 'Uso de substâncias inadequadas', penalty: 0.04 },
}

const BASE_ADHERENCE = { high: 0.85, moderate: 0.62, low: 0.38 }

/** Gerador pseudoaleatório determinístico (mulberry32). */
export function rng(seed: number) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let t = a
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

const clamp = (v: number, lo: number, hi: number) => Math.min(hi, Math.max(lo, v))
const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/** Classifica um exame pelo nome para saber como ele responde no modelo. Exames não reconhecidos ficam estáveis. */
export function labKind(analyte: string): string | null {
  const a = norm(analyte)
  if (/hemoglobina glicada|hba1c|a1c/.test(a)) return 'hba1c'
  if (/glicemia|glicose/.test(a)) return 'glucose'
  if (/\bldl\b/.test(a)) return 'ldl'
  if (/\bhdl\b/.test(a)) return 'hdl'
  if (/colesterol total/.test(a)) return 'tchol'
  if (/triglicer/.test(a)) return 'tg'
  if (/\btgo\b|\bast\b|aspartato/.test(a)) return 'ast'
  if (/\btgp\b|\balt\b|alanina/.test(a)) return 'alt'
  if (/\bggt\b|gama/.test(a)) return 'ggt'
  if (/ferritina/.test(a)) return 'ferritin'
  if (/^hemoglobina$|hemoglobina \(|^hb\b/.test(a)) return 'hb'
  if (/ureia/.test(a)) return 'urea'
  if (/insulina/.test(a)) return 'insulin'
  return null
}

function initialState(input: MonthInput): SimState {
  const labs: Record<string, Lab> = {}
  for (const l of input.initialLabs) labs[l.analyte] = { ...l }
  const anam = input.profile.anamnesis ?? {}
  const sbp = Number(anam.systolic_bp) || (input.conditions.some((c) => c.condition_code === 'hypertension') ? 148 : null)
  return {
    weight_kg: input.profile.weight_kg ?? 70,
    waist_cm: input.profile.waist_cm ?? null,
    body_fat_pct: input.profile.body_fat_pct ?? null,
    muscle_mass_kg: input.profile.muscle_mass_kg ?? null,
    systolic_bp: sbp || null,
    labs,
    substance_active: false,
    substance_unaddressed_months: 0,
    adaptation: 0,
    low_adherence_streak: 0,
    last_plan_version: null,
  }
}

const REPORTS = {
  high: ['Consegui seguir o plano quase todos os dias.', 'Foi uma semana boa: fiz praticamente todas as refeições como combinamos.', 'Estou me adaptando bem e já sinto diferença na disposição.'],
  moderate: ['Segui o plano na maior parte dos dias, mas escorreguei em alguns.', 'Durante a semana foi tranquilo; no fim de semana ficou difícil.', 'Fiz boa parte do que combinamos, mas não tudo.'],
  low: ['Acabei voltando a comer os mesmos alimentos de antes.', 'Fiquei desmotivado e parei de seguir o plano no meio do mês.', 'Não consegui seguir quase nada do que foi proposto.'],
  barrier: {
    financial: 'Não consegui comprar todos os alimentos recomendados.',
    no_time: 'Não consegui preparar as refeições durante a semana.',
    emotional_eating: 'Quando fico ansioso, acabo comendo sem perceber.',
    skips_meals: 'Esqueci várias refeições, principalmente o lanche.',
    resistance: 'Sinceramente, não sei se essas mudanças funcionam para mim.',
    ultraprocessed: 'Continuo comprando salgadinho e biscoito por praticidade.',
    exercise_difficulty: 'Não consegui encaixar nenhuma atividade física.',
    unguided_supplements: 'Comecei a tomar um suplemento que vi na internet.',
  } as Record<string, string>,
}

export function simulateMonth(input: MonthInput): MonthResult {
  const r = rng((input.seed ^ ((input.month + 1) * 2654435761)) >>> 0)
  const s: SimState = input.state ? structuredClone(input.state) : initialState(input)
  const rules: { rule: string; effect: string }[] = []
  const alerts: MonthResult['alerts'] = []
  const events: MonthResult['events'] = []
  const report: string[] = []
  const strat = new Set(input.consultation.strategies)
  const conds = input.conditions
  const has = (...c: string[]) => conds.some((x) => c.includes(x.condition_code))
  const nextMonth = input.month + 1
  const startWeight = s.weight_kg

  // 1) Necessidade energética com o peso atual
  const needs = estimateNeeds(input.profile, s.weight_kg)
  const planKcal = input.plan.totals.kcal
  const habitual = needs.tdee * input.script.habitual_intake_factor

  // 2) Adesão
  let a = BASE_ADHERENCE[input.script.adherence_profile]
  rules.push({ rule: `Perfil de adesão "${input.script.adherence_profile}"`, effect: `adesão base ${Math.round(a * 100)}%` })
  const ratio = planKcal / needs.tdee
  if (ratio < 0.65) { a -= 0.15; rules.push({ rule: 'Plano muito restritivo (< 65% do gasto)', effect: '-15 pontos de adesão' }) }
  else if (ratio < 0.75) { a -= 0.07; rules.push({ rule: 'Plano restritivo (< 75% do gasto)', effect: '-7 pontos' }) }

  const unresolved: string[] = []
  for (const b of input.script.barriers) {
    const def = BARRIERS[b]
    if (!def) continue
    const fixed = STRATEGIES.some((st) => st.resolves.includes(b) && strat.has(st.code)) ||
      (b === 'emotional_eating' && input.consultation.referral && /psic/.test(norm(input.consultation.referral_to ?? '')))
    const p = fixed ? def.penalty * 0.25 : def.penalty
    a -= p
    if (!fixed) unresolved.push(b)
    rules.push({ rule: `Barreira: ${def.label}${fixed ? ' (abordada na consulta)' : ''}`, effect: `-${Math.round(p * 100)} pontos` })
  }
  if (input.script.barriers.includes('no_time') && input.plan.totals.items > 30 && !strat.has('simplify')) {
    a -= 0.06; rules.push({ rule: 'Plano extenso para quem não tem tempo', effect: '-6 pontos' })
  }
  const conflicts = findConflicts(input.plan.foodNames, conds, input.profile.anamnesis ?? {})
  if (conflicts.some((c) => c.level === 'alert')) {
    a -= 0.1; rules.push({ rule: 'Plano com alimento incompatível com restrição/condição', effect: '-10 pontos e sintomas relatados' })
  }
  if (s.low_adherence_streak >= 1 && s.last_plan_version === input.plan.version) {
    a -= 0.05; rules.push({ rule: 'Baixa adesão anterior e plano não revisado', effect: '-5 pontos' })
  }
  if (s.low_adherence_streak === 0 && input.state && input.state.weight_kg !== (input.profile.weight_kg ?? 0)) {
    a += 0.03; rules.push({ rule: 'Motivação por resultados anteriores', effect: '+3 pontos' })
  }

  // 3) Eventos roteirizados pelo professor para este mês
  let intakeMod = 0
  for (const ev of input.script.events.filter((e) => e.month === nextMonth)) {
    events.push({ type: ev.type, title: ev.title })
    if (ev.report) report.push(ev.report)
    if (ev.type === 'financial') { a -= 0.15; rules.push({ rule: `Evento: ${ev.title}`, effect: '-15 pontos neste mês' }) }
    if (ev.type === 'motivation_drop') { a -= 0.2; rules.push({ rule: `Evento: ${ev.title}`, effect: '-20 pontos neste mês' }) }
    if (ev.type === 'holiday') { a -= 0.1; rules.push({ rule: `Evento: ${ev.title}`, effect: '-10 pontos neste mês' }) }
    if (ev.type === 'illness') { a -= 0.1; intakeMod -= 0.12; rules.push({ rule: `Evento: ${ev.title}`, effect: '-10 pontos e menor ingestão' }) }
    if (ev.type === 'substance') { s.substance_active = true; s.substance_unaddressed_months = 0; rules.push({ rule: `Evento: ${ev.title}`, effect: 'uso de produto inadequado iniciado' }) }
  }

  // 4) Produto/substância inadequada: resolve só se o estudante orientar e encaminhar
  let substanceLoss = 0
  if (s.substance_active && !events.some((e) => e.type === 'substance')) {
    if (strat.has('substance_guidance') && input.consultation.referral) {
      s.substance_active = false
      rules.push({ rule: 'Intercorrência abordada: orientação e encaminhamento médico', effect: 'uso suspenso, exames tendem a normalizar' })
      report.push('Parei de tomar aquele produto como você orientou e marquei a consulta com o médico.')
    } else {
      s.substance_unaddressed_months += 1
      substanceLoss = 0.8
      rules.push({ rule: 'Intercorrência não abordada', effect: `efeitos adversos (mês ${s.substance_unaddressed_months})` })
      report.push(s.substance_unaddressed_months > 1
        ? 'Continuo tomando o produto. Tenho sentido palpitações e dormido mal.'
        : 'Ainda estou usando aquele produto para emagrecer. Às vezes sinto o coração acelerado.')
      alerts.push({ level: 'alert', title: 'Possível efeito adverso de produto não orientado', detail: 'O paciente relata sintomas compatíveis com efeito adverso. Avalie, oriente dentro da sua competência e considere encaminhamento médico.' })
    }
  }

  a += (r() * 2 - 1) * input.script.variability
  a = clamp(a, 0.05, 0.97)
  s.low_adherence_streak = a < 0.45 ? s.low_adherence_streak + 1 : 0

  // 5) Balanço energético → peso
  const intake = (a * planKcal + (1 - a) * habitual) * (1 + intakeMod)
  const balance = intake - needs.tdee
  if (balance < -200) s.adaptation = Math.min(0.15, s.adaptation + 0.02)
  else s.adaptation = Math.max(0, s.adaptation - 0.03)
  let delta = (balance * 30.4) / 7700 * input.script.response_factor * (1 - s.adaptation)
  if (has('hypothyroidism') && delta < 0) { delta *= 0.85; rules.push({ rule: 'Hipotireoidismo', effect: 'resposta de perda de peso 15% menor' }) }
  delta -= substanceLoss
  const maxDelta = s.weight_kg * 0.04
  if (Math.abs(delta) > maxDelta) { rules.push({ rule: 'Limite de coerência', effect: 'variação de peso limitada a 4% ao mês' }); delta = Math.sign(delta) * maxDelta }
  s.weight_kg = round(s.weight_kg + delta, 1)

  // 6) Composição corporal e medidas
  const habitualPtn = 0.9 * startWeight
  const ptnKg = (a * input.plan.totals.protein_g + (1 - a) * habitualPtn) / startWeight
  const active = input.profile.activity_level !== 'sedentary' || strat.has('activity')
  if (s.body_fat_pct != null) {
    const fatMass = startWeight * s.body_fat_pct / 100
    const fatShare = delta < 0 ? (ptnKg >= 1.0 && active ? 0.8 : ptnKg >= 0.8 ? 0.68 : 0.55) : 0.75
    const newFat = Math.max(startWeight * 0.03, fatMass + delta * fatShare)
    s.body_fat_pct = round(clamp(newFat / s.weight_kg * 100, 3, 70), 1)
    if (s.muscle_mass_kg != null) {
      const leanChange = delta * (1 - fatShare) * 0.55
      s.muscle_mass_kg = round(s.muscle_mass_kg + leanChange + (active && ptnKg >= 1.2 && delta > -0.5 ? 0.15 : 0), 1)
      if (leanChange < -1.5) alerts.push({ level: 'attention', title: 'Perda importante de massa muscular', detail: 'Revise a oferta de proteína e a estratégia de atividade física.' })
    }
  }
  if (s.waist_cm != null) s.waist_cm = round(s.waist_cm + delta * 0.9, 1)

  // 7) Pressão arterial
  if (s.systolic_bp != null) {
    let bp = s.systolic_bp + delta * 0.8
    if (input.plan.totals.sodium_mg < 2000 && a > 0.6) bp -= 2
    else if (input.plan.totals.sodium_mg > 2300 || a < 0.4) bp += 1
    s.systolic_bp = Math.round(clamp(bp, 95, 200))
    if (s.systolic_bp >= 160) alerts.push({ level: 'alert', title: 'Pressão arterial elevada', detail: `PAS simulada de ${s.systolic_bp} mmHg. Considere encaminhamento médico.` })
  }

  // 8) Exames (só os definidos pelo professor; os demais não são inventados)
  const wPct = (s.weight_kg - startWeight) / startWeight * 100
  const initialWeight = input.profile.weight_kg ?? startWeight
  const cumW = (s.weight_kg - initialWeight) / initialWeight * 100
  const satPct = planKcal > 0 ? (input.plan.totals.sat_fat_g * 9) / planKcal * 100 : 10
  const fiberOk = input.plan.totals.fiber_g >= 25
  const reported = input.lab_months.includes(nextMonth)
  const outLabs: MonthResult['labs'] = []
  let glucoseNow: number | null = null
  for (const key of Object.keys(s.labs)) {
    const l = s.labs[key]
    const base = input.initialLabs.find((x) => x.analyte === key)?.value ?? l.value
    const kind = labKind(l.analyte)
    let v = l.value
    switch (kind) {
      case 'glucose': {
        // Alvo pela mudança total de peso e pela adesão; o exame se aproxima do alvo com atraso.
        const diab = has('diabetes_1', 'diabetes_2', 'insulin_resistance') ? 1 : 0.4
        const floor = has('diabetes_1', 'diabetes_2') ? 95 : 75
        const target = Math.max(floor, base * (1 + 0.018 * cumW * diab) * (1 + (0.55 - a) * 0.15 * diab) * (fiberOk && a > 0.6 ? 0.97 : 1))
        v = clamp(v + (target - v) * 0.4, 60, 450); glucoseNow = v
        if (v >= 250) alerts.push({ level: 'alert', title: 'Glicemia muito elevada', detail: 'Descontrole glicêmico simulado. Requer encaminhamento médico.' })
        break
      }
      case 'ldl': case 'tchol': {
        const target = Math.max(kind === 'ldl' ? 70 : 130, base * (1 + 0.008 * cumW + (satPct > 10 ? 0.06 * a : satPct < 7 ? -0.08 * a : 0)))
        v = clamp(v + (target - v) * 0.35, 50, 400); break
      }
      case 'tg': {
        const target = Math.max(60, base * (1 + 0.025 * cumW + (0.55 - a) * 0.2))
        v = clamp(v + (target - v) * 0.35, 35, 900); break
      }
      case 'hdl': {
        const target = base * (1 - 0.006 * cumW + (active ? 0.04 : 0))
        v = clamp(v + (target - v) * 0.3, 20, 100); break
      }
      case 'ast': case 'alt': case 'ggt':
        if (s.substance_active) v *= 1.35
        else v = v + (base - v) * 0.35 + (has('liver_changes') ? wPct * 0.01 * v : 0)
        v = clamp(v, 8, 600)
        if (s.substance_active && v > (l.ref_high ?? 40) * 2) alerts.push({ level: 'alert', title: 'Enzimas hepáticas em elevação', detail: 'Alteração laboratorial simulada associada ao produto em uso. Encaminhamento médico necessário.' })
        break
      case 'ferritin': case 'hb': {
        const ironOk = input.plan.totals.iron_mg >= (input.profile.sex === 'female' ? 18 : 8) && a > 0.6
        v *= ironOk ? (kind === 'hb' ? 1.012 : 1.04) : 1
        break
      }
      case 'urea':
        if (has('kidney_disease') && ptnKg > 1.0) { v *= 1.06; alerts.push({ level: 'attention', title: 'Ureia em elevação', detail: 'Oferta proteica acima do recomendado para doença renal no modelo.' }) }
        break
      case 'insulin': {
        const target = Math.max(4, base * (1 + 0.02 * cumW))
        v = clamp(v + (target - v) * 0.35, 2, 80); break
      }
      default:
        break
    }
    l.value = round(v, kind === 'hb' ? 1 : 0)
  }
  // HbA1c acompanha a glicemia com atraso (fórmula ADAG)
  for (const key of Object.keys(s.labs)) {
    const l = s.labs[key]
    if (labKind(l.analyte) === 'hba1c' && glucoseNow != null) {
      const target = (glucoseNow + 46.7) / 28.7
      const floorA1c = has('diabetes_1', 'diabetes_2') ? 5.9 : 4.8
      l.value = round(Math.max(floorA1c, l.value + (target - l.value) * 0.35), 1)
      if (l.value >= 10) alerts.push({ level: 'alert', title: 'Hemoglobina glicada muito elevada', detail: 'Requer avaliação médica.' })
    }
    if (reported) outLabs.push({ ...l, reported: true })
  }

  // 9) Alertas de peso e adesão
  const newBmi = bmi(s.weight_kg, input.profile.height_cm)
  if (wPct <= -3) alerts.push({ level: 'attention', title: 'Perda de peso rápida', detail: `${round(-wPct, 1)}% do peso em um mês.` })
  if (newBmi != null && newBmi < 18.5 && (input.profile.age ?? 30) >= 20) alerts.push({ level: 'alert', title: 'IMC abaixo de 18,5', detail: 'Risco de desnutrição no caso simulado.' })
  if (s.low_adherence_streak >= 2) alerts.push({ level: 'attention', title: 'Baixa adesão persistente', detail: 'Dois meses seguidos com adesão baixa. Investigue as causas e reformule a estratégia.' })

  // 10) Relato do paciente (frases determinísticas pela semente)
  const band = a >= 0.7 ? 'high' : a >= 0.45 ? 'moderate' : 'low'
  report.unshift(REPORTS[band][Math.floor(r() * REPORTS[band].length)])
  const shown = unresolved.filter((b) => REPORTS.barrier[b]).slice(0, 2)
  for (const b of shown) report.push(REPORTS.barrier[b])
  if (conflicts.some((c) => c.code === 'lactose')) report.push('Senti estufamento e desconforto depois de algumas refeições com leite.')
  if (conflicts.some((c) => c.code === 'gluten')) report.push('Tive dor abdominal e diarreia em alguns dias.')
  if (wPct < -1 && band !== 'low') report.push('Minhas roupas estão mais folgadas.')

  s.last_plan_version = input.plan.version
  return {
    month: nextMonth,
    adherence_pct: Math.round(a * 100),
    weight_kg: s.weight_kg,
    bmi: newBmi,
    waist_cm: s.waist_cm,
    body_fat_pct: s.body_fat_pct,
    muscle_mass_kg: s.muscle_mass_kg,
    systolic_bp: s.systolic_bp,
    labs: outLabs,
    patient_report: report.join(' '),
    events,
    alerts,
    trace: { rules, energy: { bmr: needs.bmr, tdee: needs.tdee, plan_kcal: round(planKcal, 0), habitual_kcal: round(habitual, 0), intake_kcal: round(intake, 0), balance_kcal: round(balance, 0), weight_change_kg: round(delta, 2) } },
    state: s,
  }
}
