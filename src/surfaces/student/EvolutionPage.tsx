import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { FileText, Send } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { useStudent } from '../../lib/student'
import { sb } from '../../lib/supabase'
import { errMsg, useLoad } from '../../lib/hooks'
import type { CommentRow } from '../../lib/types'
import { Button, Card, CardHeader, Empty, ErrorNote, Loading, MonthRail, PageHeader, Tabs, Textarea, useToast } from '../../ui'
import { LabsTable, SummaryCards, Timeline, WeightAdherenceChart } from '../shared/SimViews'

export default function EvolutionPage() {
  const { data, loading, error, reload } = useStudent()
  const [tab, setTab] = useState<'linha' | 'exames' | 'conversa'>('linha')
  if (loading) return <Loading />
  if (error) return <ErrorNote error={error} onRetry={reload} />
  if (!data?.patient || !data.simulation) return <Card><Empty title="Sem paciente atribuído" /></Card>
  const { simulation: sim, patient: p } = data
  return (
    <>
      <PageHeader title="Evolução" subtitle={`${p.full_name} · ${data.evolutions.length} de ${data.klass.total_months} meses concluídos`}
        actions={<Link to="/app/relatorio"><Button variant="secondary" icon={<FileText className="size-4" />}>Relatório</Button></Link>} />
      <Card className="mb-5 px-5 py-4"><MonthRail current={sim.current_month} total={data.klass.total_months} labMonths={data.klass.lab_months} finished={sim.status === 'finished'} /></Card>
      <SummaryCards evolutions={data.evolutions} initialWeight={p.weight_kg != null ? Number(p.weight_kg) : null} />
      <Card className="mt-5"><CardHeader title="Peso e adesão" /><div className="p-4"><WeightAdherenceChart evolutions={data.evolutions} initialWeight={p.weight_kg != null ? Number(p.weight_kg) : null} /></div></Card>
      <Tabs className="mt-6" value={tab} onChange={setTab} tabs={[{ id: 'linha', label: 'Mês a mês' }, { id: 'exames', label: 'Exames' }, { id: 'conversa', label: 'Professor' }]} />
      <div key={tab} className="rise mt-5">
        {tab === 'linha' && <Timeline evolutions={data.evolutions} consultations={data.consultations} plans={data.plans} />}
        {tab === 'exames' && <Card><LabsTable labs={data.labs} evolutions={data.evolutions} /></Card>}
        {tab === 'conversa' && <Comments simulationId={sim.id} month={sim.current_month} />}
      </div>
    </>
  )
}

export function Comments({ simulationId, month }: { simulationId: string; month: number }) {
  const { session } = useAuth()
  const toast = useToast()
  const [body, setBody] = useState('')
  const [busy, setBusy] = useState(false)
  const { data, loading, error, reload } = useLoad(async () => {
    const r = await sb().from('comments').select('*, profiles(full_name)').eq('simulation_id', simulationId).order('created_at')
    if (r.error) throw r.error
    return r.data as CommentRow[]
  }, [simulationId])
  async function send(e: FormEvent) {
    e.preventDefault()
    if (!body.trim()) return
    setBusy(true)
    const { error } = await sb().from('comments').insert({ simulation_id: simulationId, month, author_id: session!.user.id, body: body.trim() })
    setBusy(false)
    if (error) return toast(errMsg(error), 'rose')
    setBody(''); reload()
  }
  return (
    <Card>
      <CardHeader title="Comentários" subtitle="Conversa entre estudante e professor sobre este acompanhamento." />
      {loading ? <Loading /> : error ? <div className="p-4"><ErrorNote error={error} /></div> : (
        <ul className="grid gap-3 p-5">
          {!data!.length && <li className="text-sm text-ink-soft">Nenhum comentário ainda.</li>}
          {data!.map((c) => {
            const mine = c.author_id === session?.user.id
            return (
              <li key={c.id} className={mine ? 'ml-auto max-w-[85%]' : 'max-w-[85%]'}>
                <div className={mine ? 'rounded-lg rounded-br-sm bg-plum-700 px-4 py-2.5 text-white' : 'rounded-lg rounded-bl-sm bg-lav-100 px-4 py-2.5'}>
                  <p className="text-[0.9rem] whitespace-pre-line">{c.body}</p>
                </div>
                <p className={`mt-1 text-[0.72rem] text-ink-faint ${mine ? 'text-right' : ''}`}>{c.profiles?.full_name ?? ''} · {c.month != null ? `mês ${c.month} · ` : ''}{new Date(c.created_at).toLocaleString('pt-BR')}</p>
              </li>
            )
          })}
        </ul>
      )}
      <form onSubmit={send} className="flex gap-2 border-t border-line p-4">
        <Textarea aria-label="Escrever comentário" rows={2} placeholder="Escreva um comentário" value={body} onChange={(e) => setBody(e.target.value)} />
        <Button type="submit" loading={busy} aria-label="Enviar comentário" icon={<Send className="size-4" />} className="self-end">Enviar</Button>
      </form>
    </Card>
  )
}
