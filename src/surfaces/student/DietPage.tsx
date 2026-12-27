import { useEffect, useMemo, useRef, useState } from 'react'
import { GitCompare, History, Plus, Save, Search, Trash2, X } from 'lucide-react'
import { useStudent } from '../../lib/student'
import { sb } from '../../lib/supabase'
import { errMsg, useLoad } from '../../lib/hooks'
import { loadFoods, searchFoods, type FoodRow } from '../../lib/foods'
import type { PlanVersion } from '../../lib/types'
import { analyzePlan, computeTotals, estimateNeeds, itemNutrients, macroSplit } from '../../../supabase/functions/_shared/engine/nutrition.ts'
import type { PlanMeal, Totals } from '../../../supabase/functions/_shared/engine/types.ts'
import { setEvaDraft } from '../../eva/store'
import { EvaAssistant } from '../../eva/EvaAssistant'
import { Badge, Button, Card, CardHeader, Dialog, Empty, ErrorNote, Input, Loading, Meter, Notice, PageHeader, Select, Tabs, TextAreaField, cx, useToast } from '../../ui'
import { dec } from '../../lib/format'

const DEFAULT_MEALS: PlanMeal[] = [
  { name: 'Café da manhã', time: '07:00', items: [] }, { name: 'Lanche da manhã', time: '10:00', items: [] },
  { name: 'Almoço', time: '12:30', items: [] }, { name: 'Lanche da tarde', time: '16:00', items: [] }, { name: 'Jantar', time: '19:30', items: [] },
]

export default function DietPage() {
  const { data, loading, error, reload } = useStudent()
  const foodsQ = useLoad(loadFoods, [])
  const toast = useToast()
  const [tab, setTab] = useState<'montar' | 'versoes'>('montar')
  const [meals, setMeals] = useState<PlanMeal[]>(DEFAULT_MEALS)
  const [dirty, setDirty] = useState(false)
  const [saveOpen, setSaveOpen] = useState(false)
  const loadedFrom = useRef<string | null>(null)

  const latest = data?.plans.at(-1) ?? null
  useEffect(() => {
    const key = latest?.id ?? 'none'
    if (loadedFrom.current === key) return
    loadedFrom.current = key
    setMeals(latest ? structuredClone(latest.meals) : DEFAULT_MEALS)
    setDirty(false)
  }, [latest])

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault() }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  useEffect(() => { setEvaDraft(dirty ? meals : null) }, [meals, dirty])
  useEffect(() => () => setEvaDraft(null), [])

  const byId = foodsQ.data?.byId
  const totals = useMemo(() => (byId ? computeTotals(meals, byId) : null), [meals, byId])

  if (loading || foodsQ.loading) return <Loading label="Carregando tabela de alimentos…" />
  if (error || foodsQ.error) return <ErrorNote error={error ?? foodsQ.error!} onRetry={() => { reload(); foodsQ.reload() }} />
  if (!data?.patient || !data.simulation) return <Card><Empty title="Sem paciente atribuído">O construtor de dieta fica disponível quando você receber um paciente.</Empty></Card>

  const p = data.patient
  const sim = data.simulation
  const weight = data.evolutions.at(-1)?.weight_kg ?? p.weight_kg
  const profile = { ...p, weight_kg: weight != null ? Number(weight) : null }
  const needs = estimateNeeds(profile)
  const conds = data.conditions.map((c) => ({ condition_code: c.condition_code, severity: c.severity, custom_name: c.custom_name }))
  const names = meals.flatMap((m) => m.items.map((i) => byId!.get(i.food_id)?.name ?? ''))
  const warnings = totals ? analyzePlan(totals, profile, conds, names) : []
  const locked = sim.status !== 'active'

  const change = (fn: (m: PlanMeal[]) => PlanMeal[]) => { setMeals((m) => fn(structuredClone(m))); setDirty(true) }

  return (
    <>
      <PageHeader title="Plano alimentar" subtitle={`${p.full_name} · mês ${sim.current_month} · ${latest ? `versão atual v${latest.version}` : 'nenhuma versão salva'}`}
        actions={tab === 'montar' && <Button icon={<Save className="size-4" />} disabled={locked || !totals?.items} onClick={() => setSaveOpen(true)}>Salvar nova versão</Button>} />
      {locked && <Notice tone="amber" className="mb-4" title={sim.status === 'paused' ? 'Simulação pausada' : 'Simulação concluída'}>Você pode consultar as versões, mas não salvar novas.</Notice>}
      <Tabs value={tab} onChange={setTab} tabs={[{ id: 'montar', label: 'Montar plano' }, { id: 'versoes', label: `Versões (${data.plans.length})` }]} />

      {tab === 'montar' ? (
        <div className="mt-5 grid gap-6 xl:grid-cols-[1fr_360px]">
          <div className="grid content-start gap-4">
            {meals.map((meal, mi) => (
              <MealCard key={mi} meal={meal} foods={foodsQ.data!.foods} byId={byId!} disabled={locked}
                onRename={(name) => change((m) => { m[mi].name = name; return m })}
                onTime={(time) => change((m) => { m[mi].time = time; return m })}
                onAdd={(id) => change((m) => { m[mi].items.push({ food_id: id, grams: 100 }); return m })}
                onGrams={(ii, g) => change((m) => { m[mi].items[ii].grams = g; return m })}
                onRemoveItem={(ii) => change((m) => { m[mi].items.splice(ii, 1); return m })}
                onRemove={() => change((m) => { m.splice(mi, 1); return m })}
              />
            ))}
            {!locked && <Button variant="secondary" icon={<Plus className="size-4" />} onClick={() => change((m) => [...m, { name: 'Nova refeição', time: '', items: [] }])}>Adicionar refeição</Button>}
            <p className="text-[0.78rem] text-ink-faint">Quantidades em gramas (porção comestível). Composição: TACO 4ª ed. (NEPA/UNICAMP, 2011). Medidas caseiras ainda não estão disponíveis.</p>
          </div>
          <aside className="xl:sticky xl:top-8 xl:self-start">
            <TotalsPanel totals={totals!} needs={needs} weight={profile.weight_kg} warnings={warnings} />
          </aside>
        </div>
      ) : (
        <Versions plans={data.plans} byId={byId!} onRestore={(v) => { setMeals(structuredClone(v.meals)); setDirty(true); setTab('montar'); toast(`Versão ${v.version} carregada para edição`, 'plum') }} />
      )}

      <SaveDialog open={saveOpen} onClose={() => setSaveOpen(false)} hasAlerts={warnings.some((w) => w.level === 'alert')}
        onSave={async (justification) => {
          const { error } = await sb().from('meal_plan_versions').insert({ simulation_id: sim.id, version: 0, month: 0, meals, totals, kcal_target: needs.target, justification, created_by: (await sb().auth.getUser()).data.user!.id })
          if (error) throw error
          setDirty(false); setSaveOpen(false); loadedFrom.current = null
          toast('Nova versão do plano salva'); await reload()
        }} />
    </>
  )
}

