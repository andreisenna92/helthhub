import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, ClipboardCheck, FileText, LineChart, Salad } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { useStudent } from '../../lib/student'
import { sb } from '../../lib/supabase'
import { errMsg } from '../../lib/hooks'
import { bmi } from '../../../supabase/functions/_shared/engine/nutrition.ts'
import { PatientAvatar } from '../../ui/Avatar'
import { Badge, Button, Card, CardHeader, Empty, ErrorNote, FictionNotice, Input, Loading, MonthRail, Notice, PageHeader, useToast } from '../../ui'
import { WeightAdherenceChart } from '../shared/SimViews'
import { EvaWelcome } from '../../eva/EvaWelcome'
import { EvaAssistant } from '../../eva/EvaAssistant'
import { studentTip } from '../../eva/tips'
import { dec } from '../../lib/format'

export default function StudentHome() {
  const { profile, refresh } = useAuth()
  const { data, loading, error, reload, noClass } = useStudent()
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const first = profile?.full_name.split(' ')[0] || 'estudante'

  if (noClass) return <JoinClass onJoined={async () => { await refresh() }} name={first} />
  if (loading) return <Loading />
  if (error || !data) return <ErrorNote error={error ?? 'Não foi possível carregar'} onRetry={reload} />

  if (!data.assignment || !data.patient || !data.simulation) {
    return (
      <>
        <PageHeader eyebrow={data.klass.name} title={`Olá, ${first}`} />
        <Card>
          <Empty icon={<EvaAssistant state="curious" size={56} />} title="Aguardando paciente"
            action={<Button loading={busy} onClick={async () => {
              setBusy(true)
              const { data: id, error } = await sb().rpc('request_patient', { p_class: data.klass.id })
              setBusy(false)
              if (error) return toast(errMsg(error), 'rose')
              if (id) { toast('Você recebeu um paciente!'); reload() } else toast('Ainda não há paciente livre. Seu professor já foi avisado.', 'plum')
            }}>Verificar de novo</Button>}>
            Ainda não há um paciente fictício livre nesta turma. Seu professor foi notificado e, quando liberar um caso, ele aparece aqui.
          </Empty>
        </Card>
      </>
    )
  }

  const { patient: p, simulation: sim, evolutions, plans, consultations, klass } = data
  const month = sim.current_month
  const last = evolutions.at(-1)
  const weight = last ? Number(last.weight_kg) : p.weight_kg
  const draft = consultations.find((c) => c.month === month && c.status === 'draft')
  const lastAlerts = last?.alerts ?? []

  let next: { title: string; body: string; to: string; cta: string; icon: typeof Salad }
  if (sim.status === 'finished') next = { title: 'Acompanhamento concluído', body: 'Os 12 meses foram concluídos. Revise a trajetória e exporte o relatório final.', to: '/app/relatorio', cta: 'Ver relatório final', icon: FileText }
  else if (!plans.length) next = { title: 'Monte o primeiro plano alimentar', body: 'Leia a anamnese e os exames, estime as necessidades e salve a versão 1 do plano com sua justificativa.', to: '/app/dieta', cta: 'Abrir construtor de dieta', icon: Salad }
  else if (!draft) next = { title: `Registre a consulta do mês ${month}`, body: 'Avalie o momento do paciente, escolha estratégias para as barreiras e justifique sua conduta.', to: '/app/consulta', cta: 'Começar consulta', icon: ClipboardCheck }
  else next = { title: `Finalize o mês ${month}`, body: 'A consulta está em rascunho. Revise e finalize para ver como o paciente responde no mês seguinte.', to: '/app/consulta', cta: 'Revisar e finalizar', icon: ClipboardCheck }

  return (
    <>
      <PageHeader eyebrow={klass.name} title={`Olá, ${first}`} subtitle="Seu paciente fictício está esperando a próxima decisão." />
      {(() => { const t = studentTip('/app', data); return <EvaWelcome state={t?.state ?? 'greeting'} title={`Oi, ${first}! Eu sou a Eva.`} text={t?.text ?? 'Estou por aqui para resumir os dados do seu paciente e lembrar o que falta em cada mês.'} /> })()}
      {sim.status === 'paused' && <Notice tone="amber" title="Simulação pausada pelo professor" className="mb-5">Você pode consultar os dados, mas não pode salvar planos nem finalizar meses até a retomada.</Notice>}

      <Card className="overflow-hidden">
        <div className="flex flex-col gap-5 bg-plum-950 p-5 text-white sm:flex-row sm:items-center sm:p-6">
          <PatientAvatar a={p.avatar ?? {}} size={84} name={p.full_name} />
          <div className="min-w-0 flex-1">
            <p className="text-[0.8rem] text-plum-200">Seu paciente</p>
            <h2 className="font-display text-[1.45rem] font-semibold tracking-tight">{p.full_name}</h2>
            <p className="text-[0.9rem] text-plum-200">{[p.age && `${p.age} anos`, p.occupation].filter(Boolean).join(' · ')}</p>
            <p className="mt-2 text-[0.9rem]">{p.primary_goal}</p>
          </div>
          <div className="grid grid-cols-3 gap-4 text-center sm:text-right">
            <div><p className="text-[0.74rem] text-plum-200">Mês</p><p className="font-display text-2xl font-semibold tabular">{month}<span className="text-base text-plum-200">/{klass.total_months}</span></p></div>
            <div><p className="text-[0.74rem] text-plum-200">Peso</p><p className="font-display text-2xl font-semibold tabular">{dec(weight, 1)}</p></div>
            <div><p className="text-[0.74rem] text-plum-200">IMC</p><p className="font-display text-2xl font-semibold tabular">{dec(bmi(weight, p.height_cm), 1)}</p></div>
          </div>
        </div>
        <div className="px-5 py-5 sm:px-6"><MonthRail current={month} total={klass.total_months} labMonths={klass.lab_months} finished={sim.status === 'finished'} /></div>
      </Card>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <Card className="flex flex-col p-5 sm:p-6">
          <div className="flex items-start gap-3">
            <div className="grid size-10 shrink-0 place-items-center rounded-md bg-lav-100 text-plum-700"><next.icon className="size-5" /></div>
            <div><p className="text-[0.8rem] font-medium text-plum-700">Próximo passo</p><h3 className="font-display text-lg font-semibold">{next.title}</h3><p className="mt-1 text-[0.9rem] text-ink-soft">{next.body}</p></div>
          </div>
          <Link to={next.to} className="mt-5 self-start"><Button icon={<ArrowRight className="size-4" />} disabled={sim.status === 'paused' && next.to !== '/app/relatorio'}>{next.cta}</Button></Link>
          {last && (
            <div className="mt-6 border-t border-line pt-4">
              <p className="text-[0.8rem] text-ink-soft">Relato do mês {last.month}</p>
              <blockquote className="mt-1 text-[0.95rem]">“{last.patient_report}”</blockquote>
              <div className="mt-2 flex flex-wrap gap-1.5">
                <Badge tone={last.adherence_pct >= 70 ? 'leaf' : last.adherence_pct >= 45 ? 'amber' : 'rose'}>Adesão {last.adherence_pct}%</Badge>
                {lastAlerts.map((a, i) => <Badge key={i} tone={a.level === 'alert' ? 'rose' : 'amber'}>{a.title}</Badge>)}
              </div>
            </div>
          )}
        </Card>
        <Card>
          <CardHeader title="Evolução" action={<Link to="/app/evolucao" className="inline-flex items-center gap-1 text-sm font-semibold text-plum-700"><LineChart className="size-4" />Detalhes</Link>} />
          <div className="p-4"><WeightAdherenceChart evolutions={evolutions} initialWeight={p.weight_kg} height={220} /></div>
        </Card>
      </div>
      <div className="mt-6"><FictionNotice compact /></div>
    </>
  )
}

