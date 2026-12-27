import { useState, type FormEvent } from 'react'
import { UserPlus } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { sb } from '../../lib/supabase'
import { errMsg, must, useLoad } from '../../lib/hooks'
import { Badge, Button, Card, CardHeader, ErrorNote, Field, Input, Loading, Notice, PageHeader, Select, useToast } from '../../ui'

export default function Institution() {
  const { institutions, classes, isAdmin } = useAuth()
  const toast = useToast()
  const inst = institutions.find((i) => i.role === 'admin') ?? institutions[0]
  const [email, setEmail] = useState('')
  const [cls, setCls] = useState('')
  const [busy, setBusy] = useState(false)
  const { data, error, loading, reload } = useLoad(async () => {
    if (!inst) return null
    const [m, c] = await Promise.all([
      sb().from('institution_members').select('user_id, role, created_at, profiles(full_name)').eq('institution_id', inst.institution_id),
      sb().from('classes').select('id,name,term,join_code').eq('institution_id', inst.institution_id).order('created_at'),
    ])
    return { members: must(m) as unknown as { user_id: string; role: string; created_at: string; profiles: { full_name: string } | null }[], classes: must(c) as { id: string; name: string; term: string | null; join_code: string }[] }
  }, [inst?.institution_id])

  if (!inst) return <Notice tone="amber">Você não está vinculado a uma instituição.</Notice>
  async function add(e: FormEvent) {
    e.preventDefault()
    setBusy(true)
    const { error } = await sb().rpc('add_teacher', { p_institution: inst!.institution_id, p_email: email.trim(), p_class: cls || null })
    setBusy(false)
    if (error) return toast(errMsg(error), 'rose')
    toast('Professor adicionado'); setEmail(''); reload()
  }
  return (
    <>
      <PageHeader title={inst.institutions.name} subtitle="Professores e turmas da instituição." />
      {loading ? <Loading /> : error ? <ErrorNote error={error} onRetry={reload} /> : (
        <div className="grid gap-6 lg:grid-cols-2">
          <Card>
            <CardHeader title="Professores" />
            <ul className="divide-y divide-line">{data!.members.map((m) => <li key={m.user_id} className="flex items-center justify-between px-5 py-3 text-sm"><span>{m.profiles?.full_name || 'Sem nome'}</span><Badge tone={m.role === 'admin' ? 'plum' : 'neutral'}>{m.role === 'admin' ? 'Administrador' : 'Professor'}</Badge></li>)}</ul>
            {isAdmin && (
              <form onSubmit={add} className="grid gap-3 border-t border-line p-5">
                <p className="text-[0.84rem] text-ink-soft">A pessoa precisa ter criado uma conta no Clinova. Depois de adicionada, ela pode criar pacientes e acompanhar as turmas escolhidas.</p>
                <Field label="E-mail da conta" htmlFor="tmail"><Input id="tmail" type="email" required value={email} onChange={(e) => setEmail(e.target.value)} /></Field>
                <Field label="Também acompanhar a turma" htmlFor="tcls"><Select id="tcls" value={cls} onChange={(e) => setCls(e.target.value)}><option value="">Nenhuma por enquanto</option>{data!.classes.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}</Select></Field>
                <Button type="submit" loading={busy} icon={<UserPlus className="size-4" />} className="justify-self-start">Adicionar professor</Button>
              </form>
            )}
          </Card>
          <Card>
            <CardHeader title="Turmas" />
            <ul className="divide-y divide-line">{data!.classes.map((c) => <li key={c.id} className="flex items-center justify-between px-5 py-3 text-sm"><span>{c.name} <span className="text-ink-faint">{c.term}</span></span><span className="flex items-center gap-2"><span className="font-mono tracking-widest text-plum-800">{c.join_code}</span>{classes.some((k) => k.class_id === c.id) ? <Badge tone="leaf">Você acompanha</Badge> : null}</span></li>)}</ul>
          </Card>
        </div>
      )}
    </>
  )
}