function MealCard({ meal, foods, byId, disabled, onRename, onTime, onAdd, onGrams, onRemoveItem, onRemove }: {
  meal: PlanMeal; foods: FoodRow[]; byId: Map<number, FoodRow>; disabled: boolean
  onRename: (n: string) => void; onTime: (t: string) => void; onAdd: (id: number) => void; onGrams: (i: number, g: number) => void; onRemoveItem: (i: number) => void; onRemove: () => void
}) {
  const [q, setQ] = useState('')
  const [active, setActive] = useState(0)
  const results = useMemo(() => searchFoods(foods, q), [foods, q])
  const kcal = meal.items.reduce((a, i) => a + (itemNutrients(byId.get(i.food_id)!, i.grams).kcal ?? 0), 0)
  const pick = (id: number) => { onAdd(id); setQ(''); setActive(0) }
  return (
    <Card>
      <div className="flex flex-wrap items-center gap-2 border-b border-line px-4 py-3">
        <Input aria-label="Nome da refeição" className="h-9 w-auto min-w-0 flex-1 border-transparent font-display font-semibold hover:border-line-strong sm:max-w-[16rem]" value={meal.name} disabled={disabled} onChange={(e) => onRename(e.target.value)} />
        <Input aria-label="Horário" type="time" className="h-9 w-28" value={meal.time ?? ''} disabled={disabled} onChange={(e) => onTime(e.target.value)} />
        <span className="ml-auto text-[0.84rem] font-semibold tabular text-plum-800">{Math.round(kcal)} kcal</span>
        {!disabled && <Button size="sm" variant="ghost" aria-label={`Remover ${meal.name}`} onClick={onRemove}><Trash2 className="size-4" /></Button>}
      </div>
      {meal.items.length > 0 && (
        <ul className="divide-y divide-line">
          {meal.items.map((it, i) => {
            const f = byId.get(it.food_id)
            if (!f) return <li key={i} className="px-4 py-2 text-sm text-rose-600">Alimento removido da tabela</li>
            const n = itemNutrients(f, it.grams)
            return (
              <li key={i} className="grid grid-cols-[1fr_auto] items-center gap-x-3 gap-y-1 px-4 py-2.5 sm:grid-cols-[1fr_6rem_13rem_auto]">
                <span className="text-[0.9rem]">{f.name}</span>
                <div className="flex items-center gap-1"><Input aria-label={`Gramas de ${f.name}`} type="number" min={1} max={2000} className="h-8 w-20 text-right tabular" value={it.grams} disabled={disabled} onChange={(e) => onGrams(i, Math.max(0, Number(e.target.value)))} /><span className="text-[0.78rem] text-ink-faint">g</span></div>
                <span className="text-[0.78rem] tabular whitespace-nowrap text-ink-soft">{dec(n.kcal ?? 0, 0)} kcal · P {dec(n.protein_g ?? 0)} · C {dec(n.carbs_g ?? 0)} · G {dec(n.fat_g ?? 0)}</span>
                {!disabled && <button className="justify-self-end rounded p-1 text-ink-faint hover:text-rose-600" aria-label={`Remover ${f.name}`} onClick={() => onRemoveItem(i)}><X className="size-4" /></button>}
              </li>
            )
          })}
        </ul>
      )}
      {!disabled && (
        <div className="relative px-4 py-3">
          <Search className="pointer-events-none absolute top-1/2 left-7 size-4 -translate-y-1/2 text-ink-faint" />
          <Input role="combobox" aria-expanded={results.length > 0} aria-label={`Buscar alimento para ${meal.name}`} placeholder="Buscar alimento (ex.: arroz integral, banana)" className="pl-9" value={q}
            onChange={(e) => { setQ(e.target.value); setActive(0) }}
            onKeyDown={(e) => {
              if (e.key === 'ArrowDown') { e.preventDefault(); setActive((a) => Math.min(a + 1, results.length - 1)) }
              if (e.key === 'ArrowUp') { e.preventDefault(); setActive((a) => Math.max(a - 1, 0)) }
              if (e.key === 'Enter' && results[active]) { e.preventDefault(); pick(results[active].id) }
              if (e.key === 'Escape') setQ('')
            }} />
          {q && (
            <ul role="listbox" className="pop absolute inset-x-4 top-full z-20 mt-1 max-h-72 overflow-y-auto rounded-md border border-line bg-white py-1 shadow-[var(--shadow-lift)]">
              {results.length ? results.map((f, i) => (
                <li key={f.id} role="option" aria-selected={i === active}>
                  <button className={cx('flex w-full items-center justify-between gap-3 px-3 py-2 text-left text-[0.88rem]', i === active ? 'bg-lav-100' : 'hover:bg-lav-50')} onMouseEnter={() => setActive(i)} onClick={() => pick(f.id)}>
                    <span>{f.name}</span><span className="shrink-0 text-[0.76rem] tabular text-ink-faint">{f.kcal != null ? `${dec(f.kcal, 0)} kcal/100 g` : 'sem dado'}</span>
                  </button>
                </li>
              )) : <li className="px-3 py-2 text-sm text-ink-soft">Nenhum alimento encontrado na TACO.</li>}
            </ul>
          )}
        </div>
      )}
    </Card>
  )
}

