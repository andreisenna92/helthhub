import { useState } from 'react'
import { CartesianGrid, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis, Bar, ComposedChart } from 'recharts'
import { AlertTriangle, ChevronDown, ClipboardList, Salad, Sparkles } from 'lucide-react'
import { STRATEGIES } from '../../../supabase/functions/_shared/engine/engine.ts'
import type { CaseLab, ConsultationRow, Evolution, PlanVersion } from '../../lib/types'
import { labStatus } from '../teacher/CaseBuilder'
import { Badge, Card, Empty, cx } from '../../ui'
import { dec } from '../../lib/format'

export const strategyLabel = (code: string) => STRATEGIES.find((s) => s.code === code)?.label ?? code

const AX = { fontSize: 12, fill: '#8C8A99' }

export function WeightAdherenceChart({ evolutions, initialWeight, height = 260 }: { evolutions: Evolution[]; initialWeight: number | null; height?: number }) {
  if (!evolutions.length) return <Empty title="Sem meses concluídos">O gráfico aparece depois da primeira consulta finalizada.</Empty>
  const data = [{ month: 0, weight: initialWeight, adherence: null as number | null }, ...evolutions.map((e) => ({ month: e.month, weight: Number(e.weight_kg), adherence: e.adherence_pct }))]
  return (
    <div style={{ height }} role="img" aria-label={`Peso de ${initialWeight} kg no início para ${evolutions.at(-1)?.weight_kg} kg no mês ${evolutions.at(-1)?.month}`}>
      <ResponsiveContainer>
        <ComposedChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: -12 }}>
          <CartesianGrid stroke="#E7E5EE" vertical={false} />
          <XAxis dataKey="month" tick={AX} tickLine={false} axisLine={false} tickFormatter={(m) => `M${m}`} />
          <YAxis yAxisId="w" tick={AX} tickLine={false} axisLine={false} domain={['dataMin - 2', 'dataMax + 2']} tickFormatter={(v) => `${Math.round(v)}`} />
          <YAxis yAxisId="a" orientation="right" domain={[0, 100]} hide />
          <Tooltip formatter={(v, n) => (n === 'Peso' ? [`${v} kg`, n] : [`${v}%`, n])} labelFormatter={(m) => `Mês ${m}`} contentStyle={{ borderRadius: 10, borderColor: '#E7E5EE', fontSize: 13 }} />
          <Bar isAnimationActive={false} yAxisId="a" dataKey="adherence" name="Adesão" fill="#D9D2F6" radius={[4, 4, 0, 0]} barSize={14} />
          <Line isAnimationActive={false} yAxisId="w" type="monotone" dataKey="weight" name="Peso" stroke="#4B32B4" strokeWidth={2.5} dot={{ r: 3.5, fill: '#4B32B4' }} activeDot={{ r: 5 }} />
        </ComposedChart>
      </ResponsiveContainer>
      <div className="mt-1 flex gap-4 text-[0.76rem] text-ink-soft"><span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-4 bg-plum-700" />Peso (kg)</span><span className="inline-flex items-center gap-1.5"><span className="size-2.5 rounded-sm bg-plum-200" />Adesão ao plano (%)</span></div>
    </div>
  )
}

export function LabChart({ analyte, initial, evolutions }: { analyte: string; initial: CaseLab; evolutions: Evolution[] }) {
  const pts = [{ month: 0, v: Number(initial.value) }, ...evolutions.flatMap((e) => e.labs.filter((l) => l.analyte === analyte).map((l) => ({ month: e.month, v: Number(l.value) })))]
  return (
    <div className="h-36">
      <ResponsiveContainer>
        <LineChart data={pts} margin={{ top: 6, right: 6, bottom: 0, left: -18 }}>
          <XAxis dataKey="month" tick={AX} tickLine={false} axisLine={false} tickFormatter={(m) => `M${m}`} />
          <YAxis tick={AX} tickLine={false} axisLine={false} domain={['auto', 'auto']} />
          {initial.ref_high != null && <ReferenceLine y={Number(initial.ref_high)} stroke="#C8433A" strokeDasharray="4 4" />}
          {initial.ref_low != null && <ReferenceLine y={Number(initial.ref_low)} stroke="#C98A12" strokeDasharray="4 4" />}
          <Tooltip formatter={(v) => [`${v} ${initial.unit}`, analyte]} labelFormatter={(m) => `Mês ${m}`} contentStyle={{ borderRadius: 10, fontSize: 13 }} />
          <Line isAnimationActive={false} type="monotone" dataKey="v" stroke="#3B7DD8" strokeWidth={2} dot={{ r: 3 }} />
        </LineChart>
      </ResponsiveContainer>
    </div>
  )
}

