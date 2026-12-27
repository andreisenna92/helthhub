import { createContext, useCallback, useContext, useEffect, useId, useRef, useState, type ButtonHTMLAttributes, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react'
import { AlertTriangle, CheckCircle2, Info, Loader2, X, FlaskConical } from 'lucide-react'
import { brand } from '../config/brand'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')
export { cx }

/* ---------- Botões ---------- */
type BtnProps = ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger' | 'soft'
  size?: 'sm' | 'md' | 'lg'
  loading?: boolean
  icon?: ReactNode
}
const BTN = {
  primary: 'bg-plum-700 text-white hover:bg-plum-800 active:bg-plum-950 shadow-[0_1px_0_rgb(255_255_255/.15)_inset]',
  secondary: 'bg-white text-ink border border-line-strong hover:border-plum-600 hover:text-plum-800',
  soft: 'bg-lav-100 text-plum-800 hover:bg-plum-200',
  ghost: 'text-ink-soft hover:bg-lav-100 hover:text-plum-800',
  danger: 'bg-rose-600 text-white hover:brightness-95',
}
const SIZE = { sm: 'h-8 px-3 text-[0.82rem] gap-1.5', md: 'h-10 px-4 text-sm gap-2', lg: 'h-12 px-6 text-[0.95rem] gap-2' }
export function Button({ variant = 'primary', size = 'md', loading, icon, className, children, disabled, ...rest }: BtnProps) {
  return (
    <button
      {...rest}
      disabled={disabled || loading}
      className={cx('inline-flex shrink-0 items-center justify-center rounded-md font-semibold transition-[background,color,border,transform] duration-150 active:scale-[.98] disabled:cursor-not-allowed disabled:opacity-55', BTN[variant], SIZE[size], className)}
    >
      {loading ? <Loader2 className="size-4 animate-spin" aria-hidden /> : icon}
      {children}
    </button>
  )
}

/* ---------- Superfícies ---------- */
export function Card({ className, children, as: As = 'section' }: { className?: string; children: ReactNode; as?: 'section' | 'div' | 'article' }) {
  return <As className={cx('rounded-lg border border-line bg-card', className)}>{children}</As>
}
export function CardHeader({ title, subtitle, action }: { title: ReactNode; subtitle?: ReactNode; action?: ReactNode }) {
  return (
    <header className="flex items-start justify-between gap-3 border-b border-line px-5 py-4">
      <div className="min-w-0">
        <h2 className="font-display text-[0.98rem] font-semibold tracking-tight text-ink">{title}</h2>
        {subtitle && <p className="mt-0.5 text-[0.82rem] text-ink-soft">{subtitle}</p>}
      </div>
      {action}
    </header>
  )
}

export function PageHeader({ title, subtitle, actions, eyebrow }: { title: ReactNode; subtitle?: ReactNode; actions?: ReactNode; eyebrow?: ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="min-w-0">
        {eyebrow && <div className="mb-1.5 text-[0.82rem] font-medium text-plum-700">{eyebrow}</div>}
        <h1 className="font-display text-[1.6rem] font-semibold leading-tight tracking-[-0.025em] text-ink sm:text-[1.85rem]">{title}</h1>
        {subtitle && <p className="mt-1.5 max-w-[68ch] text-[0.94rem] text-ink-soft">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  )
}

/* ---------- Formulários ---------- */
export function Field({ label, hint, error, children, className, htmlFor }: { label: ReactNode; hint?: ReactNode; error?: string | null; children: ReactNode; className?: string; htmlFor?: string }) {
  return (
    <div className={cx('flex flex-col gap-1.5', className)}>
      <label htmlFor={htmlFor} className="text-[0.84rem] font-medium text-ink">{label}</label>
      {children}
      {error ? <p className="text-[0.8rem] text-rose-600" role="alert">{error}</p> : hint ? <p className="text-[0.78rem] text-ink-faint">{hint}</p> : null}
    </div>
  )
}
const INPUT = 'rounded-md border border-line-strong bg-white px-3 text-[0.92rem] text-ink placeholder:text-ink-faint transition-colors hover:border-ink-faint focus:border-plum-600 focus:outline-none focus:ring-3 focus:ring-plum-200 disabled:bg-surface'
const width = (c?: string) => (/(^|\s)w-/.test(c ?? '') ? '' : 'w-full')
export function Input(p: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cx(INPUT, width(p.className), 'h-10', p.className)} />
}
export function Textarea(p: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...p} className={cx(INPUT, width(p.className), 'py-2 leading-relaxed', p.className)} />
}
export function Select(p: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select {...p} className={cx(INPUT, width(p.className), 'h-10 pr-8', p.className)} />
}
/** Campo com rótulo já ligado ao input (id automático). */
export function TextField({ label, hint, error, className, ...rest }: InputHTMLAttributes<HTMLInputElement> & { label: string; hint?: string; error?: string | null }) {
  const id = useId()
  return <Field label={label} hint={hint} error={error} htmlFor={id} className={className}><Input id={id} {...rest} /></Field>
}
export function TextAreaField({ label, hint, className, ...rest }: TextareaHTMLAttributes<HTMLTextAreaElement> & { label: string; hint?: string }) {
  const id = useId()
  return <Field label={label} hint={hint} htmlFor={id} className={className}><Textarea id={id} {...rest} /></Field>
}