function TotalsPanel({ totals, needs, weight, warnings }: { totals: Totals; needs: { bmr: number; tdee: number; target: number }; weight: number | null; warnings: ReturnType<typeof analyzePlan> }) {
  const split = macroSplit(totals)
  const pkg = weight ? totals.protein_g / weight : null
  const pct = needs.target ? (totals.kcal / needs.target) * 100 : 0
  return (
    <div className="grid gap-4">
      <Card className="p-5">
        <p className="text-[0.8rem] text-ink-soft">Energia do plano</p>
        <p className="font-display text-[2rem] font-semibold tabular leading-tight">{dec(totals.kcal, 0)} <span className="text-base text-ink-soft">kcal</span></p>
        <div className="mt-2"><Meter value={Math.min(pct, 150)} max={150} label="Energia em relação à meta" tone={pct < 80 || pct > 115 ? 'amber' : 'leaf'} /></div>
        <p className="mt-1.5 text-[0.78rem] text-ink-soft">Meta estimada {needs.target} kcal · GEB {needs.bmr} · GET {needs.tdee}</p>
        <div className="mt-4 flex h-3 overflow-hidden rounded-full" role="img" aria-label={`Carboidratos ${split.carbs}%, proteínas ${split.protein}%, gorduras ${split.fat}%`}>
          <span className="grow-bar bg-sky-600" style={{ width: `${split.carbs}%` }} /><span className="grow-bar bg-plum-600" style={{ width: `${split.protein}%` }} /><span className="grow-bar bg-amber-600" style={{ width: `${split.fat}%` }} />
        </div>
        <dl className="mt-3 grid grid-cols-3 gap-2 text-[0.8rem]">
          <div><dt className="flex items-center gap-1 text-ink-soft"><span className="size-2 rounded-full bg-sky-600" />Carboidratos</dt><dd className="font-semibold tabular">{dec(totals.carbs_g, 0)} g · {split.carbs}%</dd></div>
          <div><dt className="flex items-center gap-1 text-ink-soft"><span className="size-2 rounded-full bg-plum-600" />Proteínas</dt><dd className="font-semibold tabular">{dec(totals.protein_g, 0)} g · {split.protein}%</dd></div>
          <div><dt className="flex items-center gap-1 text-ink-soft"><span className="size-2 rounded-full bg-amber-600" />Gorduras</dt><dd className="font-semibold tabular">{dec(totals.fat_g, 0)} g · {split.fat}%</dd></div>
        </dl>
        <dl className="mt-4 grid grid-cols-2 gap-x-4 gap-y-1.5 border-t border-line pt-3 text-[0.82rem]">
          {[
            ['Proteína/kg', pkg ? `${dec(pkg)} g/kg` : '—'], ['Fibras', `${dec(totals.fiber_g)} g`], ['Gordura saturada', `${dec(totals.sat_fat_g)} g`],
            ['Sódio', `${dec(totals.sodium_mg, 0)} mg`], ['Ferro', `${dec(totals.iron_mg)} mg`], ['Cálcio', `${dec(totals.calcium_mg, 0)} mg`], ['Potássio', `${dec(totals.potassium_mg, 0)} mg`], ['Refeições', String(totals.meals)],
          ].map(([k, v]) => <div key={k} className="flex justify-between"><dt className="text-ink-soft">{k}</dt><dd className="font-medium tabular">{v}</dd></div>)}
        </dl>
      </Card>
      <Card>
        <CardHeader title="Alertas educacionais" subtitle="Regras de apoio ao raciocínio. A decisão é sua." action={<EvaAssistant state={warnings.some((w) => w.level === 'alert') ? 'warning' : warnings.length ? 'explaining' : 'success'} size={40} />} />
        <ul className="grid gap-2 p-4">
          {warnings.length ? warnings.map((w) => (
            <li key={w.code + w.message} className={cx('rounded-md px-3 py-2 text-[0.84rem]', w.level === 'alert' ? 'bg-rose-50 text-ink' : w.level === 'attention' ? 'bg-amber-50 text-ink' : 'bg-sky-50 text-ink')}>{w.message}</li>
          )) : <li className="rounded-md bg-leaf-50 px-3 py-2 text-[0.84rem]">Nenhum alerta para este plano.</li>}
        </ul>
      </Card>
    </div>
  )
}

