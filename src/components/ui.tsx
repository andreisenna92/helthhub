import type { ReactNode } from 'react'

export function Ring({ value, max, size = 120, stroke = 12, color = 'var(--color-sage-500)', track = 'var(--color-sage-50)', children }: {
  value: number; max: number; size?: number; stroke?: number; color?: string; track?: string; children?: ReactNode
}) {
  const r = (size - stroke) / 2
  const c = 2 * Math.PI * r
  const pct = Math.max(0, Math.min(1, value / max))
  return (
    <div className="relative inline-grid place-items-center" style={{ width: size, height: size }}>
      <svg width={size} height={size} className="-rotate-90" aria-hidden>
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke={track} strokeWidth={stroke} />
        <circle className="ring-draw" cx={size / 2} cy={size / 2} r={r} fill="none" stroke={color} strokeWidth={stroke}
          strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - pct)} />
      </svg>
      <div className="absolute inset-0 grid place-items-center text-center">{children}</div>
    </div>
  )
}

export function Panel({ children, className = '' }: { children: ReactNode; className?: string }) {
  return <section className={`rounded-2xl bg-card border border-line ${className}`}>{children}</section>
}

export function Meter({ value, max, label, tone = 'sage' }: { value: number; max: number | null; label: string; tone?: 'sage' | 'iris' | 'amber' }) {
  const pct = max ? Math.min(100, (value / max) * 100) : 0
  const bar = tone === 'iris' ? 'bg-iris-500' : tone === 'amber' ? 'bg-amber-500' : 'bg-sage-500'
  return (
    <div>
      <div className="flex justify-between text-sm"><span className="text-ink-soft">{label}</span>
        <span className="tabular font-medium">{value}{max ? ` de ${max}` : ''}</span></div>
      <div className="mt-2 h-2 rounded-full bg-surface overflow-hidden"><div className={`h-full rounded-full ${bar}`} style={{ width: `${pct}%` }} /></div>
    </div>
  )
}

export function Pill({ children, tone = 'sage' }: { children: ReactNode; tone?: 'sage' | 'iris' | 'amber' | 'coral' | 'plain' }) {
  const map = {
    sage: 'bg-sage-50 text-sage-800', iris: 'bg-iris-50 text-iris-600', amber: 'bg-amber-50 text-[#8A5A0B]',
    coral: 'bg-coral-50 text-[#9B2F27]', plain: 'bg-surface text-ink-soft',
  }
  return <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${map[tone]}`}>{children}</span>
}

export function PageTitle({ title, sub, action }: { title: string; sub?: string; action?: ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-4 mb-6">
      <div>
        <h1 className="font-display text-3xl sm:text-4xl font-semibold tracking-tight">{title}</h1>
        {sub && <p className="mt-1 text-ink-soft">{sub}</p>}
      </div>
      {action}
    </div>
  )
}

export const brl = (v: number) => v.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })
