import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, CheckCircle2, Salad } from 'lucide-react'
import { useStudent } from '../../lib/student'
import { sb } from '../../lib/supabase'
import { errMsg } from '../../lib/hooks'
import { EvaAssistant } from '../../eva/EvaAssistant'
import { useEva } from '../../eva/useEva'
import type { EvaState } from '../../eva/assets'
import { STRATEGIES } from '../../../supabase/functions/_shared/engine/engine.ts'
import { Badge, Button, Card, CardHeader, Dialog, Empty, ErrorNote, Field, Loading, MonthRail, Notice, PageHeader, TextAreaField, TextField, cx, useToast } from '../../ui'
import { dec } from '../../lib/format'

type Form = { assessment: string; problems: string; goals: string; strategies: string[]; referral: boolean; referral_to: string; incident_notes: string; justification: string }
const EMPTY: Form = { assessment: '', problems: '', goals: '', strategies: [], referral: false, referral_to: '', incident_notes: '', justification: '' }
type Outcome = { month: number; adherence_pct: number; weight_kg: number; alerts: { level: string; title: string; detail: string }[] }

export default function ConsultationPage() {
  const { data, loading, error, reload } = useStudent()
  const toast = useToast()
  const [f, setF] = useState<Form>(EMPTY)
  const [saving, setSaving] = useState(false)
  const [finishing, setFinishing] = useState(false)
  const [confirm, setConfirm] = useState(false)
  const [outcome, setOutcome] = useState<Outcome | null>(null)
  const [dirty, setDirty] = useState(false)
  const eva = useEva()

  const sim = data?.simulation
  const month = sim?.current_month ?? 0
  const draft = data?.consultations.find((c) => c.month === month && c.status === 'draft')
  useEffect(() => {
    if (draft) setF({ assessment: draft.assessment ?? '', problems: draft.problems ?? '', goals: draft.goals ?? '', strategies: draft.strategies, referral: draft.referral, referral_to: draft.referral_to ?? '', incident_notes: draft.incident_notes ?? '', justification: draft.justification ?? '' })
    else setF(EMPTY)
    setDirty(false)
  }, [draft?.id, month]) // eslint-disable-line react-hooks/exhaustive-deps

  if (loading) return <Loading />
  if (error) return <ErrorNote error={error} onRetry={reload} />
  if (!data?.patient || !sim) return <Card><Empty title="Sem paciente atribuído">A consulta fica disponível quando você receber um paciente.</Empty></Card>

  const last = data.evolutions.at(-1)
  const plan = data.plans.at(-1)
  const set = <K extends keyof Form>(k: K, v: Form[K]) => { setF((x) => ({ ...x, [k]: v })); setDirty(true) }
  const locked = sim.status !== 'active'
  const problems = [
    !plan && 'Salve ao menos uma versão do plano alimentar.',
    f.assessment.trim().length < 10 && 'Descreva sua avaliação do paciente (mín. 10 caracteres).',
    f.justification.trim().length < 20 && 'Justifique sua conduta (mín. 20 caracteres).',
    f.referral && !f.referral_to.trim() && 'Informe para qual profissional é o encaminhamento.',
  ].filter(Boolean) as string[]

  async function saveDraft(silent = false) {
    setSaving(true)
    try {
      const payload = { assessment: f.assessment, problems: f.problems, goals: f.goals, strategies: f.strategies, referral: f.referral, referral_to: f.referral ? f.referral_to : null, incident_notes: f.incident_notes, justification: f.justification, plan_version_id: plan?.id ?? null }
      const r = draft
        ? await sb().from('consultations').update(payload).eq('id', draft.id).select('id').single()
        : await sb().from('consultations').insert({ ...payload, simulation_id: sim!.id, month }).select('id').single()
      if (r.error) throw r.error
      setDirty(false)
      if (!silent) toast('Rascunho da consulta salvo')
      await reload()
      return true
    } catch (e) { toast(errMsg(e), 'rose'); return false } finally { setSaving(false) }
  }

  async function finish() {
    setFinishing(true)
    try {
      if (!(await saveDraft(true))) return
      const { data: res, error } = await sb().functions.invoke('advance-month', { body: { simulation_id: sim!.id } })
      if (error) {
        let msg = error.message
        try { msg = (await (error as { context?: Response }).context?.json())?.error ?? msg } catch { /* mantém a mensagem original */ }
        throw new Error(msg)
      }
      const o = res as Outcome
      setConfirm(false); setOutcome(o); eva?.react(outcomeEva(o).state, outcomeEva(o).text); await reload()
    } catch (e) { toast(errMsg(e), 'rose') } finally { setFinishing(false) }
  }

  return (
    <>
      <PageHeader title={`Consulta do mês ${month}`} subtitle={`${data.patient.full_name} · registre sua avaliação e conduta. Ao finalizar, a simulação avança um mês.`} />
      <Card className="mb-6 px-5 py-4"><MonthRail current={month} total={data.klass.total_months} labMonths={data.klass.lab_months} finished={sim.status === 'finished'} /></Card>
      {sim.status === 'finished' ? (
        <Card><Empty icon={<CheckCircle2 className="size-5" />} title="Acompanhamento concluído" action={<Link to="/app/relatorio"><Button>Ver relatório final</Button></Link>}>Todas as consultas foram registradas.</Empty></Card>
      ) : (
        <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
          <Card className="p-5 sm:p-6">
            {locked && <Notice tone="amber" className="mb-4" title="Simulação pausada">Seu professor pausou a simulação. Você pode ler, mas não salvar.</Notice>}
            <fieldset disabled={locked} className="grid gap-5">
              <TextAreaField label="Avaliação do paciente" rows={4} value={f.assessment} onChange={(e) => set('assessment', e.target.value)} hint="O que os dados, o relato e os exames mostram neste momento?" />
              <div className="grid gap-4 sm:grid-cols-2">
                <TextAreaField label="Problemas identificados" value={f.problems} onChange={(e) => set('problems', e.target.value)} />
                <TextAreaField label="Metas para o próximo mês" value={f.goals} onChange={(e) => set('goals', e.target.value)} />
              </div>
              <fieldset>
                <legend className="text-[0.84rem] font-medium">Estratégias de acompanhamento</legend>
                <p className="text-[0.78rem] text-ink-faint">Escolha as que respondem às barreiras que você percebeu no relato do paciente.</p>
                <div className="mt-2 grid gap-2 sm:grid-cols-2">
                  {STRATEGIES.map((s) => (
                    <label key={s.code} className={cx('flex cursor-pointer items-start gap-2 rounded-md border px-3 py-2 text-[0.86rem] transition-colors', f.strategies.includes(s.code) ? 'border-plum-600 bg-lav-50' : 'border-line hover:border-line-strong')}>
                      <input type="checkbox" className="mt-0.5 accent-plum-700" checked={f.strategies.includes(s.code)} onChange={(e) => set('strategies', e.target.checked ? [...f.strategies, s.code] : f.strategies.filter((x) => x !== s.code))} />
                      {s.label}
                    </label>
                  ))}
                </div>
              </fieldset>
              <div className="grid gap-3 sm:grid-cols-[auto_1fr] sm:items-end">
                <label className="flex items-center gap-2 pb-2.5 text-sm font-medium"><input type="checkbox" className="accent-plum-700" checked={f.referral} onChange={(e) => set('referral', e.target.checked)} /> Encaminhar a outro profissional</label>
                {f.referral && <TextField label="Encaminhar para" placeholder="Ex.: médico endocrinologista, psicólogo" value={f.referral_to} onChange={(e) => set('referral_to', e.target.value)} />}
              </div>
              <TextAreaField label="Intercorrências e observações" value={f.incident_notes} onChange={(e) => set('incident_notes', e.target.value)} />
              <TextAreaField label="Justificativa da conduta" rows={4} value={f.justification} onChange={(e) => set('justification', e.target.value)} hint="Por que essas decisões? O professor avalia o raciocínio, não só o resultado." />
              <Field label="Plano alimentar vinculado">
                {plan ? <p className="flex items-center gap-2 text-sm"><Salad className="size-4 text-leaf-600" />Versão {plan.version} · {Math.round(Number(plan.totals.kcal ?? 0))} kcal <Link to="/app/dieta" className="font-semibold text-plum-700">Ajustar plano</Link></p>
                  : <p className="text-sm text-amber-600">Nenhum plano salvo. <Link to="/app/dieta" className="font-semibold text-plum-700">Montar plano</Link></p>}
              </Field>
            </fieldset>
            <div className="mt-6 flex flex-wrap justify-end gap-2 border-t border-line pt-4">
              <Button variant="secondary" loading={saving} disabled={locked} onClick={() => saveDraft()}>Salvar rascunho{dirty ? ' *' : ''}</Button>
              <Button disabled={locked} onClick={() => setConfirm(true)}>Finalizar mês {month}</Button>
            </div>
          </Card>

          <aside className="order-first grid content-start gap-4 xl:order-none">
            <Card>
              <CardHeader title={last ? `Relato do mês ${last.month}` : 'Primeira consulta'} />
              <div className="grid gap-3 p-5 text-[0.9rem]">
                {last ? <>
                  <blockquote className="border-l-2 border-plum-200 pl-3">“{last.patient_report}”</blockquote>
                  <div className="flex flex-wrap gap-1.5"><Badge tone={last.adherence_pct >= 70 ? 'leaf' : last.adherence_pct >= 45 ? 'amber' : 'rose'}>Adesão {last.adherence_pct}%</Badge><Badge tone="plum">{dec(Number(last.weight_kg), 1)} kg</Badge></div>
                  {last.events.map((e, i) => <Badge key={i} tone="amber">{e.title}</Badge>)}
                  {last.alerts.map((a, i) => <div key={i} className={cx('flex gap-2 rounded-md px-3 py-2 text-[0.84rem]', a.level === 'alert' ? 'bg-rose-50' : 'bg-amber-50')}><AlertTriangle className="mt-0.5 size-4 shrink-0" /><span><strong>{a.title}.</strong> {a.detail}</span></div>)}
                </> : <p className="text-ink-soft">Use a anamnese, o recordatório e os exames iniciais na ficha do paciente para a primeira avaliação.</p>}
                <Link to="/app/paciente" className="text-sm font-semibold text-plum-700">Abrir ficha do paciente</Link>
              </div>
            </Card>
          </aside>
        </div>
      )}

      <Dialog open={confirm} onClose={() => setConfirm(false)} title={`Finalizar mês ${month}?`}
        footer={<><Button variant="ghost" onClick={() => setConfirm(false)}>Voltar</Button><Button loading={finishing} disabled={problems.length > 0} onClick={finish}>Finalizar e simular</Button></>}>
        {problems.length ? (
          <Notice tone="amber" title="Antes de finalizar"><ul className="list-disc pl-4">{problems.map((p) => <li key={p}>{p}</li>)}</ul></Notice>
        ) : (
          <p className="text-sm text-ink-soft">A consulta será registrada e não poderá mais ser editada. O motor de simulação aplica as regras do caso ao seu plano e às estratégias escolhidas e mostra como o paciente estará no mês {month + 1}.</p>
        )}
      </Dialog>

      <Dialog open={!!outcome} onClose={() => setOutcome(null)} title={`Mês ${outcome?.month} simulado`}
        footer={<><Button variant="ghost" onClick={() => setOutcome(null)}>Fechar</Button><Link to="/app/evolucao"><Button>Ver evolução</Button></Link></>}>
        {outcome && (
          <div className="grid gap-3">
            <div className="flex items-center gap-3 rounded-md bg-lav-50 p-3"><EvaAssistant state={outcomeEva(outcome).state} size={56} /><p className="text-[0.9rem]"><strong>Eva:</strong> {outcomeEva(outcome).text}</p></div>
            <div className="grid grid-cols-2 gap-3">
              <div className="rounded-md bg-lav-50 p-4"><p className="text-[0.78rem] text-ink-soft">Adesão</p><p className="font-display text-2xl font-semibold tabular">{outcome.adherence_pct}%</p></div>
              <div className="rounded-md bg-lav-50 p-4"><p className="text-[0.78rem] text-ink-soft">Peso</p><p className="font-display text-2xl font-semibold tabular">{dec(outcome.weight_kg, 1)} kg</p></div>
            </div>
            {outcome.alerts.map((a, i) => <Notice key={i} tone={a.level === 'alert' ? 'rose' : 'amber'} title={a.title}>{a.detail}</Notice>)}
            {!outcome.alerts.length && <Notice tone="leaf">Nenhum alerta neste mês.</Notice>}
          </div>
        )}
      </Dialog>
    </>
  )
}

function outcomeEva(o: Outcome): { state: EvaState; text: string } {
  if (o.alerts.some((a) => a.level === 'alert')) return { state: 'warning', text: 'Apareceu um alerta importante. Leia o detalhe e avalie encaminhamento na próxima consulta.' }
  if (o.adherence_pct >= 70) return { state: 'celebrating', text: 'Ótima adesão neste mês! Observe se os indicadores do objetivo acompanham.' }
  if (o.adherence_pct >= 45) return { state: 'happy', text: 'Adesão razoável. Veja no relato o que ainda atrapalha o paciente.' }
  return { state: 'sad', text: 'Mês difícil para o paciente. Releia as barreiras e o “Por que isso aconteceu?”: você consegue ajustar a estratégia.' }
}
