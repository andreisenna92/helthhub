import { Award, CheckCircle2, Circle } from 'lucide-react'
import { useStudent } from '../../lib/student'
import { sb } from '../../lib/supabase'
import { useLoad } from '../../lib/hooks'
import { RUBRIC } from '../../lib/rubric'
import type { EvaluationRow } from '../../lib/types'
import { Card, CardHeader, Empty, ErrorNote, Loading, Meter, PageHeader, cx } from '../../ui'

export default function PerformancePage() {
  const { data, loading, error, reload } = useStudent()
  const ev = useLoad(async () => {
    if (!data?.simulation) return null
    const r = await sb().from('evaluations').select('*').eq('simulation_id', data.simulation.id).maybeSingle()
    if (r.error) throw r.error
    return r.data as EvaluationRow | null
  }, [data?.simulation?.id])
  if (loading || ev.loading) return <Loading />
  if (error) return <ErrorNote error={error} onRetry={reload} />
  if (!data?.simulation) return <Card><Empty title="Sem paciente atribuído" /></Card>

  const subs = data.consultations.filter((c) => c.status === 'submitted')
  const justified = subs.filter((c) => (c.justification ?? '').trim().length >= 20)
  const usedLabs = data.evolutions.some((e) => e.labs.length) && subs.some((c) => /exame|glic|hba1c|colesterol|ldl|tg|ferritina|hemoglobina/i.test(`${c.assessment} ${c.justification}`))
  const alertMonths = data.evolutions.filter((e) => e.alerts.some((a) => a.level === 'alert')).map((e) => e.month)
  const respondedToAlert = alertMonths.length > 0 && alertMonths.every((m) => subs.some((c) => c.month === m && c.referral))
  const milestones = [
    { done: data.plans.length > 0, t: 'Primeiro plano alimentar salvo', d: 'Plano inicial com justificativa registrada.' },
    { done: data.plans.length > 1, t: 'Plano revisado', d: 'Criou uma nova versão a partir da evolução do paciente.' },
    { done: subs.length > 0 && justified.length === subs.length, t: 'Todas as consultas justificadas', d: `${justified.length} de ${subs.length} consultas com justificativa completa.` },
    { done: usedLabs, t: 'Exames considerados na conduta', d: 'Mencionou resultados laboratoriais na avaliação ou na justificativa.' },
    { done: respondedToAlert, t: 'Respondeu a alertas com encaminhamento', d: alertMonths.length ? `Alertas importantes nos meses ${alertMonths.join(', ')}.` : 'Nenhum alerta importante até agora.' },
    { done: data.simulation.status === 'finished', t: 'Acompanhamento de 12 meses concluído', d: 'Relatório final disponível.' },
  ]
  const e = ev.data

  return (
    <>
      <PageHeader title="Desempenho" subtitle="Seu processo de raciocínio clínico. Os marcos valorizam decisões bem justificadas, não números do paciente, e não há ranking entre colegas." />
      <div className="grid gap-6 lg:grid-cols-[1fr_1.1fr]">
        <Card>
          <CardHeader title="Marcos do processo" subtitle={`${milestones.filter((m) => m.done).length} de ${milestones.length}`} />
          <ul className="divide-y divide-line">
            {milestones.map((m) => (
              <li key={m.t} className="flex gap-3 px-5 py-3">
                {m.done ? <CheckCircle2 className="mt-0.5 size-5 shrink-0 text-leaf-600" aria-label="Concluído" /> : <Circle className="mt-0.5 size-5 shrink-0 text-line-strong" aria-label="Pendente" />}
                <div><p className={cx('text-[0.92rem] font-medium', !m.done && 'text-ink-soft')}>{m.t}</p><p className="text-[0.8rem] text-ink-faint">{m.d}</p></div>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardHeader title="Avaliação do professor" action={e?.grade != null && <span className="inline-flex items-center gap-1.5 rounded-full bg-plum-700 px-3 py-1 font-display text-sm font-semibold text-white"><Award className="size-4" />{e.grade}</span>} />
          {!e ? <Empty title="Ainda sem avaliação">Seu professor pode avaliar a qualquer momento; normalmente a nota sai ao fim dos 12 meses.</Empty> : (
            <div className="grid gap-4 p-5">
              <ul className="grid gap-3">
                {RUBRIC.map((r) => {
                  const v = e.scores?.[r.id]
                  return <li key={r.id}><div className="flex justify-between text-[0.86rem]"><span>{r.label}</span><span className="font-semibold tabular">{v ?? '—'}</span></div>{v != null && <div className="mt-1"><Meter value={v} max={10} label={r.label} /></div>}</li>
                })}
              </ul>
              {e.strengths && <div><p className="text-[0.8rem] font-semibold text-leaf-600">Pontos fortes</p><p className="text-[0.9rem] whitespace-pre-line">{e.strengths}</p></div>}
              {e.improvements && <div><p className="text-[0.8rem] font-semibold text-amber-600">O que melhorar</p><p className="text-[0.9rem] whitespace-pre-line">{e.improvements}</p></div>}
              {e.feedback && <div><p className="text-[0.8rem] font-semibold text-plum-700">Feedback</p><p className="text-[0.9rem] whitespace-pre-line">{e.feedback}</p></div>}
            </div>
          )}
        </Card>
      </div>
    </>
  )
}
