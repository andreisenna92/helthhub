import type { MonthResult, PlanMeal, Totals, ScriptEvent } from '../../supabase/functions/_shared/engine/types.ts'

export type Role = 'teacher' | 'student'

export type Profile = { id: string; full_name: string; is_platform_admin: boolean }
export type ClassRow = {
  id: string; institution_id: string; name: string; term: string | null; join_code: string
  total_months: number; lab_months: number[]; created_at: string
}
export type Membership = { class_id: string; role: Role; classes: ClassRow }
export type InstitutionMembership = { institution_id: string; role: 'admin' | 'teacher'; institutions: { id: string; name: string } }

export type Avatar = {
  skin?: string; hair?: 'short' | 'long' | 'curly' | 'bun' | 'none' | 'covered'; hairColor?: string
  glasses?: boolean; top?: string; bg?: string; photo_path?: string | null
}

export type Anamnesis = Partial<Record<
  | 'chief_complaint' | 'history' | 'family_history' | 'medications' | 'supplements' | 'allergies' | 'restrictions'
  | 'preferences' | 'aversions' | 'intestinal' | 'sleep' | 'water' | 'alcohol' | 'smoking' | 'physical_activity'
  | 'food_recall' | 'systolic_bp' | 'diastolic_bp' | 'notes', string>>

export type CaseRow = {
  id: string; institution_id: string; class_id: string | null; created_by: string
  status: 'draft' | 'ready' | 'archived'; difficulty: 'basic' | 'intermediate' | 'advanced'
  full_name: string; age: number | null; sex: 'female' | 'male' | null; gender_note: string | null
  occupation: string | null; city: string | null; marital_status: string | null; work_routine: string | null
  socioeconomic: string | null; activity_level: 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active'
  eating_habits: string | null; avatar: Avatar
  height_cm: number | null; weight_kg: number | null; waist_cm: number | null; hip_cm: number | null
  arm_cm: number | null; abdominal_cm: number | null; body_fat_pct: number | null; muscle_mass_kg: number | null
  weight_history: { label: string; weight_kg: number }[]
  anamnesis: Anamnesis; primary_goal: string | null; secondary_goals: string[]; indicators: string[]
  created_at: string; updated_at: string
}
export type CaseCondition = { id?: string; case_id?: string; condition_code: string; custom_name: string | null; severity: 'mild' | 'moderate' | 'severe'; since: string | null; symptoms: string | null; notes: string | null; detail?: string | null }
export type CaseLab = { id?: string; case_id?: string; analyte: string; value: number; unit: string; ref_low: number | null; ref_high: number | null; ref_text: string | null; collected_label: string }
export type CaseScript = {
  case_id?: string; adherence_profile: 'high' | 'moderate' | 'low'; barriers: string[]
  habitual_intake_factor: number; response_factor: number; variability: number; events: ScriptEvent[]
  success_criteria: string | null; intervention_criteria: string | null; attention_points: string | null; teacher_notes: string | null
}
export type CatalogCondition = { code: string; category: string; name: string; sort: number; detail_label?: string | null; detail_options?: string[] | null }

export type Simulation = { id: string; assignment_id: string; current_month: number; status: 'active' | 'paused' | 'finished'; started_at: string; finished_at: string | null }
export type Assignment = { id: string; class_id: string; case_id: string; student_id: string; status: string; created_at: string }

export type Evolution = Omit<MonthResult, 'state' | 'trace'> & { id: string; simulation_id: string; created_at: string; trace: MonthResult['trace'] }
export type PlanVersion = { id: string; simulation_id: string; version: number; month: number; meals: PlanMeal[]; totals: Partial<Totals>; kcal_target: number | null; justification: string; created_at: string }
export type ConsultationRow = {
  id: string; simulation_id: string; month: number; status: 'draft' | 'submitted'; assessment: string | null; problems: string | null
  goals: string | null; strategies: string[]; referral: boolean; referral_to: string | null; incident_notes: string | null
  justification: string | null; plan_version_id: string | null; submitted_at: string | null
}
export type EvaluationRow = { id: string; simulation_id: string; teacher_id: string; scores: Record<string, number>; grade: number | null; strengths: string | null; improvements: string | null; feedback: string | null; updated_at: string }
export type CommentRow = { id: string; simulation_id: string; month: number | null; author_id: string; body: string; created_at: string; profiles?: { full_name: string } | null }
export type NotificationRow = { id: string; title: string; body: string | null; link: string | null; read_at: string | null; created_at: string }

export type OverviewRow = {
  student_id: string; student_name: string; assignment_id: string | null; case_id: string | null; case_name: string | null
  difficulty: string | null; simulation_id: string | null; current_month: number | null; sim_status: string | null
  last_adherence: number | null; initial_weight: number | null; last_weight: number | null; alerts_last: number
  plan_versions: number; grade: number | null; last_activity: string | null; joined_at: string
}

export const DIFFICULTY_LABEL = { basic: 'Básico', intermediate: 'Intermediário', advanced: 'Avançado' } as const
export const SEVERITY_LABEL = { mild: 'Leve', moderate: 'Moderada', severe: 'Grave' } as const
export const ACTIVITY_LABEL = { sedentary: 'Sedentário', light: 'Leve', moderate: 'Moderada', active: 'Ativa', very_active: 'Muito ativa' } as const
export const ADHERENCE_LABEL = { high: 'Alta', moderate: 'Moderada', low: 'Baixa' } as const
