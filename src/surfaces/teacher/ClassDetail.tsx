import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Copy, Shuffle, UserMinus, Users } from 'lucide-react'
import { sb } from '../../lib/supabase'
import { errMsg, must, useLoad } from '../../lib/hooks'
import { DIFFICULTY_LABEL, type ClassRow, type OverviewRow } from '../../lib/types'
import { Badge, Button, Card, CardHeader, Dialog, Empty, ErrorNote, Loading, Meter, PageHeader, Select, useToast } from '../../ui'
import { dec } from '../../lib/format'

const STATUS: Record<string, { label: string; tone: 'leaf' | 'amber' | 'plum' }> = {
  active: { label: 'Em andamento', tone: 'plum' }, paused: { label: 'Pausada', tone: 'amber' }, finished: { label: 'Concluída', tone: 'leaf' },
}

export default function ClassDetail() {
  const { classId } = useParams()
  const toast = useToast()
  const [reassign, setReassign] = useState<OverviewRow | null>(null)
  const [busy, setBusy] = useState(false)

  const { data, error, loading, reload } = useLoad(async () => {
    const [k, rows, log, cases] = await Promise.all([
      sb().from('classes').select('*').eq('id', classId!).single(),
      sb().rpc('class_overview', { p_class: classId }),
      sb().from('activity_log').select('id,action,entity,created_at,details').eq('class_id', classId!).order('created_at', { ascending: false }).limit(12),
      sb().from('cases').select('id,full_name,difficulty,status,class_id').eq('status', 'ready'),
    ])
    return { klass: must(k) as ClassRow, rows: must(rows) as OverviewRow[], log: log.data ?? [], ready: (cases.data ?? []) as { id: string; full_name: string; difficulty: keyof typeof DIFFICULTY_LABEL; class_id: string | null }[] }
  }, [classId])

  if (loading) return <Loading />
  if (error || !data) return <ErrorNote error={error ?? 'Turma não encontrada'} onRetry={reload} />
  const { klass, rows } = data
  const assignedCases = new Set(rows.map((r) => r.case_id).filter(Boolean))
  const free = data.ready.filter((c) => !assignedCases.has(c.id) && (c.class_id === klass.id || c.class_id === null))
  const pending = rows.filter((r) => !r.assignment_id).length

  async function assignPending() {
    setBusy(true)
    const { data: n, error } = await sb().rpc('assign_pending', { p_class: klass.id })
    setBusy(false)
    if (error) return toast(errMsg(error), 'rose')
    toast(n ? `${n} estudante(s) receberam paciente` : 'Nenhum paciente livre para distribuir', n ? 'leaf' : 'plum')
    reload()
  }
  async function removeStudent(r: OverviewRow) {
    if (!confirm(`Remover ${r.student_name} da turma? O histórico da simulação continua salvo.`)) return
    const { error } = await sb().from('class_members').delete().eq('class_id', klass.id).eq('user_id', r.student_id)
    if (error) return toast(errMsg(error), 'rose')
    toast('Estudante removido'); reload()
  }

  return (
    <>
      <PageHeader
        eyebrow={<Link to="/app" className="hover:underline">Início</Link>}
        title={klass.name}
        subtitle={`${klass.term ? klass.term + ' · ' : ''}${rows.length} estudante(s) · simulação de ${klass.total_months} meses, exames nos meses ${klass.lab_months.join(', ')}.`}
        actions={<>
          <Button variant="soft" icon={<Copy className="size-4" />} onClick={() => { navigator.clipboard.writeText(klass.join_code); toast('Código copiado') }}>
            Código {klass.join_code}
          </Button>
          <Button variant="secondary" icon={<Shuffle className="size-4" />} loading={busy} onClick={assignPending} disabled={!pending}>Distribuir pendentes ({pending})</Button>
        </>}
      />
      <p className="mb-4 text-[0.86rem] text-ink-soft">{free.length} paciente(s) pronto(s) e livre(s) para esta turma. <Link className="font-semibold text-plum-700" to="/app/pacientes">Gerenciar pacientes</Link></p>

      <Card>
        <CardHeader title="Estudantes e pacientes" subtitle="Cada estudante tem um paciente diferente. A adesão e o peso são do último mês concluído." />
        {!rows.length ? (
          <Empty icon={<Users className="size-5" />} title="Ninguém entrou ainda">Compartilhe o código <strong>{klass.join_code}</strong>. Cada estudante recebe um paciente automaticamente ao entrar.</Empty>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="text-left text-[0.78rem] text-ink-faint">
                <tr className="border-b border-line">
                  <th className="px-5 py-2.5 font-medium">Estudante</th><th className="px-3 py-2.5 font-medium">Paciente</th>
                  <th className="px-3 py-2.5 font-medium">Mês</th><th className="px-3 py-2.5 font-medium">Adesão</th>
                  <th className="px-3 py-2.5 font-medium">Peso</th><th className="px-3 py-2.5 font-medium">Nota</th><th className="px-5 py-2.5" />
                </tr>
              </thead>
              <tbody className="divide-y divide-line">
                {rows.map((r) => {
                  const st = r.sim_status ? STATUS[r.sim_status] : null
                  const delta = r.last_weight != null && r.initial_weight != null ? Number(r.last_weight) - Number(r.initial_weight) : null
                  return (
                    <tr key={r.student_id} className="hover:bg-lav-50/60">
                      <td className="px-5 py-3 font-medium">{r.student_name || 'Sem nome'}</td>
                      <td className="px-3 py-3">
                        {r.case_name ? <div className="flex flex-col"><span>{r.case_name}</span><span className="text-[0.76rem] text-ink-faint">{DIFFICULTY_LABEL[r.difficulty as keyof typeof DIFFICULTY_LABEL]}</span></div> : <Badge tone="amber">Aguardando</Badge>}
                      </td>
                      <td className="px-3 py-3 tabular">{r.current_month != null ? <div className="flex items-center gap-2">{r.current_month}/{klass.total_months} {st && <Badge tone={st.tone}>{st.label}</Badge>}</div> : '—'}</td>
                      <td className="px-3 py-3">
                        {r.last_adherence != null ? <div className="flex w-28 items-center gap-2"><Meter value={r.last_adherence} label="Adesão" tone={r.last_adherence >= 70 ? 'leaf' : r.last_adherence >= 45 ? 'amber' : 'rose'} /><span className="tabular text-[0.8rem]">{r.last_adherence}%</span></div> : '—'}
                      </td>
                      <td className="px-3 py-3 tabular">{r.last_weight != null ? <>{dec(Number(r.last_weight), 1)} kg <span className="text-[0.76rem] text-ink-faint">({delta! > 0 ? '+' : ''}{dec(delta!, 1)})</span></> : '—'}</td>
                      <td className="px-3 py-3 tabular">{r.grade ?? '—'}</td>
                      <td className="px-5 py-3">
                        <div className="flex justify-end gap-1">
                          {r.simulation_id && <Link to={`/app/acompanhamento/${r.simulation_id}`}><Button size="sm" variant="soft">Acompanhar</Button></Link>}
                          {r.assignment_id && <Button size="sm" variant="ghost" onClick={() => setReassign(r)}>Redistribuir</Button>}
                          <Button size="sm" variant="ghost" onClick={() => removeStudent(r)} aria-label={`Remover ${r.student_name}`}><UserMinus className="size-4" /></Button>
                        </div>
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      <Card className="mt-6">
        <CardHeader title="Atividade recente" />
        {data.log.length ? (
          <ul className="divide-y divide-line text-sm">
            {data.log.map((l) => (
              <li key={l.id} className="flex justify-between gap-3 px-5 py-2.5">
                <span>{ACTION[l.action] ?? l.action}</span>
                <time className="text-[0.8rem] text-ink-faint">{new Date(l.created_at).toLocaleString('pt-BR')}</time>
              </li>
            ))}
          </ul>
        ) : <p className="px-5 py-4 text-sm text-ink-soft">Sem atividade registrada.</p>}
      </Card>

      <ReassignDialog row={reassign} free={free} onClose={() => setReassign(null)} onDone={() => { setReassign(null); toast('Paciente redistribuído'); reload() }} />
    </>
  )
}

const ACTION: Record<string, string> = {
  assign: 'Paciente atribuído a um estudante', reassign: 'Paciente redistribuído', pause: 'Simulação pausada', resume: 'Simulação retomada',
  finish: 'Simulação encerrada', restart: 'Simulação reiniciada', add_teacher: 'Professor adicionado', month: 'Mês concluído por um estudante',
}

function ReassignDialog({ row, free, onClose, onDone }: { row: OverviewRow | null; free: { id: string; full_name: string; difficulty: keyof typeof DIFFICULTY_LABEL }[]; onClose: () => void; onDone: () => void }) {
  const [target, setTarget] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  async function go() {
    if (!row?.assignment_id) return
    setBusy(true); setErr(null)
    const { error } = await sb().rpc('reassign_patient', { p_assignment: row.assignment_id, p_case: target || null })
    setBusy(false)
    if (error) setErr(errMsg(error)); else { setTarget(''); onDone() }
  }
  return (
    <Dialog open={!!row} onClose={onClose} title="Redistribuir paciente"
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button variant="danger" loading={busy} onClick={go}>Redistribuir</Button></>}>
      <p className="text-sm text-ink-soft"><strong className="text-ink">{row?.student_name}</strong> está com <strong className="text-ink">{row?.case_name}</strong>. A simulação atual será encerrada (o histórico continua salvo) e uma nova começa no mês 0.</p>
      <label className="mt-4 block text-[0.84rem] font-medium" htmlFor="target">Novo paciente</label>
      <Select id="target" className="mt-1.5" value={target} onChange={(e) => setTarget(e.target.value)}>
        <option value="">Escolher automaticamente (equilibra a dificuldade)</option>
        {free.map((c) => <option key={c.id} value={c.id}>{c.full_name} · {DIFFICULTY_LABEL[c.difficulty]}</option>)}
      </Select>
      {!free.length && <p className="mt-2 text-[0.8rem] text-amber-600">Nenhum paciente pronto e livre agora; a escolha automática pode deixar o estudante sem paciente.</p>}
      {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
    </Dialog>
  )
}
