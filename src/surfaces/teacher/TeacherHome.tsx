import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { AlertTriangle, ArrowRight, Copy, Plus, Users } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { sb } from '../../lib/supabase'
import { errMsg, must, useLoad } from '../../lib/hooks'
import type { ClassRow, OverviewRow } from '../../lib/types'
import { EvaWelcome } from '../../eva/EvaWelcome'
import { Badge, Button, Card, CardHeader, Dialog, Empty, ErrorNote, Loading, PageHeader, Stat, TextField, useToast } from '../../ui'

type ClassStats = { klass: ClassRow; rows: OverviewRow[] }

export default function TeacherHome() {
  const { classes, institutions, profile, refresh } = useAuth()
  const toast = useToast()
  const teacherClasses = classes.filter((c) => c.role === 'teacher').map((c) => c.classes)
  const [open, setOpen] = useState(false)

  const { data, error, loading, reload } = useLoad(async () => {
    const [stats, cases] = await Promise.all([
      Promise.all(teacherClasses.map(async (k) => ({ klass: k, rows: must(await sb().rpc('class_overview', { p_class: k.id })) as OverviewRow[] }))),
      sb().from('cases').select('id,status', { count: 'exact' }),
    ])
    return { stats: stats as ClassStats[], ready: (cases.data ?? []).filter((c) => c.status === 'ready').length, totalCases: cases.data?.length ?? 0 }
  }, [teacherClasses.map((c) => c.id).join()])

  const all = data?.stats.flatMap((s) => s.rows) ?? []
  const withSim = all.filter((r) => r.simulation_id)
  const avgAdh = withSim.filter((r) => r.last_adherence != null)
  const adherence = avgAdh.length ? Math.round(avgAdh.reduce((a, r) => a + (r.last_adherence ?? 0), 0) / avgAdh.length) : null
  const waiting = all.filter((r) => !r.assignment_id).length
  const alerts = all.filter((r) => r.alerts_last > 0).length
  const toReview = withSim.filter((r) => r.sim_status === 'finished' && r.grade == null).length

  return (
    <>
      <PageHeader
        eyebrow={institutions[0]?.institutions.name}
        title={`Olá, ${profile?.full_name.split(' ')[0] || 'professor'}`}
        subtitle="Acompanhe suas turmas, os pacientes disponíveis e quem precisa de atenção agora."
        actions={<>
          <Link to="/app/pacientes/novo"><Button icon={<Plus className="size-4" />}>Novo paciente</Button></Link>
          <Button variant="secondary" onClick={() => setOpen(true)} disabled={!institutions.length}>Nova turma</Button>
        </>}
      />
      {loading ? <Loading /> : error ? <ErrorNote error={error} onRetry={reload} /> : (
        <>
          <EvaWelcome state={alerts || toReview ? 'warning' : 'greeting'} title={`Oi, ${profile?.full_name.split(' ')[0] || 'professor'}! Eu sou a Eva.`}
            text={alerts || toReview || waiting ? [alerts && `${alerts} estudante(s) com alerta no último mês`, toReview && `${toReview} simulação(ões) aguardando avaliação`, waiting && `${waiting} estudante(s) sem paciente`].filter(Boolean).join(' · ') + '.' : 'Nada urgente nas suas turmas agora. Posso resumir qualquer acompanhamento quando você abrir.'} />
          <div className="grid grid-cols-2 gap-3 lg:grid-cols-5">
            <Stat label="Estudantes" value={all.length} hint={`${teacherClasses.length} turma(s)`} />
            <Stat label="Simulações ativas" value={withSim.filter((r) => r.sim_status === 'active').length} />
            <Stat label="Adesão média (último mês)" value={adherence != null ? `${adherence}%` : '—'} hint={adherence == null ? 'Nenhum mês concluído ainda' : undefined} />
            <Stat label="Pacientes prontos" value={data!.ready} hint={`${data!.totalCases} no total`} />
            <Stat label="Aguardando paciente" value={waiting} tone={waiting ? 'amber' : undefined} hint={waiting ? 'Crie casos e distribua' : 'Todos atendidos'} />
          </div>

          {(alerts > 0 || toReview > 0 || waiting > 0) && (
            <Card className="mt-6">
              <CardHeader title="Precisa de atenção" />
              <ul className="divide-y divide-line">
                {all.filter((r) => r.alerts_last > 0).map((r) => (
                  <li key={r.student_id} className="flex items-center gap-3 px-5 py-3 text-sm">
                    <AlertTriangle className="size-4 text-rose-600" aria-hidden />
                    <span className="flex-1"><strong>{r.student_name}</strong> — {r.case_name}: {r.alerts_last} alerta(s) no mês {r.current_month}</span>
                    <Link className="font-semibold text-plum-700" to={`/app/acompanhamento/${r.simulation_id}`}>Abrir</Link>
                  </li>
                ))}
                {withSim.filter((r) => r.sim_status === 'finished' && r.grade == null).map((r) => (
                  <li key={r.student_id + 'f'} className="flex items-center gap-3 px-5 py-3 text-sm">
                    <Badge tone="leaf">Concluída</Badge>
                    <span className="flex-1"><strong>{r.student_name}</strong> terminou os 12 meses e aguarda avaliação.</span>
                    <Link className="font-semibold text-plum-700" to={`/app/acompanhamento/${r.simulation_id}`}>Avaliar</Link>
                  </li>
                ))}
                {waiting > 0 && (
                  <li className="flex items-center gap-3 px-5 py-3 text-sm">
                    <Badge tone="amber">Sem paciente</Badge>
                    <span className="flex-1">{waiting} estudante(s) aguardando paciente. Marque casos como prontos e use “Distribuir pendentes” na turma.</span>
                  </li>
                )}
              </ul>
            </Card>
          )}

          <h2 className="mt-10 mb-3 font-display text-lg font-semibold">Turmas</h2>
          {!teacherClasses.length ? (
            <Card><Empty icon={<Users className="size-5" />} title="Nenhuma turma ainda" action={<Button onClick={() => setOpen(true)}>Criar turma</Button>}>Crie uma turma para receber um código de entrada e compartilhar com os estudantes.</Empty></Card>
          ) : (
            <div className="grid gap-4 md:grid-cols-2">
              {data!.stats.map(({ klass, rows }) => {
                const active = rows.filter((r) => r.sim_status === 'active').length
                const avgMonth = rows.filter((r) => r.current_month != null)
                return (
                  <Card key={klass.id} as="article" className="flex flex-col p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <h3 className="font-display text-[1.05rem] font-semibold">{klass.name}</h3>
                        <p className="text-[0.84rem] text-ink-soft">{klass.term || 'Sem período'} · {rows.length} estudante(s) · {active} ativa(s)</p>
                      </div>
                      <button className="inline-flex items-center gap-1.5 rounded-md bg-lav-100 px-2.5 py-1.5 font-mono text-[0.86rem] font-semibold tracking-[0.15em] text-plum-800 hover:bg-plum-200"
                        onClick={() => { navigator.clipboard.writeText(klass.join_code); toast('Código copiado') }} aria-label={`Copiar código ${klass.join_code}`}>
                        {klass.join_code} <Copy className="size-3.5" />
                      </button>
                    </div>
                    <p className="mt-3 text-[0.84rem] text-ink-soft">
                      {avgMonth.length ? `Mês médio da turma: ${Math.round(avgMonth.reduce((a, r) => a + (r.current_month ?? 0), 0) / avgMonth.length)} de ${klass.total_months}` : 'Nenhuma simulação iniciada.'}
                    </p>
                    <Link to={`/app/turmas/${klass.id}`} className="mt-4 inline-flex items-center gap-1 self-start text-sm font-semibold text-plum-700">Abrir turma <ArrowRight className="size-4" /></Link>
                  </Card>
                )
              })}
            </div>
          )}
        </>
      )}
      <NewClassDialog open={open} onClose={() => setOpen(false)} institutionId={institutions[0]?.institution_id} onCreated={async () => { setOpen(false); toast('Turma criada'); await refresh(); reload() }} />
    </>
  )
}

function NewClassDialog({ open, onClose, institutionId, onCreated }: { open: boolean; onClose: () => void; institutionId?: string; onCreated: () => void }) {
  const [name, setName] = useState('')
  const [term, setTerm] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (!institutionId) return
    setBusy(true); setErr(null)
    const { error } = await sb().rpc('create_class', { p_institution: institutionId, p_name: name.trim(), p_term: term.trim() || null })
    setBusy(false)
    if (error) setErr(errMsg(error)); else { setName(''); setTerm(''); onCreated() }
  }
  return (
    <Dialog open={open} onClose={onClose} title="Nova turma">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <TextField label="Nome da turma" required value={name} onChange={(e) => setName(e.target.value)} />
        <TextField label="Período" placeholder="2027.1" value={term} onChange={(e) => setTerm(e.target.value)} />
        <p className="text-[0.82rem] text-ink-soft">A simulação dura 12 meses, com exames nos meses 0, 3, 6, 9 e 12.</p>
        {err && <p className="text-sm text-rose-600">{err}</p>}
        <div className="flex justify-end gap-2"><Button type="button" variant="ghost" onClick={onClose}>Cancelar</Button><Button type="submit" loading={busy}>Criar turma</Button></div>
      </form>
    </Dialog>
  )
}
