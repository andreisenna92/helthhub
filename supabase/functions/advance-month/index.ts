// Edge Function: finaliza o mês da simulação.
// Valida o estudante, recalcula o plano no servidor (não confia nos totais do navegador),
// roda o motor e grava o resultado numa única transação (apply_month_result).
import { createClient } from 'npm:@supabase/supabase-js@2'
import { simulateMonth } from '../_shared/engine/engine.ts'
import { computeTotals } from '../_shared/engine/nutrition.ts'
import type { Food, MonthInput, PlanMeal } from '../_shared/engine/types.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Método não permitido' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const anon = Deno.env.get('SUPABASE_ANON_KEY')!
  const service = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const authHeader = req.headers.get('Authorization') ?? ''

  const userClient = createClient(url, anon, { global: { headers: { Authorization: authHeader } } })
  const { data: userData, error: userError } = await userClient.auth.getUser()
  if (userError || !userData.user) return json({ error: 'Sessão inválida. Entre novamente.' }, 401)
  const userId = userData.user.id

  let simulationId: string
  try {
    simulationId = (await req.json()).simulation_id
    if (!/^[0-9a-f-]{36}$/i.test(simulationId)) throw new Error()
  } catch {
    return json({ error: 'Simulação inválida' }, 400)
  }

  const admin = createClient(url, service, { auth: { persistSession: false } })
  const { data: ctx, error: ctxError } = await admin.rpc('engine_context', { p_sim: simulationId })
  if (ctxError || !ctx) return json({ error: 'Simulação não encontrada' }, 404)
  if (ctx.assignment.student_id !== userId) return json({ error: 'Esta simulação não é sua' }, 403)
  if (ctx.simulation.status !== 'active') return json({ error: 'A simulação está pausada ou encerrada' }, 409)
  if (!ctx.plan) return json({ error: 'Crie e salve um plano alimentar antes de finalizar o mês' }, 422)
  if (!ctx.consultation || ctx.consultation.status !== 'draft') return json({ error: 'Registre a consulta deste mês antes de finalizar' }, 422)
  if (!ctx.script) return json({ error: 'Caso sem roteiro configurado pelo professor' }, 422)

  const meals: PlanMeal[] = ctx.plan.meals ?? []
  const ids = [...new Set(meals.flatMap((m) => m.items.map((i) => i.food_id)))]
  const { data: foodRows } = await admin.from('foods')
    .select('id,name,kcal,protein_g,carbs_g,fat_g,sat_fat_g,fiber_g,sodium_mg,iron_mg,calcium_mg,potassium_mg').in('id', ids.length ? ids : [0])
  const foods = new Map<number, Food>((foodRows ?? []).map((f: Food) => [f.id, f]))
  const totals = computeTotals(meals, foods)
  const c = ctx.case

  const input: MonthInput = {
    month: ctx.simulation.current_month,
    seed: ctx.simulation.seed,
    total_months: ctx.class.total_months,
    lab_months: ctx.class.lab_months,
    profile: {
      sex: c.sex, age: c.age, height_cm: Number(c.height_cm), weight_kg: Number(c.weight_kg),
      waist_cm: c.waist_cm != null ? Number(c.waist_cm) : null,
      body_fat_pct: c.body_fat_pct != null ? Number(c.body_fat_pct) : null,
      muscle_mass_kg: c.muscle_mass_kg != null ? Number(c.muscle_mass_kg) : null,
      activity_level: c.activity_level, primary_goal: c.primary_goal, anamnesis: c.anamnesis ?? {},
    },
    conditions: ctx.conditions,
    initialLabs: (ctx.labs ?? []).map((l: Record<string, unknown>) => ({ ...l, value: Number(l.value) })),
    script: {
      adherence_profile: ctx.script.adherence_profile, barriers: ctx.script.barriers ?? [],
      habitual_intake_factor: Number(ctx.script.habitual_intake_factor), response_factor: Number(ctx.script.response_factor),
      variability: Number(ctx.script.variability), events: ctx.script.events ?? [],
    },
    consultation: { strategies: ctx.consultation.strategies ?? [], referral: !!ctx.consultation.referral, referral_to: ctx.consultation.referral_to },
    plan: { version: ctx.plan.version, totals, meals, foodNames: meals.flatMap((m) => m.items.map((i) => foods.get(i.food_id)?.name ?? '')) },
    state: ctx.simulation.state && Object.keys(ctx.simulation.state).length ? ctx.simulation.state : null,
  }

  const result = simulateMonth(input)
  const { error: applyError } = await admin.rpc('apply_month_result', { p_sim: simulationId, p_student: userId, p_result: result })
  if (applyError) return json({ error: applyError.message }, 422)

  return json({ month: result.month, adherence_pct: result.adherence_pct, weight_kg: result.weight_kg, alerts: result.alerts })
})
