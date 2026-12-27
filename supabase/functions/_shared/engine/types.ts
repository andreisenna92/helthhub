// Tipos compartilhados entre o motor (Edge Function) e o app.

export type Sex = 'female' | 'male'
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'very_active'

export type Food = {
  id: number
  name: string
  kcal: number | null
  protein_g: number | null
  carbs_g: number | null
  fat_g: number | null
  sat_fat_g?: number | null
  fiber_g?: number | null
  sodium_mg?: number | null
  iron_mg?: number | null
  calcium_mg?: number | null
  potassium_mg?: number | null
}

export type PlanItem = { food_id: number; grams: number }
export type PlanMeal = { name: string; time?: string; items: PlanItem[] }

export type Totals = {
  kcal: number; protein_g: number; carbs_g: number; fat_g: number; sat_fat_g: number
  fiber_g: number; sodium_mg: number; iron_mg: number; calcium_mg: number; potassium_mg: number
  meals: number; items: number
}

export type CaseProfile = {
  sex: Sex | null
  age: number | null
  height_cm: number | null
  weight_kg: number | null
  waist_cm?: number | null
  body_fat_pct?: number | null
  muscle_mass_kg?: number | null
  activity_level: ActivityLevel
  primary_goal?: string | null
  anamnesis?: Record<string, unknown>
}

export type Condition = { condition_code: string; severity: 'mild' | 'moderate' | 'severe'; custom_name?: string | null }

export type Lab = { analyte: string; value: number; unit: string; ref_low?: number | null; ref_high?: number | null; ref_text?: string | null }

export type ScriptEvent = { month: number; type: 'substance' | 'financial' | 'motivation_drop' | 'holiday' | 'illness' | 'custom'; title: string; report?: string }

export type Script = {
  adherence_profile: 'high' | 'moderate' | 'low'
  barriers: string[]
  habitual_intake_factor: number
  response_factor: number
  variability: number
  events: ScriptEvent[]
}

export type Consultation = { strategies: string[]; referral: boolean; referral_to?: string | null }

export type Warning = { level: 'info' | 'attention' | 'alert'; code: string; message: string }

export type SimState = {
  weight_kg: number
  waist_cm: number | null
  body_fat_pct: number | null
  muscle_mass_kg: number | null
  systolic_bp: number | null
  labs: Record<string, Lab>
  substance_active: boolean
  substance_unaddressed_months: number
  adaptation: number
  low_adherence_streak: number
  last_plan_version: number | null
}

export type MonthInput = {
  month: number            // mês que está terminando (0 = consulta inicial)
  seed: number
  total_months: number
  lab_months: number[]
  profile: CaseProfile
  conditions: Condition[]
  initialLabs: Lab[]
  script: Script
  consultation: Consultation
  plan: { version: number; totals: Totals; meals: PlanMeal[]; foodNames: string[] }
  state: SimState | null
}

export type MonthResult = {
  month: number
  adherence_pct: number
  weight_kg: number
  bmi: number | null
  waist_cm: number | null
  body_fat_pct: number | null
  muscle_mass_kg: number | null
  systolic_bp: number | null
  labs: (Lab & { reported: true })[]
  patient_report: string
  events: { type: string; title: string }[]
  alerts: { level: 'attention' | 'alert'; title: string; detail: string }[]
  trace: { rules: { rule: string; effect: string }[]; energy: Record<string, number> }
  state: SimState
}