export function LabsTable({ labs, evolutions }: { labs: CaseLab[]; evolutions: Evolution[] }) {
  const labMonths = evolutions.filter((e) => e.labs.length).map((e) => e.month)
  if (!labs.length) return <p className="px-5 py-4 text-sm text-ink-soft">Este paciente não tem exames cadastrados.</p>
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[520px] text-sm">
        <thead className="text-left text-[0.76rem] text-ink-faint"><tr className="border-b border-line"><th className="px-5 py-2 font-medium">Exame</th><th className="px-3 py-2 font-medium">Referência</th><th className="px-3 py-2 font-medium">Inicial</th>{labMonths.map((m) => <th key={m} className="px-3 py-2 font-medium">Mês {m}</th>)}</tr></thead>
        <tbody className="divide-y divide-line">
          {labs.map((l) => (
            <tr key={l.analyte}>
              <td className="px-5 py-2.5 font-medium">{l.analyte}</td>
              <td className="px-3 py-2.5 text-[0.8rem] text-ink-soft">{l.ref_text || [l.ref_low != null && `≥ ${l.ref_low}`, l.ref_high != null && `≤ ${l.ref_high}`].filter(Boolean).join(' e ') || '—'} {l.unit}</td>
              <LabCell value={Number(l.value)} lab={l} />
              {labMonths.map((m) => {
                const v = evolutions.find((e) => e.month === m)?.labs.find((x) => x.analyte === l.analyte)
                return v ? <LabCell key={m} value={Number(v.value)} lab={l} /> : <td key={m} className="px-3 py-2.5 text-ink-faint">—</td>
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
function LabCell({ value, lab }: { value: number; lab: CaseLab }) {
  const st = labStatus({ value, ref_low: lab.ref_low, ref_high: lab.ref_high })
  return <td className={cx('px-3 py-2.5 tabular', st === 'high' ? 'font-semibold text-rose-600' : st === 'low' ? 'font-semibold text-amber-600' : '')}>{value}{st === 'high' ? ' ↑' : st === 'low' ? ' ↓' : ''}</td>
}

export function MonthCard({ e, consultation, plan, showTrace }: { e: Evolution; consultation?: ConsultationRow; plan?: PlanVersion; showTrace?: boolean }) {
  const [open, setOpen] = useState(false)
  return (
    <article className="rounded-lg border border-line bg-white">
      <header className="flex flex-wrap items-center gap-2 border-b border-line px-5 py-3">
        <span className="grid size-8 place-items-center rounded-full bg-plum-700 text-[0.8rem] font-semibold text-white tabular">{e.month}</span>
        <h3 className="font-display font-semibold">Mês {e.month}</h3>
        <span className="ml-auto flex flex-wrap gap-1.5">
          <Badge tone={e.adherence_pct >= 70 ? 'leaf' : e.adherence_pct >= 45 ? 'amber' : 'rose'}>Adesão {e.adherence_pct}%</Badge>
          <Badge tone="plum">{dec(Number(e.weight_kg), 1)} kg</Badge>
          {e.labs.length > 0 && <Badge tone="sky">Exames</Badge>}
        </span>
      </header>
      <div className="grid gap-4 px-5 py-4">
        <blockquote className="border-l-2 border-plum-200 pl-3 text-[0.92rem] text-ink">“{e.patient_report}”</blockquote>
        {e.events.length > 0 && <div className="flex flex-wrap gap-1.5">{e.events.map((ev, i) => <Badge key={i} tone="amber"><Sparkles className="size-3" />{ev.title}</Badge>)}</div>}
        {e.alerts.map((a, i) => (
          <div key={i} className={cx('flex gap-2 rounded-md px-3 py-2 text-[0.86rem]', a.level === 'alert' ? 'bg-rose-50' : 'bg-amber-50')}>
            <AlertTriangle className={cx('mt-0.5 size-4 shrink-0', a.level === 'alert' ? 'text-rose-600' : 'text-amber-600')} aria-hidden />
            <span><strong>{a.title}.</strong> {a.detail}</span>
          </div>
        ))}
        {consultation && (
          <div className="grid gap-1 text-[0.86rem]">
            <p className="inline-flex items-center gap-1.5 font-medium"><ClipboardList className="size-4 text-plum-700" />Conduta registrada na consulta do mês {consultation.month}</p>
            {consultation.strategies.length > 0 && <ul className="ml-6 list-disc text-ink-soft">{consultation.strategies.map((s) => <li key={s}>{strategyLabel(s)}</li>)}</ul>}
            {consultation.referral && <p className="ml-6 text-ink-soft">Encaminhamento: {consultation.referral_to || 'registrado'}</p>}
            {consultation.justification && <p className="ml-6 text-ink-soft"><span className="text-ink">Justificativa:</span> {consultation.justification}</p>}
          </div>
        )}
        {plan && <p className="inline-flex items-center gap-1.5 text-[0.86rem] text-ink-soft"><Salad className="size-4 text-leaf-600" />Plano v{plan.version} · {Math.round(plan.totals.kcal ?? 0)} kcal · {Math.round(plan.totals.protein_g ?? 0)} g proteína</p>}
        {showTrace && (
          <div>
            <button className="inline-flex items-center gap-1 text-[0.84rem] font-semibold text-plum-700" aria-expanded={open} onClick={() => setOpen(!open)}>
              Por que isso aconteceu? <ChevronDown className={cx('size-4 transition-transform', open && 'rotate-180')} />
            </button>
            {open && (
              <div className="rise mt-2 rounded-md bg-surface p-3 text-[0.82rem]">
                <ul className="grid gap-1">{e.trace.rules.map((r, i) => <li key={i} className="flex justify-between gap-3"><span>{r.rule}</span><span className="text-right font-medium tabular text-ink-soft">{r.effect}</span></li>)}</ul>
                <p className="mt-2 border-t border-line pt-2 text-ink-soft">
                  Gasto estimado {e.trace.energy.tdee} kcal · plano {e.trace.energy.plan_kcal} kcal · ingestão estimada {e.trace.energy.intake_kcal} kcal · balanço {e.trace.energy.balance_kcal} kcal/dia
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </article>
  )
}

export function Timeline({ evolutions, consultations, plans, showTrace = true }: { evolutions: Evolution[]; consultations: ConsultationRow[]; plans: PlanVersion[]; showTrace?: boolean }) {
  if (!evolutions.length) return <Card><Empty title="Nenhum mês concluído">Registre a consulta e finalize o mês para ver a resposta do paciente.</Empty></Card>
  return (
    <div className="grid gap-4">
      {[...evolutions].reverse().map((e) => {
        const cons = consultations.find((c) => c.month === e.month - 1 && c.status === 'submitted')
        const plan = cons?.plan_version_id ? plans.find((p) => p.id === cons.plan_version_id) : [...plans].filter((p) => p.month <= e.month - 1).at(-1)
        return <MonthCard key={e.id} e={e} consultation={cons} plan={plan} showTrace={showTrace} />
      })}
    </div>
  )
}

export function SummaryCards({ evolutions, initialWeight }: { evolutions: Evolution[]; initialWeight: number | null }) {
  const last = evolutions.at(-1)
  const avg = evolutions.length ? Math.round(evolutions.reduce((a, e) => a + e.adherence_pct, 0) / evolutions.length) : null
  const delta = last && initialWeight != null ? Number(last.weight_kg) - initialWeight : null
  const alerts = evolutions.reduce((a, e) => a + e.alerts.length, 0)
  return (
    <Card className="grid grid-cols-2 divide-line sm:grid-cols-4 sm:divide-x">
      {[
        ['Peso atual', last ? `${dec(Number(last.weight_kg), 1)} kg` : initialWeight ? `${initialWeight} kg` : '—'],
        ['Variação', delta != null ? `${delta > 0 ? '+' : ''}${dec(delta, 1)} kg` : '—'],
        ['Adesão média', avg != null ? `${avg}%` : '—'],
        ['Alertas', String(alerts)],
      ].map(([k, v]) => <div key={k} className="px-5 py-4"><p className="text-[0.78rem] text-ink-soft">{k}</p><p className="mt-0.5 font-display text-xl font-semibold tabular">{v}</p></div>)}
    </Card>
  )
}