function JoinClass({ onJoined, name }: { onJoined: () => Promise<void>; name: string }) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  const toast = useToast()
  async function submit(e: FormEvent) {
    e.preventDefault()
    setBusy(true); setErr(null)
    const { data, error } = await sb().rpc('join_class', { p_code: code.trim().toUpperCase() })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    toast(data?.assignment_id ? 'Você entrou na turma e recebeu um paciente!' : 'Você entrou na turma. Aguarde um paciente.')
    await onJoined()
  }
  return (
    <>
      <PageHeader title={`Olá, ${name}`} subtitle="Entre na sua turma com o código que o professor compartilhou." />
      <Card className="max-w-lg p-6">
        <form onSubmit={submit} className="flex flex-col gap-3">
          <label htmlFor="code" className="text-[0.84rem] font-medium">Código da turma</label>
          <div className="flex gap-2">
            <Input id="code" required maxLength={6} placeholder="K7QM2P" className="uppercase tracking-[0.2em]" value={code} onChange={(e) => setCode(e.target.value)} />
            <Button type="submit" loading={busy}>Entrar</Button>
          </div>
          {err && <p className="text-sm text-rose-600">{err}</p>}
          <p className="text-[0.8rem] text-ink-faint">Ao entrar você recebe automaticamente um paciente fictício diferente dos colegas.</p>
        </form>
      </Card>
    </>
  )
}
