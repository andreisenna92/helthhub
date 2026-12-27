import { useEffect, useState } from 'react'
import { Link, NavLink, Outlet, useLocation } from 'react-router-dom'
import { Bell, Building2, ClipboardCheck, FileText, Home, LineChart, LogOut, Salad, Trophy, User, UserRound, Users } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { StudentProvider, useStudent } from '../../lib/student'
import { EvaProvider } from '../../eva/useEva'
import { EvaWidget } from '../../eva/EvaWidget'
import { studentTip } from '../../eva/tips'
import { sb } from '../../lib/supabase'
import { Logo } from '../../ui/Logo'
import { Notice, cx } from '../../ui'

type Item = { to: string; label: string; icon: typeof Home; end?: boolean }

function useUnread() {
  const { session } = useAuth()
  const loc = useLocation()
  const [n, setN] = useState(0)
  useEffect(() => {
    if (!session) return
    sb().from('notifications').select('id', { count: 'exact', head: true }).is('read_at', null).then(({ count }) => setN(count ?? 0))
  }, [session, loc.pathname])
  return n
}

export default function AppShell() {
  const { role, isAdmin, profile, signOut, pendingError } = useAuth()
  const unread = useUnread()
  const loc = useLocation()
  const teacher = role === 'teacher'

  const side: Item[] = teacher
    ? [
        { to: '/app', label: 'Início', icon: Home, end: true },
        { to: '/app/pacientes', label: 'Pacientes', icon: Users },
        ...(isAdmin ? [{ to: '/app/instituicao', label: 'Instituição', icon: Building2 }] : []),
        { to: '/app/notificacoes', label: 'Notificações', icon: Bell },
        { to: '/app/perfil', label: 'Perfil', icon: User },
      ]
    : [
        { to: '/app', label: 'Início', icon: Home, end: true },
        { to: '/app/paciente', label: 'Paciente', icon: UserRound },
        { to: '/app/consulta', label: 'Consulta do mês', icon: ClipboardCheck },
        { to: '/app/dieta', label: 'Dieta', icon: Salad },
        { to: '/app/evolucao', label: 'Evolução', icon: LineChart },
        { to: '/app/desempenho', label: 'Desempenho', icon: Trophy },
        { to: '/app/relatorio', label: 'Relatório final', icon: FileText },
        { to: '/app/notificacoes', label: 'Notificações', icon: Bell },
        { to: '/app/perfil', label: 'Perfil', icon: User },
      ]
  const bottom: Item[] = teacher
    ? [
        { to: '/app', label: 'Início', icon: Home, end: true },
        { to: '/app/pacientes', label: 'Pacientes', icon: Users },
        { to: '/app/notificacoes', label: 'Avisos', icon: Bell },
        { to: '/app/perfil', label: 'Perfil', icon: User },
      ]
    : [
        { to: '/app', label: 'Início', icon: Home, end: true },
        { to: '/app/paciente', label: 'Paciente', icon: UserRound },
        { to: '/app/dieta', label: 'Dieta', icon: Salad },
        { to: '/app/evolucao', label: 'Evolução', icon: LineChart },
        { to: '/app/perfil', label: 'Perfil', icon: User },
      ]

  const body = (
    <div className="min-h-dvh lg:grid lg:grid-cols-[248px_1fr]">
      <aside className="no-print sticky top-0 hidden h-dvh flex-col border-r border-line bg-white px-3 py-5 lg:flex">
        <Link to="/app" className="px-2.5"><Logo /></Link>
        <p className="mt-1 px-2.5 text-[0.75rem] text-ink-faint">{teacher ? 'Área do professor' : 'Área do estudante'}</p>
        <nav aria-label="Navegação do app" className="mt-6 flex flex-1 flex-col gap-0.5">
          {side.map((i) => (
            <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => cx('flex items-center gap-2.5 rounded-md px-2.5 py-2 text-[0.9rem] font-medium transition-colors', isActive ? 'bg-lav-100 text-plum-800' : 'text-ink-soft hover:bg-surface hover:text-ink')}>
              <i.icon className="size-[18px]" aria-hidden />
              <span className="flex-1">{i.label}</span>
              {i.to === '/app/notificacoes' && unread > 0 && <span className="rounded-full bg-plum-700 px-1.5 text-[0.7rem] font-semibold text-white tabular">{unread}</span>}
            </NavLink>
          ))}
        </nav>
        <div className="border-t border-line px-2.5 pt-4">
          <p className="truncate text-sm font-medium">{profile?.full_name || 'Sem nome'}</p>
          <button onClick={signOut} className="mt-2 inline-flex items-center gap-1.5 text-[0.82rem] text-ink-soft hover:text-rose-600"><LogOut className="size-3.5" /> Sair</button>
        </div>
      </aside>

      <div className="flex min-w-0 flex-col">
        <header className="no-print sticky top-0 z-20 flex items-center justify-between border-b border-line bg-white/90 px-4 py-3 backdrop-blur lg:hidden">
          <Link to="/app"><Logo /></Link>
          <Link to="/app/notificacoes" className="relative rounded-md p-2 text-ink-soft hover:bg-lav-100" aria-label={`Notificações${unread ? `, ${unread} não lidas` : ''}`}>
            <Bell className="size-5" />
            {unread > 0 && <span className="absolute top-1 right-1 size-2.5 rounded-full border-2 border-white bg-rose-600" />}
          </Link>
        </header>
        <main id="conteudo" className="mx-auto w-full max-w-6xl flex-1 px-4 pt-6 pb-28 sm:px-6 lg:px-10 lg:pt-10 lg:pb-12">
          {pendingError && <Notice tone="amber" title="O cadastro na turma não foi concluído" className="mb-6">{pendingError}</Notice>}
          <Outlet />
        </main>
      </div>

      {teacher ? <EvaWidget tip={loc.pathname === '/app' ? { state: 'greeting', text: 'Posso resumir suas turmas e mostrar quem precisa de atenção.' } : loc.pathname.startsWith('/app/pacientes/') ? { state: 'explaining', text: 'Use dados fictícios e evite associar condições a estereótipos de aparência.' } : null} /> : <StudentEva />}
      <nav aria-label="Navegação inferior" className="no-print fixed inset-x-0 bottom-0 z-30 grid border-t border-line bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur lg:hidden" style={{ gridTemplateColumns: `repeat(${bottom.length}, 1fr)` }}>
        {bottom.map((i) => (
          <NavLink key={i.to} to={i.to} end={i.end} className={({ isActive }) => cx('flex flex-col items-center gap-0.5 py-2.5 text-[0.7rem] font-semibold transition-colors', isActive ? 'text-plum-700' : 'text-ink-faint')}>
            {({ isActive }) => (<>
              <span className={cx('grid h-7 w-12 place-items-center rounded-full transition-colors', isActive && 'bg-lav-100')}><i.icon className="size-[19px]" aria-hidden /></span>
              {i.label}
            </>)}
          </NavLink>
        ))}
      </nav>
    </div>
  )
  return <EvaProvider>{teacher ? body : <StudentProvider>{body}</StudentProvider>}</EvaProvider>
}

function StudentEva() {
  const { data } = useStudent()
  const loc = useLocation()
  return <EvaWidget tip={studentTip(loc.pathname, data)} />
}
