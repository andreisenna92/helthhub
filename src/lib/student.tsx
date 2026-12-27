import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { sb } from './supabase'
import { useAuth } from './auth'
import { must } from './hooks'
import type { Assignment, CaseCondition, CaseLab, CaseRow, ClassRow, ConsultationRow, Evolution, PlanVersion, Simulation } from './types'

export type StudentData = {
  klass: ClassRow
  assignment: Assignment | null
  simulation: Simulation | null
  patient: CaseRow | null
  conditions: (CaseCondition & { condition_catalog?: { name: string } | null })[]
  labs: CaseLab[]
  evolutions: Evolution[]
  plans: PlanVersion[]
  consultations: ConsultationRow[]
}

type Ctx = { data: StudentData | null; loading: boolean; error: string | null; reload: () => Promise<void>; noClass: boolean }
const StudentCtx = createContext<Ctx | null>(null)

export function StudentProvider({ children }: { children: ReactNode }) {
  const { classes, session } = useAuth()
  const studentClasses = classes.filter((c) => c.role === 'student')
  const klass = studentClasses[0]?.classes ?? null
  const [data, setData] = useState<StudentData | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const load = useCallback(async () => {
    if (!klass || !session) { setLoading(false); return }
    setError(null)
    try {
      const assignment = must(await sb().from('assignments').select('*').eq('class_id', klass.id).eq('student_id', session.user.id).eq('status', 'active').maybeSingle()) as Assignment | null
      if (!assignment) { setData({ klass, assignment: null, simulation: null, patient: null, conditions: [], labs: [], evolutions: [], plans: [], consultations: [] }); return }
      const [sim, patient, conditions, labs] = await Promise.all([
        sb().from('simulations').select('*').eq('assignment_id', assignment.id).maybeSingle(),
        sb().from('cases').select('*').eq('id', assignment.case_id).maybeSingle(),
        sb().from('case_conditions').select('*, condition_catalog(name)').eq('case_id', assignment.case_id),
        sb().from('case_labs').select('*').eq('case_id', assignment.case_id).order('analyte'),
      ])
      const simulation = must(sim) as Simulation | null
      let evolutions: Evolution[] = [], plans: PlanVersion[] = [], consultations: ConsultationRow[] = []
      if (simulation) {
        const [e, p, c] = await Promise.all([
          sb().from('monthly_evolutions').select('*').eq('simulation_id', simulation.id).order('month'),
          sb().from('meal_plan_versions').select('*').eq('simulation_id', simulation.id).order('version'),
          sb().from('consultations').select('*').eq('simulation_id', simulation.id).order('month'),
        ])
        evolutions = must(e) as Evolution[]; plans = must(p) as PlanVersion[]; consultations = must(c) as ConsultationRow[]
      }
      setData({ klass, assignment, simulation, patient: must(patient) as CaseRow, conditions: must(conditions) as StudentData['conditions'], labs: must(labs) as CaseLab[], evolutions, plans, consultations })
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Erro ao carregar')
    } finally {
      setLoading(false)
    }
  }, [klass, session])

  useEffect(() => { load() }, [load])

  return <StudentCtx.Provider value={{ data, loading, error, reload: load, noClass: !klass }}>{children}</StudentCtx.Provider>
}

export function useStudent() {
  const v = useContext(StudentCtx)
  if (!v) throw new Error('useStudent fora do StudentProvider')
  return v
}
