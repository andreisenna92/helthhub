import { describe, expect, it } from 'vitest'
import { quickAnswer, QUICK } from './guide.ts'
import { systemPrompt } from './prompt.ts'
import { getProvider } from './provider.ts'
import type { StudentCtx, TeacherCtx } from './types.ts'

const totals = { kcal: 940, protein_g: 130, carbs_g: 79, fat_g: 11, sat_fat_g: 3.5, fiber_g: 32, sodium_mg: 182, iron_mg: 6, calcium_mg: 122, potassium_mg: 2677, meals: 3, items: 6 }
const base: StudentCtx = {
  kind: 'student', screen: 'inicio', className: 'Turma', totalMonths: 12, labMonths: [0, 3, 6, 9, 12],
  patient: { name: 'Paciente X', age: 45, sex: 'female', height_cm: 162, weight_kg: 86, activity_level: 'light', primary_goal: 'Redução de peso', occupation: 'Professora', anamnesis: { allergies: 'camarão' } },
  conditions: [{ name: 'Diabetes tipo 2', severity: 'moderada' }],
  labs: [{ analyte: 'Glicemia de jejum', value: 148, unit: 'mg/dL', ref_low: 70, ref_high: 99 }, { analyte: 'HDL', value: 50, unit: 'mg/dL', ref_low: 40, ref_high: null }],
  simulation: { month: 4, status: 'active' },
  evolutions: [{ month: 3, adherence_pct: 32, weight_kg: 81.1, labs: [{ analyte: 'Glicemia de jejum', value: 141, unit: 'mg/dL', ref_low: 70, ref_high: 99 }], alerts: [{ level: 'alert', title: 'Pressão elevada' }], events: [], patient_report: 'Foi difícil.' }],
  plan: { version: 2, totals, foods: ['Banana'], kcal_target: 1455 }, draft: null,
  planWarnings: [{ level: 'alert', code: 'below_bmr', message: 'Abaixo do basal.' }], needs: { bmr: 1422, tdee: 1955, target: 1455 }, consultationDraft: null,
}

describe('Eva · respostas por regras', () => {
  it('usa só dados registrados e avisa que não é IA', () => {
    const r = quickAnswer(base, 'exames')!
    expect(r).toContain('Glicemia de jejum: 141 mg/dL (acima da referência)')
    expect(r).not.toContain('HDL')
    expect(r).toContain('não é uma resposta de IA')
  })
  it('lista pendências do mês e lembra de encaminhar após alerta', () => {
    const r = quickAnswer(base, 'pendencias')!
    expect(r).toContain('consulta do mês 4')
    expect(r).toContain('encaminhamento')
  })
  it('não inventa nada quando não há paciente', () => {
    const r = quickAnswer({ ...base, patient: null, simulation: null }, 'resumo_paciente')!
    expect(r).toContain('ainda não tem um paciente')
  })
  it('revisa o plano com alertas e estimativas', () => {
    const r = quickAnswer(base, 'dieta')!
    expect(r).toContain('940 kcal')
    expect(r).toContain('Abaixo do basal.')
  })
  it('professor: aponta quem precisa de atenção', () => {
    const t: TeacherCtx = { kind: 'teacher', screen: 'inicio', institution: 'U', cases: { draft: 1, ready: 2, archived: 0, withoutScript: ['Caso Y'] }, focus: null,
      classes: [{ name: 'T1', join_code: 'ABC123', students: [{ student_name: 'Ana', case_name: 'P', current_month: 3, sim_status: 'active', last_adherence: 30, initial_weight: 80, last_weight: 78, alerts_last: 1, plan_versions: 1, grade: null }, { student_name: 'Bia', case_name: null, current_month: null, sim_status: null, last_adherence: null, initial_weight: null, last_weight: null, alerts_last: 0, plan_versions: 0, grade: null }] }] }
    const r = quickAnswer(t, 'atencao')!
    expect(r).toContain('**Ana**')
    expect(r).toContain('**Bia** está sem paciente')
    expect(quickAnswer(t, 'casos')).toContain('Caso Y')
  })
  it('atalhos e instruções por perfil', () => {
    expect(QUICK.student.length).toBeGreaterThan(3)
    expect(systemPrompt('student')).toMatch(/Não entregue a conduta pronta/)
    expect(systemPrompt('teacher')).toMatch(/FICTÍCIOS/)
  })
  it('sem chave configurada, não existe provedor (nada de IA de mentira)', () => {
    expect(getProvider(() => undefined)).toBeNull()
    expect(getProvider((k) => (k === 'EVA_AI_API_KEY' ? 'x' : undefined))?.name).toBe('anthropic')
  })
})
