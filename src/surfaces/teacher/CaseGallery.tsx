import { useMemo, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Copy, Dices, Pencil, Plus, Search, Trash2, UserRoundPlus } from 'lucide-react'
import { RandomCasesDialog } from './RandomCasesDialog'
import { sb } from '../../lib/supabase'
import { errMsg, must, useLoad } from '../../lib/hooks'
import { DIFFICULTY_LABEL, type CaseRow } from '../../lib/types'
import { PatientAvatar } from '../../ui/Avatar'
import { Badge, Button, Card, Empty, ErrorNote, Input, Loading, PageHeader, Select, useToast } from '../../ui'

type Row = CaseRow & { case_conditions: { condition_code: string; custom_name: string | null; condition_catalog: { name: string } | null }[]; assignments: { status: string }[] }

const STATUS_LABEL = { draft: { l: 'Rascunho', t: 'neutral' }, ready: { l: 'Pronto', t: 'leaf' }, archived: { l: 'Arquivado', t: 'amber' } } as const

export default function CaseGallery() {
  const toast = useToast()
  const nav = useNavigate()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [diff, setDiff] = useState('')
  const [randomOpen, setRandomOpen] = useState(false)
  const { data, error, loading, reload } = useLoad(async () =>
    must(await sb().from('cases').select('*, case_conditions(condition_code, custom_name, condition_catalog(name)), assignments(status)').order('updated_at', { ascending: false })) as Row[], [])

  const list = useMemo(() => (data ?? []).filter((c) =>
    (!status || c.status === status) && (!diff || c.difficulty === diff) &&
    (!q || (c.full_name + ' ' + c.case_conditions.map((x) => x.condition_catalog?.name).join(' ')).toLowerCase().includes(q.toLowerCase()))), [data, q, status, diff])

  async function duplicate(id: string) {
    const { data: newId, error } = await sb().rpc('duplicate_case', { p_case: id })
    if (error) return toast(errMsg(error), 'rose')
    toast('Cópia criada como rascunho'); nav(`/app/pacientes/${newId}`)
  }
  async function setCaseStatus(c: Row, s: CaseRow['status']) {
    const { error } = await sb().from('cases').update({ status: s }).eq('id', c.id)
    if (error) return toast(errMsg(error), 'rose')
    toast(s === 'ready' ? 'Paciente liberado para distribuição' : s === 'archived' ? 'Paciente arquivado' : 'Voltou para rascunho'); reload()
  }
  async function remove(c: Row) {
    if (!confirm(`Excluir “${c.full_name}”? Essa ação não pode ser desfeita.`)) return
    const { error, count } = await sb().from('cases').delete({ count: 'exact' }).eq('id', c.id)
    if (error || !count) return toast(error ? errMsg(error) : 'Pacientes já atribuídos não podem ser excluídos; arquive-o.', 'rose')
    toast('Paciente excluído'); reload()
  }

  return (
    <>
      <PageHeader title="Pacientes fictícios" subtitle="Casos criados pela sua instituição. Só os marcados como “Pronto” entram na distribuição automática."
        actions={<>
          <Button variant="secondary" icon={<Dices className="size-4" />} onClick={() => setRandomOpen(true)}>Gerar aleatórios</Button>
          <Link to="/app/pacientes/novo"><Button icon={<Plus className="size-4" />}>Novo paciente</Button></Link>
        </>} />
      <RandomCasesDialog open={randomOpen} onClose={() => setRandomOpen(false)} onDone={() => { setRandomOpen(false); reload() }} />
      <div className="mb-5 flex flex-wrap gap-2">
        <div className="relative min-w-56 flex-1">
          <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-ink-faint" />
          <Input aria-label="Buscar paciente ou condição" placeholder="Buscar por nome ou condição" className="pl-9" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <Select aria-label="Filtrar por situação" className="w-40" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">Todas as situações</option><option value="draft">Rascunho</option><option value="ready">Pronto</option><option value="archived">Arquivado</option>
        </Select>
        <Select aria-label="Filtrar por dificuldade" className="w-44" value={diff} onChange={(e) => setDiff(e.target.value)}>
          <option value="">Todas as dificuldades</option><option value="basic">Básico</option><option value="intermediate">Intermediário</option><option value="advanced">Avançado</option>
        </Select>
      </div>
      {loading ? <Loading /> : error ? <ErrorNote error={error} onRetry={reload} /> : !data!.length ? (
        <Card><Empty icon={<UserRoundPlus className="size-5" />} title="Nenhum paciente criado" action={<div className="flex flex-wrap justify-center gap-2"><Link to="/app/pacientes/novo"><Button>Criar o primeiro paciente</Button></Link><Button variant="secondary" icon={<Dices className="size-4" />} onClick={() => setRandomOpen(true)}>Gerar aleatórios</Button></div>}>Monte um caso em 7 etapas: identificação, avaliação corporal, condições, anamnese, exames, comportamento e critérios.</Empty></Card>
      ) : !list.length ? <p className="py-10 text-center text-ink-soft">Nenhum paciente com esses filtros.</p> : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {list.map((c) => {
            const inUse = c.assignments.some((a) => a.status === 'active')
            const st = STATUS_LABEL[c.status]
            return (
              <Card key={c.id} as="article" className="flex flex-col p-5 transition-shadow hover:shadow-[var(--shadow-lift)]">
                <div className="flex gap-4">
                  <PatientAvatar a={c.avatar ?? {}} size={64} name={c.full_name} />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-display font-semibold">{c.full_name || 'Sem nome'}</h3>
                    <p className="text-[0.84rem] text-ink-soft">{[c.age && `${c.age} anos`, c.occupation].filter(Boolean).join(' · ') || 'Identificação incompleta'}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      <Badge tone={st.t}>{st.l}</Badge>
                      <Badge tone="plum">{DIFFICULTY_LABEL[c.difficulty]}</Badge>
                      {inUse && <Badge tone="sky">Em uso</Badge>}
                    </div>
                  </div>
                </div>
                <p className="mt-3 line-clamp-2 min-h-[2.5em] text-[0.84rem] text-ink-soft">
                  {c.case_conditions.length ? c.case_conditions.map((x) => x.custom_name || x.condition_catalog?.name).join(', ') : 'Sem condições cadastradas'}
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-1 border-t border-line pt-3">
                  <Link to={`/app/pacientes/${c.id}`}><Button size="sm" variant="soft" icon={<Pencil className="size-3.5" />}>Editar</Button></Link>
                  <Button size="sm" variant="ghost" icon={<Copy className="size-3.5" />} onClick={() => duplicate(c.id)}>Duplicar</Button>
                  {c.status === 'ready' ? <Button size="sm" variant="ghost" onClick={() => setCaseStatus(c, 'archived')}>Arquivar</Button>
                    : c.status === 'archived' ? <Button size="sm" variant="ghost" onClick={() => setCaseStatus(c, 'draft')}>Reativar</Button> : null}
                  {!inUse && !c.assignments.length && <Button size="sm" variant="ghost" className="ml-auto" onClick={() => remove(c)} aria-label={`Excluir ${c.full_name}`}><Trash2 className="size-3.5" /></Button>}
                </div>
              </Card>
            )
          })}
        </div>
      )}
    </>
  )
}
