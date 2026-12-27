import { useState, type FormEvent } from 'react'
import { LogOut } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { sb } from '../../lib/supabase'
import { errMsg } from '../../lib/hooks'
import { Badge, Button, Card, CardHeader, FictionNotice, PageHeader, TextField, useToast } from '../../ui'

export default function ProfilePage() {
  const { profile, session, role, classes, institutions, refresh, signOut } = useAuth()
  const toast = useToast()
  const [name, setName] = useState(profile?.full_name ?? '')
  const [pwd, setPwd] = useState('')
  const [busy, setBusy] = useState<'name' | 'pwd' | null>(null)
  async function saveName(e: FormEvent) {
    e.preventDefault()
    setBusy('name')
    const { error } = await sb().from('profiles').update({ full_name: name.trim() }).eq('id', session!.user.id)
    setBusy(null)
    if (error) return toast(errMsg(error), 'rose')
    toast('Nome atualizado'); refresh()
  }
  async function savePwd(e: FormEvent) {
    e.preventDefault()
    if (pwd.length < 8) return toast('A senha precisa ter pelo menos 8 caracteres.', 'rose')
    setBusy('pwd')
    const { error } = await sb().auth.updateUser({ password: pwd })
    setBusy(null)
    if (error) return toast(errMsg(error), 'rose')
    setPwd(''); toast('Senha alterada')
  }
  return (
    <>
      <PageHeader title="Perfil" subtitle={session?.user.email} actions={<Button variant="secondary" icon={<LogOut className="size-4" />} onClick={signOut}>Sair</Button>} />
      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader title="Seus dados" />
          <form onSubmit={saveName} className="grid gap-3 p-5"><TextField label="Nome completo" required value={name} onChange={(e) => setName(e.target.value)} /><Button type="submit" loading={busy === 'name'} className="justify-self-start">Salvar nome</Button></form>
          <form onSubmit={savePwd} className="grid gap-3 border-t border-line p-5"><TextField label="Nova senha" type="password" autoComplete="new-password" value={pwd} onChange={(e) => setPwd(e.target.value)} hint="Mínimo de 8 caracteres." /><Button type="submit" variant="secondary" loading={busy === 'pwd'} className="justify-self-start">Alterar senha</Button></form>
        </Card>
        <Card>
          <CardHeader title="Vínculos" />
          <ul className="divide-y divide-line text-sm">
            <li className="flex justify-between px-5 py-3"><span>Perfil</span><Badge tone="plum">{role === 'teacher' ? 'Professor' : 'Estudante'}</Badge></li>
            {institutions.map((i) => <li key={i.institution_id} className="flex justify-between px-5 py-3"><span>{i.institutions.name}</span><Badge>{i.role === 'admin' ? 'Administrador' : 'Professor'}</Badge></li>)}
            {classes.map((c) => <li key={c.class_id} className="flex justify-between px-5 py-3"><span>{c.classes.name}</span><Badge>{c.role === 'teacher' ? 'Professor' : 'Estudante'}</Badge></li>)}
          </ul>
          <div className="p-5"><FictionNotice /></div>
        </Card>
      </div>
    </>
  )
}
