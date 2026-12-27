import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { GraduationCap, MailCheck, UserRoundCog } from 'lucide-react'
import { sb } from '../../lib/supabase'
import { useAuth } from '../../lib/auth'
import { errMsg } from '../../lib/hooks'
import { Button, Notice, TextField, cx } from '../../ui'

export default function AuthPage({ mode }: { mode: 'login' | 'signup' }) {
  const [params] = useSearchParams()
  const nav = useNavigate()
  const { session } = useAuth()
  const [role, setRole] = useState<'teacher' | 'student'>(params.get('perfil') === 'professor' ? 'teacher' : 'student')
  const [f, setF] = useState({ name: '', email: '', password: '', institution: '', className: '', term: '', code: params.get('codigo') ?? '' })
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [sent, setSent] = useState(false)
  const [linkIssue] = useState(() => { try { const v = sessionStorage.getItem('clinova-auth-link'); sessionStorage.removeItem('clinova-auth-link'); return v } catch { return null } })
  const [forgot, setForgot] = useState(false)
  const [resetSent, setResetSent] = useState(false)
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF((x) => ({ ...x, [k]: e.target.value }))

  useEffect(() => { if (session) nav(params.get('voltar') || '/app', { replace: true }) }, [session, nav, params])

  async function submit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setBusy(true)
    try {
      if (mode === 'login' && forgot) {
        const { error } = await sb().auth.resetPasswordForEmail(f.email.trim(), { redirectTo: `${location.origin}/redefinir-senha` })
        if (error) throw error
        setResetSent(true)
        return
      }
      if (mode === 'login') {
        const { error } = await sb().auth.signInWithPassword({ email: f.email.trim(), password: f.password })
        if (error) throw error
        return
      }
      if (f.password.length < 8) throw new Error('A senha precisa ter pelo menos 8 caracteres.')
      if (role === 'student' && !/^[A-Za-z0-9]{6}$/.test(f.code.trim())) throw new Error('O código da turma tem 6 letras ou números.')
      const data: Record<string, string> = { full_name: f.name.trim(), signup_role: role }
      if (role === 'teacher') Object.assign(data, { institution_name: f.institution.trim(), class_name: f.className.trim(), class_term: f.term.trim() })
      else data.join_code = f.code.trim().toUpperCase()
      const { data: res, error } = await sb().auth.signUp({ email: f.email.trim(), password: f.password, options: { data, emailRedirectTo: `${location.origin}/app` } })
      if (error) throw error
      if (!res.session) setSent(true)
    } catch (err) {
      setError(errMsg(err))
    } finally {
      setBusy(false)
    }
  }

  if (sent) {
    return (
      <section className="mx-auto max-w-md px-4 py-16">
        <div className="rise rounded-xl border border-line bg-white p-8 text-center">
          <div className="mx-auto grid size-12 place-items-center rounded-full bg-leaf-50 text-leaf-600"><MailCheck className="size-6" /></div>
          <h1 className="mt-4 font-display text-xl font-semibold">Confirme seu e-mail</h1>
          <p className="mt-2 text-ink-soft">Enviamos um link para <strong className="text-ink">{f.email}</strong>. Clique nele uma única vez. Se a página aberta pelo link não carregar, sua conta provavelmente já foi confirmada: volte aqui e entre com sua senha. No primeiro acesso, {role === 'teacher' ? ' sua instituição e sua turma são criadas.' : ' você entra na turma e recebe seu paciente.'}</p>
          <Link to="/entrar" className="mt-6 inline-block font-semibold text-plum-700">Ir para o login</Link>
        </div>
      </section>
    )
  }

  return (
    <section className="mx-auto grid max-w-5xl gap-10 px-4 py-12 lg:grid-cols-[1fr_1.1fr] lg:py-16">
      <div className="lg:pt-6">
        <h1 className="font-display text-[2rem] font-semibold leading-tight tracking-[-0.03em]">{mode === 'login' ? 'Entrar no Clinova' : 'Criar conta'}</h1>
        <p className="mt-3 max-w-[44ch] text-ink-soft">
          {mode === 'login'
            ? 'Professores veem as turmas e os pacientes; estudantes continuam o acompanhamento de onde pararam.'
            : 'Professores criam a instituição e a primeira turma. Estudantes entram com o código de 6 caracteres que o professor compartilhou.'}
        </p>
        <p className="mt-6 text-sm text-ink-soft">
          {mode === 'login' ? <>Ainda não tem conta? <Link className="font-semibold text-plum-700" to="/cadastro">Criar conta</Link></> : <>Já tem conta? <Link className="font-semibold text-plum-700" to="/entrar">Entrar</Link></>}
        </p>
      </div>

      <form onSubmit={submit} className="rise flex flex-col gap-4 rounded-xl border border-line bg-white p-6 sm:p-8" noValidate={false}>
        {mode === 'signup' && (
          <fieldset>
            <legend className="mb-2 text-[0.84rem] font-medium">Eu sou</legend>
            <div className="grid grid-cols-2 gap-2">
              {([['student', 'Estudante', GraduationCap], ['teacher', 'Professor', UserRoundCog]] as const).map(([id, label, Icon]) => (
                <label key={id} className={cx('flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2.5 text-sm font-medium transition-colors', role === id ? 'border-plum-600 bg-lav-50 text-plum-800' : 'border-line-strong hover:border-ink-faint')}>
                  <input type="radio" name="role" className="sr-only" checked={role === id} onChange={() => setRole(id)} />
                  <Icon className="size-4" aria-hidden /> {label}
                </label>
              ))}
            </div>
          </fieldset>
        )}
        {mode === 'login' && linkIssue && (
          <Notice tone="amber" title={/expired|otp/i.test(linkIssue) ? 'Este link de e-mail já foi usado ou expirou' : 'O link de e-mail não pôde ser validado'}>
            Se você já clicou nele antes, a conta provavelmente já está confirmada: entre com seu e-mail e senha. Se não lembrar a senha, use “Esqueci minha senha”.
          </Notice>
        )}
        {resetSent && <Notice tone="leaf" title="Verifique seu e-mail">Se existir uma conta com esse e-mail, enviamos um link para criar uma nova senha.</Notice>}
        {mode === 'signup' && <TextField label="Nome completo" required autoComplete="name" value={f.name} onChange={set('name')} />}
        <TextField label="E-mail" type="email" required autoComplete="email" value={f.email} onChange={set('email')} />
        {!(mode === 'login' && forgot) && <TextField label="Senha" type="password" required minLength={mode === 'signup' ? 8 : undefined} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={f.password} onChange={set('password')} hint={mode === 'signup' ? 'Mínimo de 8 caracteres.' : undefined} />}
        {mode === 'login' && <button type="button" className="-mt-2 self-start text-[0.84rem] font-semibold text-plum-700" onClick={() => { setForgot(!forgot); setResetSent(false); setError(null) }}>{forgot ? 'Voltar para o login' : 'Esqueci minha senha'}</button>}
        {mode === 'signup' && role === 'teacher' && (
          <>
            <TextField label="Instituição" required placeholder="Ex.: Faculdade de Nutrição" value={f.institution} onChange={set('institution')} />
            <div className="grid gap-4 sm:grid-cols-[1.5fr_1fr]">
              <TextField label="Primeira turma" required placeholder="Ex.: Nutrição Clínica II" value={f.className} onChange={set('className')} />
              <TextField label="Período" placeholder="2027.1" value={f.term} onChange={set('term')} />
            </div>
          </>
        )}
        {mode === 'signup' && role === 'student' && (
          <TextField label="Código da turma" required placeholder="Ex.: K7QM2P" maxLength={6} className="[&_input]:uppercase [&_input]:tracking-[0.2em]" value={f.code} onChange={set('code')} hint="Ao entrar, você recebe automaticamente um paciente fictício." />
        )}
        {error && <Notice tone="rose">{error}</Notice>}
        <Button type="submit" size="lg" loading={busy} className="mt-1">{mode === 'login' ? (forgot ? 'Enviar link de nova senha' : 'Entrar') : 'Criar conta'}</Button>
      </form>
    </section>
  )
}