function SaveDialog({ open, onClose, onSave, hasAlerts }: { open: boolean; onClose: () => void; onSave: (j: string) => Promise<void>; hasAlerts: boolean }) {
  const [j, setJ] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string | null>(null)
  return (
    <Dialog open={open} onClose={onClose} title="Salvar nova versão"
      footer={<><Button variant="ghost" onClick={onClose}>Cancelar</Button><Button loading={busy} disabled={j.trim().length < 10} onClick={async () => { setBusy(true); setErr(null); try { await onSave(j.trim()); setJ('') } catch (e) { setErr(errMsg(e)) } finally { setBusy(false) } }}>Salvar versão</Button></>}>
      {hasAlerts && <Notice tone="rose" className="mb-3">O plano tem alertas importantes. Você pode salvar, mas explique o motivo na justificativa.</Notice>}
      <TextAreaField label="Justificativa da conduta" rows={4} value={j} onChange={(e) => setJ(e.target.value)} hint="Mínimo de 10 caracteres. Explique o que mudou e por quê — o professor avalia esse raciocínio." />
      <p className="mt-2 text-[0.78rem] text-ink-faint">Versões salvas não podem ser editadas; cada mudança vira uma nova versão.</p>
      {err && <p className="mt-2 text-sm text-rose-600">{err}</p>}
    </Dialog>
  )
}

