// Monta o contexto da Eva com o cliente DO USUÁRIO (RLS aplicado). Nada aqui usa a chave de serviço.
import { analyzePlan, computeTotals, estimateNeeds } from '../engine/nutrition.ts'
import type { Food, PlanMeal } from '../engine/types.ts'
import type { EvaContext, EvaRole, LabCtx, OverviewCtx, StudentCtx, TeacherCtx } from './types.ts'

// deno-lint-ignore no-explicit-any
type Db = any

const SEV: Record<string, string> = { mild: 'leve', moderate: 'moderada', severe: 'grave' }
const ANAM_KEYS = ['chief_complaint', 'history', 'family_history', 'medications', 'supplements', 'allergies', 'restrictions', 'preferences', 'aversions', 'intestinal', 'sleep', 'water', 'alcohol', 'smoking', 'physical_activity', 'food_recall', 'systolic_bp', 'diastolic_bp']
const num = (v: unknown) => (v == null ? null : Number(v))
const labOf = (l: Record<string, unknown>): LabCtx => ({ analyte: String(l.analyte), value: Number(l.value), unit: String(l.unit), ref_low: num(l.ref_low), ref_high: num(l.ref_high) })

export function screenOf(route: string) {
  if (/\/app\/dieta/.test(route)) return 'dieta'
  if (/\/app\/consulta/.test(route)) return 'consulta'
  if (/\/app\/evolucao/.test(route)) return 'evolucao'
  if (/\/app\/paciente$/.test(route)) return 'paciente'
  if (/\/app\/acompanhamento\//.test(route)) return 'acompanhamento'
  if (/\/app\/turmas\//.test(route)) return 'turma'
  if (/\/app\/pacientes/.test(route)) return 'pacientes'
  return 'inicio'
}

export async function detectRole(db: Db, uid: string): Promise<EvaRole> {
  const [i, c] = await Promise.all([
    db.from('institution_members').select('role').eq('user_id', uid).limit(1),
    db.from('class_members').select('role').eq('user_id', uid),
  ])
  if ((i.data?.length ?? 0) > 0 || (c.data ?? []).some((x: { role: string }) => x.role === 'teacher')) return 'teacher'
  return 'student'
}

async function foodsMap(db: Db, ids: number[]) {
  if (!ids.length) return new Map<number, Food>()
  const { data } = await db.from('foods').select('id,name,kcal,protein_g,carbs_g,fat_g,sat_fat_g,fiber_g,sodium_mg,iron_mg,calcium_mg,potassium_mg').in('id', ids)
  return new Map<number, Food>((data ?? []).map((f: Record<string, unknown>) => [Number(f.id), Object.fromEntries(Object.entries(f).map(([k, v]) => [k, k === 'name' ? v : num(v)])) as Food]))
}

export async function studentContext(db: Db, uid: string, route: string, draftMeals?: PlanMeal[]): Promise<StudentCtx> {
  const ctx: StudentCtx = { kind: 'student', screen: screenOf(route), className: null, totalMonths: 12, labMonths: [], patient: null, conditions: [], labs: [], simulation: null, evolutions: [], plan: null, draft: null, planWarnings: [], needs: null, consultationDraft: null }
  const { data: a } = await db.from('assignments').select('id, case_id, class_id, classes(name,total_months,lab_months)').eq('student_id', uid).eq('status', 'active').limit(1).maybeSingle()
  if (!a) return ctx
  ctx.className = a.classes?.name ?? null; ctx.totalMonths = a.classes?.total_months ?? 12; ctx.labMonths = a.classes?.lab_months ?? []
  const [k, cc, labs, sim] = await Promise.all([
    db.from('cases').select('*').eq('id', a.case_id).maybeSingle(),
    db.from('case_conditions').select('condition_code, custom_name, severity, condition_catalog(name)').eq('case_id', a.case_id),
    db.from('case_labs').select('analyte,value,unit,ref_low,ref_high').eq('case_id', a.case_id),
    db.from('simulations').select('id,current_month,status').eq('assignment_id', a.id).maybeSingle(),
  ])
  const c = k.data
  if (!c) return ctx
  const anam = Object.fromEntries(Object.entries(c.anamnesis ?? {}).filter(([key, v]) => ANAM_KEYS.includes(key) && v)) as Record<string, string>
  ctx.patient = { name: c.full_name, age: c.age, sex: c.sex, height_cm: num(c.height_cm), weight_kg: num(c.weight_kg), activity_level: c.activity_level, primary_goal: c.primary_goal, occupation: c.occupation, anamnesis: anam }
  ctx.conditions = (cc.data ?? []).map((x: { custom_name: string | null; severity: string; condition_catalog: { name: string } | null }) => ({ name: x.custom_name || x.condition_catalog?.name || '', severity: SEV[x.severity] ?? x.severity }))
  ctx.labs = (labs.data ?? []).map(labOf)
  if (!sim.data) return ctx
  ctx.simulation = { month: sim.data.current_month, status: sim.data.status }
  const [ev, plans, cons] = await Promise.all([
    db.from('monthly_evolutions').select('month,adherence_pct,weight_kg,labs,alerts,events,patient_report').eq('simulation_id', sim.data.id).order('month'),
    db.from('meal_plan_versions').select('version,meals,kcal_target').eq('simulation_id', sim.data.id).order('version', { ascending: false }).limit(1),
    db.from('consultations').select('assessment,strategies,justification,referral,status,month').eq('simulation_id', sim.data.id).eq('month', sim.data.current_month).maybeSingle(),
  ])
  ctx.evolutions = (ev.data ?? []).map((e: Record<string, unknown>) => ({ month: Number(e.month), adherence_pct: Number(e.adherence_pct), weight_kg: Number(e.weight_kg), labs: ((e.labs as Record<string, unknown>[]) ?? []).map(labOf), alerts: (e.alerts as { level: string; title: string }[]) ?? [], events: (e.events as { title: string }[]) ?? [], patient_report: String(e.patient_report ?? '') }))
  if (cons.data?.status === 'draft') ctx.consultationDraft = { assessment: cons.data.assessment, strategies: cons.data.strategies ?? [], justification: cons.data.justification, referral: !!cons.data.referral }
  const saved = plans.data?.[0]
  const meals: PlanMeal[] = [...(saved?.meals ?? []), ...(draftMeals ?? [])]
  const fm = await foodsMap(db, [...new Set(meals.flatMap((m) => m.items.map((i) => Number(i.food_id))))].slice(0, 300))
  const currentWeight = ctx.evolutions.at(-1)?.weight_kg ?? ctx.patient.weight_kg
  const profile = { sex: c.sex, age: c.age, height_cm: num(c.height_cm), weight_kg: currentWeight, activity_level: c.activity_level, primary_goal: c.primary_goal, anamnesis: c.anamnesis ?? {} }
  ctx.needs = estimateNeeds(profile)
  const conds = (cc.data ?? []).map((x: { condition_code: string; severity: 'mild' | 'moderate' | 'severe'; custom_name: string | null }) => ({ condition_code: x.condition_code, severity: x.severity, custom_name: x.custom_name }))
  const names = (ms: PlanMeal[]) => ms.flatMap((m) => m.items.map((i) => fm.get(Number(i.food_id))?.name ?? '')).filter(Boolean)
  if (saved) ctx.plan = { version: saved.version, totals: computeTotals(saved.meals, fm), foods: [...new Set(names(saved.meals))].slice(0, 40), kcal_target: saved.kcal_target }
  if (draftMeals?.length) ctx.draft = { totals: computeTotals(draftMeals, fm), foods: [...new Set(names(draftMeals))].slice(0, 40) }
  const target = draftMeals?.length ? draftMeals : saved?.meals
  if (target) ctx.planWarnings = analyzePlan(computeTotals(target, fm), profile, conds, names(target)).filter((w) => w.code !== 'empty')
  return ctx
}

export async function teacherContext(db: Db, uid: string, route: string): Promise<TeacherCtx> {
  const ctx: TeacherCtx = { kind: 'teacher', screen: screenOf(route), institution: null, classes: [], cases: { draft: 0, ready: 0, archived: 0, withoutScript: [] }, focus: null }
  const [inst, cls, cases] = await Promise.all([
    db.from('institution_members').select('institutions(name)').eq('user_id', uid).limit(1).maybeSingle(),
    db.from('class_members').select('classes(id,name,join_code)').eq('user_id', uid).eq('role', 'teacher'),
    db.from('cases').select('id,full_name,status,case_scripts(case_id)'),
  ])
  ctx.institution = inst.data?.institutions?.name ?? null
  for (const row of (cls.data ?? []).slice(0, 8)) {
    const k = row.classes
    const { data } = await db.rpc('class_overview', { p_class: k.id })
    ctx.classes.push({ name: k.name, join_code: k.join_code, students: (data ?? []).map((s: Record<string, unknown>) => ({ student_name: s.student_name, case_name: s.case_name, current_month: s.current_month, sim_status: s.sim_status, last_adherence: s.last_adherence, initial_weight: num(s.initial_weight), last_weight: num(s.last_weight), alerts_last: Number(s.alerts_last ?? 0), plan_versions: Number(s.plan_versions ?? 0), grade: num(s.grade) }) as OverviewCtx) })
  }
  for (const c of cases.data ?? []) {
    if (c.status in ctx.cases) (ctx.cases as unknown as Record<string, number>)[c.status]++
    const hasScript = Array.isArray(c.case_scripts) ? c.case_scripts.length > 0 : !!c.case_scripts
    if (!hasScript && c.status !== 'archived') ctx.cases.withoutScript.push(c.full_name)
  }
  const simId = route.match(/\/app\/acompanhamento\/([0-9a-f-]{36})/)?.[1]
  if (simId) {
    const { data: s } = await db.from('simulations').select('id,current_month,status,assignments(student_id,case_id,classes(total_months))').eq('id', simId).maybeSingle()
    if (s) {
      const asg = s.assignments
      const [st, pc, ev, pl, co, sc, evl] = await Promise.all([
        db.from('profiles').select('full_name').eq('id', asg.student_id).maybeSingle(),
        db.from('cases').select('full_name').eq('id', asg.case_id).maybeSingle(),
        db.from('monthly_evolutions').select('month,adherence_pct,weight_kg,alerts').eq('simulation_id', simId).order('month'),
        db.from('meal_plan_versions').select('version,month,totals,justification').eq('simulation_id', simId).order('version'),
        db.from('consultations').select('month,strategies,referral,justification,status').eq('simulation_id', simId).order('month'),
        db.from('case_scripts').select('adherence_profile,barriers,events,success_criteria').eq('case_id', asg.case_id).maybeSingle(),
        db.from('evaluations').select('id').eq('simulation_id', simId).maybeSingle(),
      ])
      ctx.focus = {
        type: 'simulation', student: st.data?.full_name ?? '', patient: pc.data?.full_name ?? '', month: s.current_month, status: s.status, totalMonths: asg.classes?.total_months ?? 12,
        evolutions: (ev.data ?? []).map((e: Record<string, unknown>) => ({ month: Number(e.month), adherence_pct: Number(e.adherence_pct), weight_kg: Number(e.weight_kg), alerts: (e.alerts as { level: string; title: string }[]) ?? [] })),
        plans: (pl.data ?? []).map((p: { version: number; month: number; totals: { kcal?: number }; justification: string }) => ({ version: p.version, month: p.month, kcal: Math.round(Number(p.totals?.kcal ?? 0)), justification: p.justification })),
        consultations: (co.data ?? []).filter((x: { status: string }) => x.status === 'submitted').map((x: { month: number; strategies: string[]; referral: boolean; justification: string | null }) => ({ month: x.month, strategies: x.strategies ?? [], referral: x.referral, justification: x.justification })),
        script: sc.data ? { adherence_profile: sc.data.adherence_profile, barriers: sc.data.barriers ?? [], events: (sc.data.events ?? []).map((e: { month: number; title: string }) => ({ month: e.month, title: e.title })), success_criteria: sc.data.success_criteria } : null,
        evaluated: !!evl.data,
      }
    }
  }
  return ctx
}

export async function buildContext(db: Db, uid: string, role: EvaRole, route: string, draftMeals?: PlanMeal[]): Promise<EvaContext> {
  if (role === 'teacher') return teacherContext(db, uid, route)
  if (role === 'student') return studentContext(db, uid, route, draftMeals)
  return { kind: 'patient', screen: screenOf(route) }
}
