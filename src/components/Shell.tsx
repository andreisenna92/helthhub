import { NavLink, Outlet, useLocation } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import { brand } from '../config/brand'

const surfaces = [
  { to: '/', label: 'Site', match: (p: string) => p === '/' },
  { to: '/app', label: 'Paciente', match: (p: string) => p.startsWith('/app') },
  { to: '/pro', label: 'Profissional', match: (p: string) => p.startsWith('/pro') },
  { to: '/workspace', label: 'Gestão', match: (p: string) => p.startsWith('/workspace') },
  { to: '/comercial', label: 'Comercial', match: (p: string) => p.startsWith('/comercial') },
]

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden><rect width="32" height="32" rx="9" fill="#14231C" />
        <circle cx="16" cy="16" r="9" fill="none" stroke="#2E9B70" strokeWidth="3.2" strokeDasharray="40 57" strokeLinecap="round" transform="rotate(-90 16 16)" />
        <circle cx="16" cy="16" r="4" fill="#6A5CF0" /></svg>
      <span className="whitespace-nowrap font-display text-lg font-semibold tracking-tight max-sm:sr-only">{brand.name}</span>
    </span>
  )
}

export function Shell() {
  const { pathname } = useLocation()
  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center gap-4 px-4 py-3">
          <NavLink to="/" aria-label={`${brand.name}, início`}><Logo /></NavLink>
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
          Protótipo visual: todas as pessoas, valores e números são de demonstração. Nada está ligado ao banco de dados ainda.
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
