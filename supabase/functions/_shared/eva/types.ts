// Contexto que a Eva recebe. É montado NO SERVIDOR com o cliente do próprio usuário,
// então o banco (RLS) decide o que entra: estudante nunca recebe o roteiro oculto do caso.
import type { Totals, Warning } from '../engine/types.ts'

export type EvaRole = 'student' | 'teacher' | 'patient'

export type LabCtx = { analyte: string; value: number; unit: string; ref_low: number | null; ref_high: number | null }

export type StudentCtx = {
  kind: 'student'
  screen: string
  className: string | null
  totalMonths: number
  labMonths: number[]
  patient: null | {
    name: string; age: number | null; sex: string | null; height_cm: number | null; weight_kg: number | null
    activity_level: string; primary_goal: string | null; occupation: string | null
    anamnesis: Record<string, string>
  }
  conditions: { name: string; severity: string }[]
  labs: LabCtx[]
  simulation: null | { month: number; status: string }
  evolutions: { month: number; adherence_pct: number; weight_kg: number; labs: LabCtx[]; alerts: { level: string; title: string }[]; events: { title: string }[]; patient_report: string }[]
  plan: null | { version: number; totals: Totals; foods: string[]; kcal_target: number | null }
  draft: null | { totals: Totals; foods: string[] }
  planWarnings: Warning[]
  needs: null | { bmr: number; tdee: number; target: number }
  consultationDraft: null | { assessment: string | null; strategies: string[]; justification: string | null; referral: boolean }
}

export type OverviewCtx = {
  student_name: string; case_name: string | null; current_month: number | null; sim_status: string | null
  last_adherence: number | null; initial_weight: number | null; last_weight: number | null; alerts_last: number
  plan_versions: number; grade: number | null
}

export type TeacherCtx = {
  kind: 'teacher'
  screen: string
  institution: string | null
  classes: { name: string; join_code: string; students: OverviewCtx[] }[]
  cases: { draft: number; ready: number; archived: number; withoutScript: string[] }
  focus: null | {
    type: 'simulation'
    student: string; patient: string; month: number; status: string; totalMonths: number
    evolutions: { month: number; adherence_pct: number; weight_kg: number; alerts: { level: string; title: string }[] }[]
    plans: { version: number; month: number; kcal: number; justification: string }[]
    consultations: { month: number; strategies: string[]; referral: boolean; justification: string | null }[]
    script: null | { adherence_profile: string; barriers: string[]; events: { month: number; title: string }[]; success_criteria: string | null }
    evaluated: boolean
  }
}

export type PatientCtx = { kind: 'patient'; screen: string }

export type EvaContext = StudentCtx | TeacherCtx | PatientCtx