/* ---------- Sinais ---------- */
export type Tone = 'plum' | 'sky' | 'leaf' | 'amber' | 'rose' | 'neutral'
const TONE: Record<Tone, string> = {
  plum: 'bg-lav-100 text-plum-800', sky: 'bg-sky-50 text-sky-600', leaf: 'bg-leaf-50 text-leaf-600',
  amber: 'bg-amber-50 text-amber-600', rose: 'bg-rose-50 text-rose-600', neutral: 'bg-surface text-ink-soft border border-line',
}
export function Badge({ tone = 'neutral', children, className }: { tone?: Tone; children: ReactNode; className?: string }) {
  return <span className={cx('inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.76rem] font-semibold whitespace-nowrap', TONE[tone], className)}>{children}</span>
}

export function Notice({ tone = 'sky', title, children, className }: { tone?: 'sky' | 'amber' | 'rose' | 'leaf' | 'plum'; title?: ReactNode; children?: ReactNode; className?: string }) {
  const Icon = tone === 'rose' || tone === 'amber' ? AlertTriangle : tone === 'leaf' ? CheckCircle2 : Info
  return (
    <div className={cx('flex gap-3 rounded-md px-4 py-3 text-[0.88rem]', TONE[tone], className)} role={tone === 'rose' ? 'alert' : undefined}>
      <Icon className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="min-w-0 text-ink">
        {title && <p className="font-semibold">{title}</p>}
        {children && <div className={cx(title ? 'mt-0.5' : '', 'text-ink-soft')}>{children}</div>}
      </div>
    </div>
  )
}

export function FictionNotice({ compact }: { compact?: boolean }) {
  return (
    <div className={cx('flex items-start gap-2 rounded-md border border-dashed border-plum-200 bg-lav-50 text-plum-800', compact ? 'px-3 py-2 text-[0.76rem]' : 'px-4 py-3 text-[0.84rem]')}>
      <FlaskConical className="mt-0.5 size-4 shrink-0" aria-hidden />
      <span>{compact ? 'Paciente fictício · resultados simulados para fins educacionais.' : brand.disclaimer}</span>
    </div>
  )
}