function Versions({ plans, byId, onRestore }: { plans: PlanVersion[]; byId: Map<number, FoodRow>; onRestore: (v: PlanVersion) => void }) {
  const [a, setA] = useState<string>(plans.at(-2)?.id ?? '')
  const [b, setB] = useState<string>(plans.at(-1)?.id ?? '')
  if (!plans.length) return <Card className="mt-5"><Empty icon={<History className="size-5" />} title="Nenhuma versão salva">Monte o plano e salve a primeira versão com sua justificativa.</Empty></Card>
  const A = plans.find((p) => p.id === a), B = plans.find((p) => p.id === b)
  const tot = (p?: PlanVersion) => (p ? computeTotals(p.meals, byId) : null)
  const ta = tot(A), tb = tot(B)
  const foodsOf = (p?: PlanVersion) => new Set(p?.meals.flatMap((m) => m.items.map((i) => byId.get(i.food_id)?.name ?? '')) ?? [])
  const fa = foodsOf(A), fb = foodsOf(B)
  return (
    <div className="mt-5 grid gap-6">
      <Card>
        <CardHeader title="Histórico" />
        <ul className="divide-y divide-line">
          {[...plans].reverse().map((p) => (
            <li key={p.id} className="flex flex-wrap items-start gap-3 px-5 py-3">
              <Badge tone="plum">v{p.version}</Badge>
              <div className="min-w-0 flex-1">
                <p className="text-[0.86rem] text-ink-soft">Mês {p.month} · {new Date(p.created_at).toLocaleString('pt-BR')} · {dec(Number(p.totals.kcal ?? 0), 0)} kcal</p>
                <p className="mt-0.5 text-[0.92rem]">{p.justification}</p>
              </div>
              <Button size="sm" variant="ghost" onClick={() => onRestore(p)}>Usar como base</Button>
            </li>
          ))}
        </ul>
      </Card>
      {plans.length > 1 && (
        <Card>
          <CardHeader title="Comparar versões" action={<GitCompare className="size-4 text-plum-700" />} />
          <div className="grid gap-3 px-5 pt-4 sm:grid-cols-2">
            <Select aria-label="Versão A" value={a} onChange={(e) => setA(e.target.value)}>{plans.map((p) => <option key={p.id} value={p.id}>Versão {p.version} (mês {p.month})</option>)}</Select>
            <Select aria-label="Versão B" value={b} onChange={(e) => setB(e.target.value)}>{plans.map((p) => <option key={p.id} value={p.id}>Versão {p.version} (mês {p.month})</option>)}</Select>
          </div>
          {ta && tb && (
            <div className="overflow-x-auto p-5">
              <table className="w-full min-w-[420px] text-sm">
                <thead className="text-left text-[0.76rem] text-ink-faint"><tr><th className="py-1.5 font-medium">Nutriente</th><th className="font-medium">v{A!.version}</th><th className="font-medium">v{B!.version}</th><th className="font-medium">Diferença</th></tr></thead>
                <tbody className="divide-y divide-line">
                  {([['kcal', 'Energia', 'kcal', 0], ['protein_g', 'Proteínas', 'g', 1], ['carbs_g', 'Carboidratos', 'g', 1], ['fat_g', 'Gorduras', 'g', 1], ['fiber_g', 'Fibras', 'g', 1], ['sat_fat_g', 'Saturada', 'g', 1], ['sodium_mg', 'Sódio', 'mg', 0]] as [keyof Totals, string, string, number][]).map(([k, l, u, d]) => {
                    const diff = tb[k] - ta[k]
                    return <tr key={k}><td className="py-2">{l}</td><td className="tabular">{dec(ta[k], d)} {u}</td><td className="tabular">{dec(tb[k], d)} {u}</td><td className={cx('tabular font-medium', diff > 0 ? 'text-leaf-600' : diff < 0 ? 'text-rose-600' : 'text-ink-faint')}>{diff > 0 ? '+' : ''}{dec(diff, d)} {u}</td></tr>
                  })}
                </tbody>
              </table>
              <div className="mt-4 grid gap-3 text-[0.84rem] sm:grid-cols-2">
                <div><p className="font-medium text-leaf-600">Entraram na v{B!.version}</p><p className="text-ink-soft">{[...fb].filter((x) => !fa.has(x)).join(', ') || 'Nenhum alimento novo'}</p></div>
                <div><p className="font-medium text-rose-600">Saíram</p><p className="text-ink-soft">{[...fa].filter((x) => !fb.has(x)).join(', ') || 'Nenhum alimento removido'}</p></div>
              </div>
              <p className="mt-3 text-[0.84rem]"><span className="font-medium">Justificativa da v{B!.version}:</span> <span className="text-ink-soft">{B!.justification}</span></p>
            </div>
          )}
        </Card>
      )}
    </div>
  )
}
