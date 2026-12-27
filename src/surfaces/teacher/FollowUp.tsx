import { useEffect, useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { FileText, Pause, Play, RotateCcw, Square } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { sb } from '../../lib/supabase'
import { errMsg, useLoad } from '../../lib/hooks'
import { loadBundle, type Bundle } from '../../lib/simulation'
import { RUBRIC } from '../../lib/rubric'
import { ADHERENCE_LABEL } from '../../lib/types'
import { BARRIERS } from '../../../supabase/functions/_shared/engine/engine.ts'
import { PatientAvatar } from '../../ui/Avatar'
import { Badge, Button, Card, CardHeader, Dialog, ErrorNote, Loading, MonthRail, PageHeader, Tabs, TextAreaField, useToast } from '../../ui'
import { LabsTable, SummaryCards, Timeline, WeightAdherenceChart } from '../shared/SimViews'
import { Comments } from '../student/EvolutionPage'

const ACTIONS = {
  pause: { label: 'Pausar', icon: Pause, msg: 'O estudante poderá ver os dados, mas não salvar planos nem finalizar meses.' },
  resume: { label: 'Retomar', icon: Play, msg: 'O estudante volta a poder avançar a simulação.' },
  finish: { label: 'Encerrar', icon: Square, msg: 'Encerra a simulação no mês atual. O relatório fica disponível com os meses concluídos.' },
  restart: { label: 'Reiniciar', icon: RotateCcw, msg: 'Apaga todos os meses, consultas e versões de plano desta simulação e volta ao mês 0. Não pode ser desfeito.' },
} as const

export default function FollowUp() {
  const { simId } = useParams()
  const toast = useToast()
  const [tab, setTab] = useState<'linha' | 'planos' | 'exames' | 'avaliacao' | 'conversa'>('linha')
  const [action, setAction] = useState<keyof typeof ACTIONS | null>(null)
  const [busy, setBusy] = useState(false)
  const { data, error, loading, reload } = useLoad(() => loadBundle(simId!), [simId])

  if (loading) return <Loading />
  if (error || !data) return <ErrorNote error={error ?? 'Simulação não encontrada'} onRetry={reload} />
  const { simulation: sim, patient: p, klass, script } = data
  const iw = p.weight_kg != null ? Number(p.weight_kg) : null

  async function run() {
    if (!action) return
    setBusy(true)
    const { error } = await sb().rpc('set_simulation_status', { p_sim: sim.id, p_action: action })
    setBusy(false)
    if (error) return toast(errMsg(error), 'rose')
    toast(`Simulação: ${ACTIONS[action].label.toLowerCase()} feito`); setAction(null); reload()
  }

  return (
    <>
      <PageHeader eyebrow={<Link to={`/app/turmas/${klass.id}`} className="hover:underline">{klass.name}</Link>}
        title={data.student?.full_name || 'Estudante'}
        subtitle={<span className="inline-flex items-center gap-2">Paciente: {p.full_name} <Badge tone={sim.status === 'active' ? 'plum' : sim.status === 'paused' ? 'amber' : 'leaf'}>{sim.status === 'active' ? 'Em andamento' : sim.status === 'paused' ? 'Pausada' : 'Concluída'}</Badge></span>}
        actions={<>
          <Link to={`/app/relatorio/${sim.id}`}><Button variant="secondary" icon={<FileText className="size-4" />}>Relatório</Button></Link>
          {sim.status === 'active' && <Button variant="ghost" icon={<Pause className="size-4" />} onClick={() => setAction('pause')}>Pausar</Button>}
          {sim.status === 'paused' && <Button variant="ghost" icon={<Play className="size-4" />} onClick={() => setAction('resume')}>Retomar</Button>}
          {sim.status !== 'finished' && <Button variant="ghost" icon={<Square className="size-4" />} onClick={() => setAction('finish')}>Encerrar</Button>}
          <Button variant="ghost" icon={<RotateCcw className="size-4" />} onClick={() => setAction('restart')}>Reiniciar</Button>
        </>} />

      <Card className="mb-5 flex flex-col gap-4 p-5 sm:flex-row sm:items-center">
        <PatientAvatar a={p.avatar ?? {}} size={56} name={p.full_name} />
        <div className="flex-1"><MonthRail current={sim.current_month} total={klass.total_months} labMonths={klass.lab_months} finished={sim.status === 'finished'} /></div>
      </Card>
      <SummaryCards evolutions={data.evolutions} initialWeight={iw} />

      <div className="mt-5 grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <Card><CardHeader title="Peso e adesão" /><div className="p-4"><WeightAdherenceChart evolutions={data.evolutions} initialWeight={iw} /></div></Card>
        <Card>
          <CardHeader title="Roteiro do caso" subtitle="Visível só para professores" />
          {script ? (
            <dl className="grid gap-2 px-5 py-4 text-[0.86rem]">
              <div className="flex justify-between"><dt className="text-ink-soft">Perfil de adesão</dt><dd className="font-medium">{ADHERENCE_LABEL[script.adherence_profile]}</dd></div>
              <div><dt className="text-ink-soft">Barreiras</dt><dd className="mt-1 flex flex-wrap gap-1">{script.barriers.length ? script.barriers.map((b) => <Badge key={b} tone="amber">{BARRIERS[b]?.label ?? b}</Badge>) : 'Nenhuma'}</dd></div>
              <div><dt className="text-ink-soft">Eventos</dt><dd>{script.events.length ? script.events.map((e) => `M${e.month}: ${e.title}`).join(' · ') : 'Nenhum'}</dd></div>
              {script.success_criteria && <div><dt className="text-ink-soft">Critérios de sucesso</dt><dd className="whitespace-pre-line">{script.success_criteria}</dd></div>}
              {script.attention_points && <div><dt className="text-ink-soft">Pontos de atenção</dt><dd className="whitespace-pre-line">{script.attention_points}</dd></div>}
            </dl>
          ) : <p className="px-5 py-4 text-sm text-ink-soft">Caso sem roteiro.</p>}
        </Card>
      </div>

      <Tabs className="mt-6" value={tab} onChange={setTab} tabs={[{ id: 'linha', label: 'Mês a mês' }, { id: 'planos', label: `Planos (${data.plans.length})` }, { id: 'exames', label: 'Exames' }, { id: 'avaliacao', label: 'Avaliação' }, { id: 'conversa', label: 'Comentários' }]} />
      <div key={tab} className="rise mt-5">
        {tab === 'linha' && <Timeline evolutions={data.evolutions} consultations={data.consultations} plans={data.plans} />}
        {tab === 'planos' && (
          <Card>
            {data.plans.length ? <ul className="divide-y divide-line">{[...data.plans].reverse().map((v) => (
              <li key={v.id} className="px-5 py-3"><p className="text-[0.84rem] text-ink-soft"><Badge tone="plum">v{v.version}</Badge> mês {v.month} · {Math.round(Number(v.totals.kcal ?? 0))} kcal · P {Math.round(Number(v.totals.protein_g ?? 0))} g · {v.meals.length} refeições · meta {v.kcal_target ?? '—'} kcal</p><p className="mt-1 text-[0.92rem]">{v.justification}</p></li>
            ))}</ul> : <p className="px-5 py-4 text-sm text-ink-soft">Nenhuma versão salva ainda.</p>}
          </Card>
        )}
        {tab === 'exames' && <Card><LabsTable labs={data.labs} evolutions={data.evolutions} /></Card>}
        {tab === 'avaliacao' && <EvaluationForm data={data} onSaved={reload} />}
        {tab === 'conversa' && <Comments simulationId={sim.id} month={sim.current_month} />}
      </div>

      <Dialog open={!!action} onClose={() => setAction(null)} title={action ? `${ACTIONS[action].label} simulação` : ''}
        footer={<><Button variant="ghost" onClick={() => setAction(null)}>Cancelar</Button><Button variant={action === 'restart' ? 'danger' : 'primary'} loading={busy} onClick={run}>{action && ACTIONS[action].label}</Button></>}>
        <p className="text-sm text-ink-soft">{action && ACTIONS[action].msg}</p>
      </Dialog>
    </>
  )
}

function EvaluationForm({ data, onSaved }: { data: Bundle; onSaved: () => void }) {
  const { session } = useAuth()
  const toast = useToast()
  const e = data.evaluation
  const [scores, setScores] = useState<Record<string, number>>(e?.scores ?? {})
  const [grade, setGrade] = useState<string>(e?.grade != null ? String(e.grade) : '')
  const [strengths, setStrengths] = useState(e?.strengths ?? '')
  const [improvements, setImprovements] = useState(e?.improvements ?? '')
  const [feedback, setFeedback] = useState(e?.feedback ?? '')
  const [busy, setBusy] = useState(false)
  const vals = Object.values(scores)
  const avg = vals.length ? Math.round((vals.reduce((a, b) => a + b, 0) / vals.length) * 10) / 10 : null
  useEffect(() => { if (!e && avg != null) setGrade(String(avg)) }, [avg, e])

  async function save() {
    const g = grade === '' ? null : Number(grade.replace(',', '.'))
    if (g != null && (Number.isNaN(g) || g < 0 || g > 10)) return toast('A nota precisa estar entre 0 e 10.', 'rose')
    setBusy(true)
    const { error } = await sb().from('evaluations').upsert({ simulation_id: data.simulation.id, teacher_id: session!.user.id, scores, grade: g, strengths, improvements, feedback, updated_at: new Date().toISOString() }, { onConflict: 'simulation_id' })
    setBusy(false)
    if (error) return toast(errMsg(error), 'rose')
    toast('Avaliação salva e enviada ao estudante'); onSaved()
  }
  return (
    <Card className="p-5 sm:p-6">
      <p className="mb-4 text-[0.88rem] text-ink-soft">Avalie o raciocínio: as justificativas, as estratégias e os ajustes contam tanto quanto o desfecho simulado do paciente.</p>
      <div className="grid gap-5 sm:grid-cols-2">
        {RUBRIC.map((r) => (
          <div key={r.id}>
            <div className="flex justify-between text-[0.86rem]"><label htmlFor={`r-${r.id}`} className="font-medium">{r.label}</label><span className="font-semibold tabular text-plum-700">{scores[r.id] ?? '—'}</span></div>
            <input id={`r-${r.id}`} type="range" min={0} max={10} step={0.5} className="mt-1 w-full accent-plum-700" value={scores[r.id] ?? 5} onChange={(ev) => setScores((s) => ({ ...s, [r.id]: Number(ev.target.value) }))} />
            <p className="text-[0.76rem] text-ink-faint">{r.hint}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-4 border-t border-line pt-5">
        <div className="flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1.5 text-[0.84rem] font-medium">Nota final (0–10)
            <input className="h-10 w-28 rounded-md border border-line-strong px-3 tabular" inputMode="decimal" value={grade} onChange={(ev) => setGrade(ev.target.value)} />
          </label>
          {avg != null && <p className="pb-2.5 text-[0.82rem] text-ink-soft">Média dos critérios: {avg}</p>}
        </div>
        <TextAreaField label="Pontos fortes" value={strengths} onChange={(ev) => setStrengths(ev.target.value)} />
        <TextAreaField label="O que melhorar" value={improvements} onChange={(ev) => setImprovements(ev.target.value)} />
        <TextAreaField label="Feedback ao estudante" rows={4} value={feedback} onChange={(ev) => setFeedback(ev.target.value)} />
        <div className="flex justify-end"><Button loading={busy} onClick={save}>{e ? 'Atualizar avaliação' : 'Salvar avaliação'}</Button></div>
      </div>
    </Card>
  )
}
