import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useAuth } from '../../lib/auth'
import { sb } from '../../lib/supabase'
import { errMsg } from '../../lib/hooks'
import { Button, Notice, TextField, useToast } from '../../ui'

export default function ResetPassword() {
  const { session, loading } = useAuth()
  const nav = useNavigate()
  const toast = useToast()
  const [pwd, setPwd] = useState('')
  const [pwd2, setPwd2] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pwd.length < 8) return setErr('A senha precisa ter pelo menos 8 caracteres.')
    if (pwd !== pwd2) return setErr('As senhas não conferem.')
    setBusy(true); setErr(null)
    const { error } = await sb().auth.updateUser({ password: pwd })
    setBusy(false)
    if (error) return setErr(errMsg(error))
    toast('Senha alterada'); nav('/app', { replace: true })
  }
  return (
    <section className="mx-auto max-w-md px-4 py-16">
      <h1 className="font-display text-[1.8rem] font-semibold tracking-tight">Criar nova senha</h1>
      {loading ? <p className="mt-4 text-ink-soft">Validando o link…</p> : !session ? (
        <Notice tone="amber" className="mt-5" title="Link inválido ou expirado">Peça um novo link em <Link className="font-semibold text-plum-700" to="/entrar">Entrar → Esqueci minha senha</Link>.</Notice>
      ) : (
        <form onSubmit={submit} className="mt-6 flex flex-col gap-4 rounded-xl border border-line bg-white p-6">
          <TextField label="Nova senha" type="password" autoComplete="new-password" required value={pwd} onChange={(e) => setPwd(e.target.value)} hint="Mínimo de 8 caracteres." />
          <TextField label="Repita a nova senha" type="password" autoComplete="new-password" required value={pwd2} onChange={(e) => setPwd2(e.target.value)} />
          {err && <Notice tone="rose">{err}</Notice>}
          <Button type="submit" loading={busy}>Salvar nova senha</Button>
        </form>
      )}
    </section>
  )
}
