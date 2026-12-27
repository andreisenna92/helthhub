import { Link, useParams } from 'react-router-dom'
import { Printer } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { sb } from '../../lib/supabase'
import { useLoad } from '../../lib/hooks'
import { loadBundle } from '../../lib/simulation'
import { RUBRIC } from '../../lib/rubric'
import { ACTIVITY_LABEL, SEVERITY_LABEL } from '../../lib/types'
import { bmi } from '../../../supabase/functions/_shared/engine/nutrition.ts'
import { brand } from '../../config/brand'
import { LogoMark } from '../../ui/Logo'
import { Button, Card, Empty, ErrorNote, Loading } from '../../ui'
import { LabsTable, WeightAdherenceChart, strategyLabel } from './SimViews'
import { dec } from '../../lib/format'

export default function ReportPage() {
  const { simId } = useParams()
  const { session, role } = useAuth()
  const { data, error, loading, reload } = useLoad(async () => {
    let id = simId
    if (!id) {
      const a = await sb().from('assignments').select('id, simulations(id)').eq('student_id', session!.user.id).eq('status', 'active').limit(1).maybeSingle()
      id = (a.data as { simulations: { id: string } | { id: string }[] | null } | null)?.simulations ? ([] as { id: string }[]).concat((a.data as { simulations: { id: string } | { id: string }[] }).simulations)[0]?.id : undefined
      if (!id) return null
    }
    return loadBundle(id)
  }, [simId])

  if (loading) return <Loading />
  if (error) return <ErrorNote error={error} onRetry={reload} />
  if (!data) return <Card><Empty title="Nenhuma simulação">O relatório fica disponível quando você tiver um paciente.</Empty></Card>

  const { patient: p, evolutions: ev, consultations, plans, klass, simulation: sim, evaluation } = data
  const iw = p.weight_kg != null ? Number(p.weight_kg) : null
  const last = ev.at(-1)
  const avgAdh = ev.length ? Math.round(ev.reduce((a, e) => a + e.adherence_pct, 0) / ev.length) : null
  const subs = consultations.filter((c) => c.status === 'submitted')
  const allAlerts = ev.flatMap((e) => e.alerts.map((a) => ({ ...a, month: e.month })))

  return (
    <>
      <div className="no-print mb-5 flex flex-wrap items-center justify-between gap-3">
        <Link to={role === 'teacher' ? `/app/acompanhamento/${sim.id}` : '/app/evolucao'} className="text-sm font-semibold text-plum-700">Voltar</Link>
        <div className="flex items-center gap-3">
          <p className="text-[0.82rem] text-ink-soft">Para PDF, escolha “Salvar como PDF” na janela de impressão.</p>
          <Button icon={<Printer className="size-4" />} onClick={() => window.print()}>Exportar PDF</Button>
        </div>
      </div>

      <article className="print-page mx-auto max-w-[820px] rounded-lg border border-line bg-white p-6 sm:p-10">
        <header className="flex items-start justify-between gap-4 border-b border-line pb-5">
          <div>
            <p className="text-[0.8rem] text-ink-soft">Relatório de acompanhamento nutricional simulado</p>
            <h1 className="mt-1 font-display text-[1.6rem] font-semibold tracking-tight">{p.full_name}</h1>
            <p className="text-[0.88rem] text-ink-soft">Estudante: {data.student?.full_name ?? '—'} · Turma: {klass.name} · {sim.status === 'finished' ? `Concluído em ${new Date(sim.finished_at ?? Date.now()).toLocaleDateString('pt-BR')}` : `Parcial — mês ${sim.current_month} de ${klass.total_months}`}</p>
          </div>
          <LogoMark size={40} />
        </header>

        <p className="mt-4 rounded-md bg-lav-50 px-4 py-2.5 text-[0.8rem] text-plum-800">{brand.disclaimer}</p>

        <Section title="Situação inicial">
          <div className="grid gap-x-8 gap-y-1 text-[0.9rem] sm:grid-cols-2">
            <p>{p.age} anos · {p.occupation ?? '—'} · atividade {ACTIVITY_LABEL[p.activity_level].toLowerCase()}</p>
            <p>{p.height_cm} cm · {p.weight_kg} kg · IMC {dec(bmi(iw, p.height_cm), 1)}</p>
            <p className="sm:col-span-2">Objetivo: {p.primary_goal ?? '—'}</p>
            <p className="sm:col-span-2">Condições: {data.conditions.map((c) => `${c.custom_name || c.condition_catalog?.name} (${SEVERITY_LABEL[c.severity].toLowerCase()})`).join(', ') || 'nenhuma'}</p>
          </div>
        </Section>

        <Section title="Resultado">
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {[['Peso final', last ? `${dec(Number(last.weight_kg), 1)} kg` : '—'], ['Variação', last && iw != null ? `${(Number(last.weight_kg) - iw > 0 ? '+' : '')}${dec(Number(last.weight_kg) - iw, 1)} kg` : '—'], ['Adesão média', avgAdh != null ? `${avgAdh}%` : '—'], ['Versões do plano', String(plans.length)]].map(([k, v]) => (
              <div key={k} className="rounded-md border border-line px-3 py-2.5"><p className="text-[0.74rem] text-ink-soft">{k}</p><p className="font-display text-lg font-semibold tabular">{v}</p></div>
            ))}
          </div>
          <div className="mt-4"><WeightAdherenceChart evolutions={ev} initialWeight={iw} height={230} /></div>
        </Section>

        <Section title="Exames"><div className="-mx-5"><LabsTable labs={data.labs} evolutions={ev} /></div></Section>

        <Section title="Consultas e decisões">
          {subs.length ? (
            <ol className="grid gap-3 text-[0.88rem]">
              {subs.map((c) => {
                const e = ev.find((x) => x.month === c.month + 1)
                const v = plans.find((x) => x.id === c.plan_version_id)
                return (
                  <li key={c.id} className="break-inside-avoid rounded-md border border-line p-3">
                    <p className="font-semibold">Consulta do mês {c.month}{v ? ` · plano v${v.version} (${Math.round(Number(v.totals.kcal ?? 0))} kcal)` : ''}{e ? ` → mês ${e.month}: adesão ${e.adherence_pct}%, ${dec(Number(e.weight_kg), 1)} kg` : ''}</p>
                    {c.assessment && <p className="mt-1"><span className="text-ink-soft">Avaliação:</span> {c.assessment}</p>}
                    {c.strategies.length > 0 && <p className="mt-1"><span className="text-ink-soft">Estratégias:</span> {c.strategies.map(strategyLabel).join('; ')}</p>}
                    {c.referral && <p className="mt-1"><span className="text-ink-soft">Encaminhamento:</span> {c.referral_to}</p>}
                    {c.justification && <p className="mt-1"><span className="text-ink-soft">Justificativa:</span> {c.justification}</p>}
                  </li>
                )
              })}
            </ol>
          ) : <p className="text-sm text-ink-soft">Nenhuma consulta registrada.</p>}
        </Section>

        {allAlerts.length > 0 && (
          <Section title="Alertas e intercorrências">
            <ul className="list-disc pl-5 text-[0.88rem]">{allAlerts.map((a, i) => <li key={i}>Mês {a.month}: {a.title} — {a.detail}</li>)}</ul>
          </Section>
        )}

        <Section title="Evolução do plano alimentar">
          <ul className="grid gap-1.5 text-[0.88rem]">{plans.map((v) => <li key={v.id}><strong>v{v.version}</strong> (mês {v.month}, {Math.round(Number(v.totals.kcal ?? 0))} kcal): {v.justification}</li>)}</ul>
        </Section>

        {evaluation && (
          <Section title="Avaliação do professor">
            <ul className="grid gap-1 text-[0.88rem]">{RUBRIC.map((r) => <li key={r.id} className="flex justify-between border-b border-line py-1"><span>{r.label}</span><span className="tabular font-medium">{evaluation.scores?.[r.id] ?? '—'}</span></li>)}</ul>
            <p className="mt-2 font-display text-lg font-semibold">Nota final: {evaluation.grade ?? '—'}</p>
            {evaluation.feedback && <p className="mt-1 text-[0.88rem] whitespace-pre-line">{evaluation.feedback}</p>}
          </Section>
        )}
        <footer className="mt-8 border-t border-line pt-3 text-[0.74rem] text-ink-faint">Gerado pelo Clinova em {new Date().toLocaleString('pt-BR')}. Composição de alimentos: TACO 4ª ed. (NEPA/UNICAMP, 2011). Resultados calculados por regras de simulação educacional.</footer>
      </article>
    </>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="mt-7 break-inside-avoid-page"><h2 className="mb-3 font-display text-[1.05rem] font-semibold">{title}</h2>{children}</section>
}