export function Empty({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="flex flex-col items-center px-6 py-12 text-center">
      {icon && <div className="mb-3 grid size-12 place-items-center rounded-full bg-lav-100 text-plum-700">{icon}</div>}
      <p className="font-display font-semibold text-ink">{title}</p>
      {children && <div className="mt-1 max-w-[46ch] text-[0.9rem] text-ink-soft">{children}</div>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  )
}

export function Loading({ label = 'Carregando…' }: { label?: string }) {
  return (
    <div role="status" aria-live="polite" className="flex items-center justify-center gap-2 py-16 text-ink-soft">
      <Loader2 className="size-4 animate-spin" aria-hidden /> {label}
    </div>
  )
}
export function ErrorNote({ error, onRetry }: { error: string; onRetry?: () => void }) {
  return (
    <Notice tone="rose" title="Algo não carregou">
      {error} {onRetry && <button className="ml-1 font-semibold text-plum-700 underline" onClick={onRetry}>Tentar de novo</button>}
    </Notice>
  )
}

export function Stat({ label, value, hint, tone }: { label: string; value: ReactNode; hint?: ReactNode; tone?: Tone }) {
  return (
    <div className="rounded-lg border border-line bg-card px-4 py-3.5">
      <p className="text-[0.8rem] text-ink-soft">{label}</p>
      <p className={cx('mt-1 font-display text-[1.5rem] font-semibold tabular tracking-tight', tone === 'rose' ? 'text-rose-600' : tone === 'leaf' ? 'text-leaf-600' : tone === 'amber' ? 'text-amber-600' : 'text-ink')}>{value}</p>
      {hint && <p className="mt-0.5 text-[0.78rem] text-ink-faint">{hint}</p>}
    </div>
  )
}

export function Meter({ value, max = 100, tone = 'plum', label }: { value: number; max?: number; tone?: Tone; label: string }) {
  const pct = Math.max(0, Math.min(100, (value / max) * 100))
  const bar = tone === 'leaf' ? 'bg-leaf-600' : tone === 'amber' ? 'bg-amber-600' : tone === 'rose' ? 'bg-rose-600' : tone === 'sky' ? 'bg-sky-600' : 'bg-plum-600'
  return (
    <div role="meter" aria-label={label} aria-valuenow={Math.round(value)} aria-valuemin={0} aria-valuemax={max} className="h-2 w-full overflow-hidden rounded-full bg-lav-100">
      <div className={cx('grow-bar h-full rounded-full', bar)} style={{ width: `${pct}%` }} />
    </div>
  )
}

/** Trilho dos meses: elemento-assinatura do Clinova (consulta = um passo do caminho). */
export function MonthRail({ current, total, labMonths = [], finished, onSelect, selected }: { current: number; total: number; labMonths?: number[]; finished?: boolean; onSelect?: (m: number) => void; selected?: number | null }) {
  const months = Array.from({ length: total + 1 }, (_, i) => i)
  return (
    <ol className="flex items-center" aria-label={`Mês ${current} de ${total}`}>
      {months.map((m) => {
        const done = m < current || (finished && m <= current)
        const now = m === current && !finished
        const isSel = selected === m
        const node = (
          <span className={cx('relative grid size-[22px] place-items-center rounded-full text-[0.62rem] font-semibold tabular transition-colors sm:size-8 sm:text-[0.7rem]',
            done ? 'bg-plum-700 text-white' : now ? 'bg-white text-plum-800 ring-2 ring-plum-600' : 'bg-white text-ink-faint ring-1 ring-line-strong',
            isSel && 'ring-2 ring-offset-2 ring-sky-600')}>
            {m}
            {labMonths.includes(m) && <span className="absolute -top-1 -right-1 size-2 rounded-full border sm:size-2.5 sm:border-2 border-white bg-sky-600" title="Mês com exames" />}
          </span>
        )
        return (
          <li key={m} className="flex flex-1 items-center last:flex-none">
            {onSelect && (done || now) ? <button type="button" onClick={() => onSelect(m)} aria-label={`Ver mês ${m}`} className="rounded-full">{node}</button> : node}
            {m < total && <span className={cx('h-0.5 flex-1', m < current ? 'bg-plum-700' : 'bg-line-strong')} />}
          </li>
        )
      })}
    </ol>
  )
}

/* ---------- Abas ---------- */
export function Tabs<T extends string>({ tabs, value, onChange, className }: { tabs: { id: T; label: ReactNode }[]; value: T; onChange: (v: T) => void; className?: string }) {
  return (
    <div role="tablist" className={cx('flex gap-1 overflow-x-auto border-b border-line', className)}>
      {tabs.map((t) => (
        <button key={t.id} role="tab" aria-selected={value === t.id} onClick={() => onChange(t.id)}
          className={cx('-mb-px whitespace-nowrap border-b-2 px-3.5 py-2.5 text-[0.88rem] font-medium transition-colors',
            value === t.id ? 'border-plum-700 text-plum-800' : 'border-transparent text-ink-soft hover:text-ink')}>
          {t.label}
        </button>
      ))}
    </div>
  )
}

/* ---------- Diálogo ---------- */
export function Dialog({ open, onClose, title, children, footer }: { open: boolean; onClose: () => void; title: string; children: ReactNode; footer?: ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    const d = ref.current
    if (!d) return
    if (open && !d.open) d.showModal()
    if (!open && d.open) d.close()
  }, [open])
  return (
    <dialog ref={ref} onClose={onClose} onCancel={onClose} className="m-auto w-[min(560px,calc(100vw-2rem))] rounded-xl border border-line bg-card p-0 text-ink shadow-[var(--shadow-lift)] backdrop:bg-plum-950/40">
      {open && (
        <div className="pop">
          <div className="flex items-center justify-between border-b border-line px-5 py-4">
            <h2 className="font-display font-semibold">{title}</h2>
            <button onClick={onClose} className="rounded-md p-1 text-ink-soft hover:bg-lav-100" aria-label="Fechar"><X className="size-4" /></button>
          </div>
          <div className="max-h-[70dvh] overflow-y-auto px-5 py-4">{children}</div>
          {footer && <div className="flex justify-end gap-2 border-t border-line px-5 py-3">{footer}</div>}
        </div>
      )}
    </dialog>
  )
}

/* ---------- Avisos rápidos ---------- */
type Toast = { id: number; tone: 'leaf' | 'rose' | 'plum'; text: string }
const ToastCtx = createContext<(text: string, tone?: Toast['tone']) => void>(() => {})
export function ToastProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Toast[]>([])
  const push = useCallback((text: string, tone: Toast['tone'] = 'leaf') => {
    const id = Date.now() + Math.random()
    setItems((x) => [...x, { id, tone, text }])
    setTimeout(() => setItems((x) => x.filter((t) => t.id !== id)), 4200)
  }, [])
  return (
    <ToastCtx.Provider value={push}>
      {children}
      <div aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-20 z-50 flex flex-col items-center gap-2 px-4 lg:bottom-6">
        {items.map((t) => (
          <div key={t.id} className={cx('pop pointer-events-auto flex max-w-md items-center gap-2 rounded-md px-4 py-2.5 text-sm font-medium text-white shadow-[var(--shadow-lift)]',
            t.tone === 'rose' ? 'bg-rose-600' : t.tone === 'plum' ? 'bg-plum-800' : 'bg-plum-950')}>
            {t.tone === 'rose' ? <AlertTriangle className="size-4" /> : <CheckCircle2 className="size-4 text-[#9EE0C3]" />}
            {t.text}
          </div>
        ))}
      </div>
    </ToastCtx.Provider>
  )
}
export const useToast = () => useContext(ToastCtx)
