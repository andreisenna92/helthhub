import { useState, type ReactNode } from 'react'
import { useStudent } from '../../lib/student'
import { ACTIVITY_LABEL, SEVERITY_LABEL, type Anamnesis } from '../../lib/types'
import { bmi } from '../../../supabase/functions/_shared/engine/nutrition.ts'
import { PatientAvatar } from '../../ui/Avatar'
import { Badge, Card, CardHeader, Empty, ErrorNote, FictionNotice, Loading, PageHeader, Tabs } from '../../ui'
import { bmiClass } from '../teacher/CaseBuilder'
import { LabChart, LabsTable } from '../shared/SimViews'
import { dec } from '../../lib/format'

const ANAM: [keyof Anamnesis, string][] = [
  ['chief_complaint', 'Queixa principal'], ['history', 'História clínica'], ['family_history', 'Histórico familiar'], ['medications', 'Medicamentos'],
  ['supplements', 'Suplementos'], ['allergies', 'Alergias'], ['restrictions', 'Intolerâncias e restrições'], ['preferences', 'Preferências'],
  ['aversions', 'Aversões'], ['intestinal', 'Funcionamento intestinal'], ['sleep', 'Sono'], ['water', 'Água'], ['alcohol', 'Álcool'],
  ['smoking', 'Tabagismo'], ['physical_activity', 'Atividade física'],
]

function Info({ k, v }: { k: string; v: ReactNode }) {
  return <div className="py-2.5"><dt className="text-[0.78rem] text-ink-soft">{k}</dt><dd className="mt-0.5 text-[0.92rem] whitespace-pre-line">{v || <span className="text-ink-faint">Não informado</span>}</dd></div>
}

