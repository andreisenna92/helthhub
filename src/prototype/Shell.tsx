import { NavLink, Outlet, useLocation } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { brand } from '../config/brand'
import { Logo } from '../ui/Logo'

const surfaces = [
  { to: '/prototipo', label: 'Site', match: (p: string) => p === '/prototipo' },
  { to: '/prototipo/app', label: 'Paciente', match: (p: string) => p.startsWith('/prototipo/app') },
  { to: '/prototipo/pro', label: 'Profissional', match: (p: string) => p.startsWith('/prototipo/pro') },
  { to: '/prototipo/workspace', label: 'Gestão', match: (p: string) => p.startsWith('/prototipo/workspace') },
  { to: '/prototipo/comercial', label: 'Comercial', match: (p: string) => p.startsWith('/prototipo/comercial') },
]

export function Shell() {
  const { pathname } = useLocation()
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <NavLink to="/prototipo" aria-label={`${brand.name}, início`}><Logo /></NavLink>
          <nav aria-label="Interfaces do protótipo" className="ml-auto flex gap-1 overflow-x-auto rounded-full bg-card border border-line p-1">
            {surfaces.map((s) => (
              <NavLink key={s.to} to={s.to}
                className={`whitespace-nowrap rounded-full px-3 py-1.5 text-sm transition-colors ${s.match(pathname) ? 'bg-ink text-white' : 'text-ink-soft hover:text-ink'}`}>
                {s.label}
              </NavLink>
            ))}
          </nav>
        </div>
        <p className="bg-iris-50 px-4 py-1.5 text-center text-xs text-iris-600">
          Protótipo visual: todas as pessoas, valores e números são de demonstração, e alguns botões ainda não têm ação. Nada aqui está ligado ao banco de dados. <NavLink to="/" className="underline">Voltar ao site</NavLink>
        </p>
      </header>
      <Outlet />
    </div>
  )
}

export type NavItem = { to: string; label: string; icon: LucideIcon; end?: boolean }

export function SideLayout({ items, context, children }: { items: NavItem[]; context: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className="mx-auto flex max-w-7xl gap-8 px-4 py-6 lg:py-8">
      <aside className="hidden w-56 shrink-0 lg:block">
        <div className="sticky top-28">
          <div className="mb-5 rounded-xl border border-line bg-card p-3 text-sm">{context}</div>
          <nav className="flex flex-col gap-0.5">
            {items.map(({ to, label, icon: Icon, end }) => (
              <NavLink key={to} to={to} end={end}
                className={({ isActive }) => `flex items-center gap-3 rounded-xl px-3 py-2 text-sm ${isActive ? 'bg-card border border-line font-medium text-ink' : 'text-ink-soft hover:text-ink border border-transparent'}`}>
                <Icon size={18} strokeWidth={1.75} />{label}
              </NavLink>
            ))}
          </nav>
        </div>
      </aside>
      <div className="min-w-0 flex-1">
        <nav className="mb-5 flex gap-2 overflow-x-auto lg:hidden">
          {items.map(({ to, label, end }) => (
            <NavLink key={to} to={to} end={end}
              className={({ isActive }) => `whitespace-nowrap rounded-full border px-3 py-1.5 text-sm ${isActive ? 'border-ink bg-ink text-white' : 'border-line bg-card text-ink-soft'}`}>{label}</NavLink>
          ))}
        </nav>
        {children}
      </div>
    </div>
  )
}
