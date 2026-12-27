import { sb } from './supabase'
import { must } from './hooks'
import type { Assignment, CaseCondition, CaseLab, CaseRow, CaseScript, ClassRow, ConsultationRow, EvaluationRow, Evolution, PlanVersion, Simulation } from './types'

export type Bundle = {
  simulation: Simulation; assignment: Assignment; klass: ClassRow; patient: CaseRow; student: { full_name: string } | null
  conditions: (CaseCondition & { condition_catalog?: { name: string } | null })[]; labs: CaseLab[]; script: CaseScript | null
  evolutions: Evolution[]; consultations: ConsultationRow[]; plans: PlanVersion[]; evaluation: EvaluationRow | null
}

/** Tudo de uma simulação. O RLS decide o que volta: o roteiro (script) só chega para professores. */
export async function loadBundle(simId: string): Promise<Bundle> {
  const simulation = must(await sb().from('simulations').select('*').eq('id', simId).single()) as Simulation
  const assignment = must(await sb().from('assignments').select('*').eq('id', simulation.assignment_id).single()) as Assignment
  const [klass, patient, student, conditions, labs, script, evolutions, consultations, plans, evaluation] = await Promise.all([
    sb().from('classes').select('*').eq('id', assignment.class_id).single(),
    sb().from('cases').select('*').eq('id', assignment.case_id).single(),
    sb().from('profiles').select('full_name').eq('id', assignment.student_id).maybeSingle(),
    sb().from('case_conditions').select('*, condition_catalog(name)').eq('case_id', assignment.case_id),
    sb().from('case_labs').select('*').eq('case_id', assignment.case_id).order('analyte'),
    sb().from('case_scripts').select('*').eq('case_id', assignment.case_id).maybeSingle(),
    sb().from('monthly_evolutions').select('*').eq('simulation_id', simId).order('month'),
    sb().from('consultations').select('*').eq('simulation_id', simId).order('month'),
    sb().from('meal_plan_versions').select('*').eq('simulation_id', simId).order('version'),
    sb().from('evaluations').select('*').eq('simulation_id', simId).maybeSingle(),
  ])
  return {
    simulation, assignment, klass: must(klass) as ClassRow, patient: must(patient) as CaseRow, student: student.data as { full_name: string } | null,
    conditions: must(conditions) as Bundle['conditions'], labs: must(labs) as CaseLab[], script: (script.data as CaseScript | null) ?? null,
    evolutions: must(evolutions) as Evolution[], consultations: must(consultations) as ConsultationRow[], plans: must(plans) as PlanVersion[],
    evaluation: (evaluation.data as EvaluationRow | null) ?? null,
  }
}