export default function PatientPage() {
  const { data, loading, error, reload } = useStudent()
  const [tab, setTab] = useState<'resumo' | 'condicoes' | 'anamnese' | 'exames'>('resumo')
  if (loading) return <Loading />
  if (error) return <ErrorNote error={error} onRetry={reload} />
  if (!data?.patient) return <Card><Empty title="Sem paciente atribuído">Quando você receber um paciente, a ficha completa aparece aqui.</Empty></Card>
  const p = data.patient
  const b = bmi(p.weight_kg, p.height_cm)
  const evolving = data.labs.filter((l) => data.evolutions.some((e) => e.labs.some((x) => x.analyte === l.analyte)))

  return (
    <>
      <PageHeader title={p.full_name} subtitle={[p.age && `${p.age} anos`, p.sex === 'female' ? 'feminino' : p.sex === 'male' ? 'masculino' : null, p.occupation, p.city].filter(Boolean).join(' · ')}
        actions={<PatientAvatar a={p.avatar ?? {}} size={64} name={p.full_name} />} />
      <FictionNotice compact />
      <Tabs className="mt-5" value={tab} onChange={setTab} tabs={[{ id: 'resumo', label: 'Resumo' }, { id: 'condicoes', label: `Condições (${data.conditions.length})` }, { id: 'anamnese', label: 'Anamnese' }, { id: 'exames', label: `Exames (${data.labs.length})` }]} />
      <div key={tab} className="rise mt-5">
        {tab === 'resumo' && (
          <div className="grid gap-6 lg:grid-cols-2">
            <Card>
              <CardHeader title="Identificação e rotina" />
              <dl className="grid divide-y divide-line px-5">
                <Info k="Objetivo principal" v={p.primary_goal} />
                <Info k="Objetivos secundários" v={p.secondary_goals.join(', ')} />
                <Info k="Estado civil" v={p.marital_status} />
                <Info k="Condição socioeconômica" v={p.socioeconomic} />
                <Info k="Rotina" v={p.work_routine} />
                <Info k="Hábitos alimentares" v={p.eating_habits} />
                <Info k="Nível de atividade" v={ACTIVITY_LABEL[p.activity_level]} />
                {p.gender_note && <Info k="Identidade de gênero" v={p.gender_note} />}
              </dl>
            </Card>
            <Card>
              <CardHeader title="Avaliação corporal inicial" />
              <dl className="grid grid-cols-2 gap-x-6 px-5 sm:grid-cols-3">
                <Info k="Altura" v={p.height_cm && `${p.height_cm} cm`} />
                <Info k="Peso" v={p.weight_kg && `${p.weight_kg} kg`} />
                <Info k="IMC" v={b && `${dec(b, 1)} · ${bmiClass(b)}`} />
                <Info k="Cintura" v={p.waist_cm && `${p.waist_cm} cm`} />
                <Info k="Quadril" v={p.hip_cm && `${p.hip_cm} cm`} />
                <Info k="Braço" v={p.arm_cm && `${p.arm_cm} cm`} />
                <Info k="Abdominal" v={p.abdominal_cm && `${p.abdominal_cm} cm`} />
                <Info k="Gordura corporal" v={p.body_fat_pct && `${p.body_fat_pct}%`} />
                <Info k="Massa muscular" v={p.muscle_mass_kg && `${p.muscle_mass_kg} kg`} />
                {(p.anamnesis.systolic_bp || p.anamnesis.diastolic_bp) && <Info k="Pressão arterial" v={`${p.anamnesis.systolic_bp ?? '—'}/${p.anamnesis.diastolic_bp ?? '—'} mmHg`} />}
              </dl>
              {p.weight_history.length > 0 && (
                <div className="border-t border-line px-5 py-3">
                  <p className="text-[0.78rem] text-ink-soft">Histórico de peso relatado</p>
                  <ul className="mt-1 text-[0.9rem]">{p.weight_history.map((w, i) => <li key={i}>{w.label}: <span className="tabular">{w.weight_kg} kg</span></li>)}</ul>
                </div>
              )}
            </Card>
          </div>
        )}
        {tab === 'condicoes' && (
          !data.conditions.length ? <Card><Empty title="Nenhuma condição registrada" /></Card> :
            <div className="grid gap-4 md:grid-cols-2">
              {data.conditions.map((c) => (
                <Card key={c.condition_code} className="p-5">
                  <div className="flex items-center justify-between gap-2"><h3 className="font-display font-semibold">{c.custom_name || c.condition_catalog?.name}</h3><Badge tone={c.severity === 'severe' ? 'rose' : c.severity === 'moderate' ? 'amber' : 'sky'}>{SEVERITY_LABEL[c.severity]}</Badge></div>
                  <dl className="mt-1 divide-y divide-line">{c.detail && <Info k="Detalhe" v={c.detail} />}{c.since && <Info k="Desde" v={c.since} />}{c.symptoms && <Info k="Sintomas" v={c.symptoms} />}{c.notes && <Info k="Observações" v={c.notes} />}</dl>
                </Card>
              ))}
            </div>
        )}
        {tab === 'anamnese' && (
          <div className="grid gap-6 lg:grid-cols-[1.2fr_1fr]">
            <Card><dl className="grid gap-x-6 px-5 py-2 sm:grid-cols-2">{ANAM.map(([k, l]) => <Info key={k} k={l} v={p.anamnesis[k]} />)}</dl></Card>
            <Card><CardHeader title="Recordatório de 24 horas" /><p className="px-5 py-4 text-[0.92rem] whitespace-pre-line">{p.anamnesis.food_recall || <span className="text-ink-faint">Não informado</span>}</p></Card>
          </div>
        )}
        {tab === 'exames' && (
          <div className="grid gap-6">
            <Card><CardHeader title="Resultados laboratoriais" subtitle="Novos resultados aparecem nos meses de exame da turma." /><LabsTable labs={data.labs} evolutions={data.evolutions} /></Card>
            {evolving.length > 0 && <div className="grid gap-4 md:grid-cols-2">{evolving.map((l) => <Card key={l.analyte} className="p-4"><p className="mb-2 text-sm font-medium">{l.analyte} ({l.unit})</p><LabChart analyte={l.analyte} initial={l} evolutions={data.evolutions} /></Card>)}</div>}
          </div>
        )}
      </div>
    </>
  )
}
