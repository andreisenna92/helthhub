import { useMemo, useState } from 'react'
import { Copy, Eye, Minus, Plus, Repeat2, Save, Search, Send, Trash2 } from 'lucide-react'
import { Panel, Pill } from '../components/ui'
import { foods, initialPlan, type Meal } from '../data/demo'

const byId = Object.fromEntries(foods.map((f) => [f.id, f]))
const fmt = (n: number, d = 0) => n.toLocaleString('pt-BR', { maximumFractionDigits: d, minimumFractionDigits: d })

function itemTotals(foodId: string, qty: number) {
  const f = byId[foodId]
  const g = f.portion.grams * qty
  return { g, kcal: (f.kcal * g) / 100, p: (f.p * g) / 100, c: (f.c * g) / 100, gord: (f.g * g) / 100 }
}
function mealTotals(m: Meal) {
  return m.items.reduce((a, i) => { const t = itemTotals(i.foodId, i.qty); return { kcal: a.kcal + t.kcal, p: a.p + t.p, c: a.c + t.c, gord: a.gord + t.gord } }, { kcal: 0, p: 0, c: 0, gord: 0 })
}

const targets = { kcal: 1700, p: 110, c: 190, gord: 55 }

export default function PlanEditor() {
  const [plan, setPlan] = useState<Meal[]>(initialPlan)
  const [active, setActive] = useState('almoco')
  const [query, setQuery] = useState('')
  const [status, setStatus] = useState<'draft' | 'published'>('draft')
  const meal = plan.find((m) => m.id === active)!

  const total = useMemo(() => plan.map(mealTotals).reduce((a, t) => ({ kcal: a.kcal + t.kcal, p: a.p + t.p, c: a.c + t.c, gord: a.gord + t.gord }), { kcal: 0, p: 0, c: 0, gord: 0 }), [plan])
  const results = query.length > 1 ? foods.filter((f) => f.name.toLowerCase().includes(query.toLowerCase())).slice(0, 6) : []

  const update = (fn: (m: Meal) => Meal) => { setStatus('draft'); setPlan((p) => p.map((m) => (m.id === active ? fn(m) : m))) }
  const setQty = (idx: number, d: number) => update((m) => ({ ...m, items: m.items.map((it, i) => (i === idx ? { ...it, qty: Math.max(0.5, it.qty + d) } : it)) }))
  const remove = (idx: number) => update((m) => ({ ...m, items: m.items.filter((_, i) => i !== idx) }))
  const add = (foodId: string) => { update((m) => ({ ...m, items: [...m.items, { foodId, qty: 1 }] })); setQuery('') }

  const macro = [
    { k: 'kcal', label: 'Energia', unit: 'kcal', v: total.kcal, t: targets.kcal, color: 'bg-ink' },
    { k: 'p', label: 'Proteína', unit: 'g', v: total.p, t: targets.p, color: 'bg-sage-500' },
    { k: 'c', label: 'Carboidrato', unit: 'g', v: total.c, t: targets.c, color: 'bg-iris-500' },
    { k: 'g', label: 'Gordura', unit: 'g', v: total.gord, t: targets.gord, color: 'bg-amber-500' },
  ]

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-ink-soft">Marina Albuquerque · vigência 11/12 a 08/01</p>
          <h1 className="font-display text-3xl font-semibold tracking-tight sm:text-4xl">Plano alimentar · dezembro</h1>
          <div className="mt-2">{status === 'draft' ? <Pill tone="amber">Rascunho: a paciente ainda não vê</Pill> : <Pill tone="sage">Publicado para a paciente</Pill>}</div>
        </div>
        <div className="flex flex-wrap gap-2 text-sm">
          <button className="flex items-center gap-1.5 rounded-full border border-line bg-card px-3.5 py-2 hover:border-ink"><Copy size={16} /> Duplicar plano anterior</button>
          <button className="flex items-center gap-1.5 rounded-full border border-line bg-card px-3.5 py-2 hover:border-ink"><Save size={16} /> Salvar como modelo</button>
          <button className="flex items-center gap-1.5 rounded-full border border-line bg-card px-3.5 py-2 hover:border-ink"><Eye size={16} /> Ver como a paciente</button>
          <button onClick={() => setStatus('published')} className="flex items-center gap-1.5 rounded-full bg-ink px-4 py-2 font-medium text-white hover:bg-sage-800"><Send size={16} /> Revisar e publicar</button>
        </div>
      </div>

      <div className="grid gap-5 xl:grid-cols-[200px_1fr_260px]">
        <nav aria-label="Refeições" className="flex gap-2 overflow-x-auto xl:flex-col">
          {plan.map((m) => {
            const t = mealTotals(m)
            return (
              <button key={m.id} onClick={() => setActive(m.id)}
                className={`min-w-40 rounded-2xl border px-4 py-3 text-left ${active === m.id ? 'border-ink bg-card' : 'border-line bg-card/60 hover:border-ink-faint'}`}>
                <p className="flex justify-between text-sm"><span className="font-medium">{m.name}</span><span className="text-ink-faint tabular">{m.time}</span></p>
                <p className="text-xs text-ink-soft tabular">{fmt(t.kcal)} kcal · {m.items.length} {m.items.length === 1 ? 'item' : 'itens'}</p>
              </button>
            )
          })}
        </nav>

        <Panel>
          <div className="flex flex-wrap items-baseline justify-between gap-2 border-b border-line px-5 py-4">
            <h2 className="font-display text-xl font-semibold">{meal.name} <span className="font-sans text-base font-normal text-ink-faint tabular">{meal.time}</span></h2>
            <span className="text-sm text-ink-soft tabular">{fmt(mealTotals(meal).kcal)} kcal</span>
          </div>
          <ul className="divide-y divide-line">
            {meal.items.map((it, idx) => {
              const f = byId[it.foodId]; const t = itemTotals(it.foodId, it.qty)
              return (
                <li key={idx} className="px-5 py-3.5">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="min-w-0 flex-1 basis-48">
                      <p className="font-medium">{f.name}</p>
                      
                    </div>
                    <div className="flex items-center gap-1 rounded-full border border-line">
                      <button aria-label="Diminuir" onClick={() => setQty(idx, -0.5)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-surface"><Minus size={14} /></button>
                      <span className="w-8 text-center text-sm tabular">{fmt(it.qty, it.qty % 1 ? 1 : 0)}</span>
                      <button aria-label="Aumentar" onClick={() => setQty(idx, 0.5)} className="grid h-8 w-8 place-items-center rounded-full hover:bg-surface"><Plus size={14} /></button>
                    </div>
                    <span className="w-20 text-right font-display font-semibold tabular">{fmt(t.kcal)} <span className="font-sans text-xs font-normal text-ink-faint">kcal</span></span>
                    <button aria-label={`Remover ${f.name}`} onClick={() => remove(idx)} className="grid h-8 w-8 place-items-center rounded-full text-ink-faint hover:bg-coral-50 hover:text-coral-500"><Trash2 size={16} /></button>
                  </div>
                  <p className="mt-1 text-xs text-ink-soft tabular">{fmt(it.qty, it.qty % 1 ? 1 : 0)} {it.qty > 1 ? f.portion.plural : f.portion.label} ({fmt(t.g)} g) · P {fmt(t.p, 1)} · C {fmt(t.c, 1)} · G {fmt(t.gord, 1)}</p>
                  {it.subs && (
                    <p className="mt-2 flex items-center gap-1.5 text-xs text-iris-600"><Repeat2 size={14} /> Substituição: {it.subs.map((s) => byId[s].name).join(', ')}</p>
                  )}
                </li>
              )
            })}
          </ul>
          <div className="border-t border-line p-5">
            <label className="flex items-center gap-2 rounded-xl border border-line px-3 py-2 focus-within:border-ink">
              <Search size={16} className="text-ink-faint" />
              <input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Adicionar alimento (ex.: aveia, frango, banana)" className="w-full bg-transparent text-sm focus:outline-none" />
            </label>
            {results.length > 0 && (
              <ul className="mt-2 overflow-hidden rounded-xl border border-line">
                {results.map((f) => (
                  <li key={f.id}><button onClick={() => add(f.id)} className="flex w-full justify-between px-3 py-2 text-left text-sm hover:bg-surface">
                    <span>{f.name}</span><span className="text-ink-faint tabular">{fmt(f.kcal)} kcal / 100 g</span></button></li>
                ))}
              </ul>
            )}
            {meal.note && <p className="mt-4 rounded-xl bg-sage-50 p-3 text-sm text-sage-800">Orientação: {meal.note}</p>}
          </div>
        </Panel>

        <aside className="space-y-4">
          <Panel className="p-5">
            <h2 className="font-display text-lg font-semibold">Total do dia</h2>
            <div className="mt-4 space-y-4">
              {macro.map((m) => (
                <div key={m.k}>
                  <div className="flex justify-between text-sm"><span className="text-ink-soft">{m.label}</span>
                    <span className="tabular"><span className="font-medium">{fmt(m.v)}</span> / {fmt(m.t)} {m.unit}</span></div>
                  <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-surface"><div className={`h-full rounded-full ${m.color}`} style={{ width: `${Math.min(100, (m.v / m.t) * 100)}%` }} /></div>
                </div>
              ))}
            </div>
            <p className="mt-4 text-xs text-ink-faint">Metas definidas pela nutricionista para esta paciente.</p>
          </Panel>
          <Panel className="p-4 text-xs leading-relaxed text-ink-soft">
            <p className="font-medium text-ink">Fonte dos valores</p>
            <p className="mt-1">Neste protótipo, os valores nutricionais são aproximados e servem só para demonstração. Na versão real, cada alimento mostra a fonte (ex.: TACO, 4ª edição).</p>
            <p className="mt-2">Os totais são calculados automaticamente, mas o plano só chega à paciente depois de revisado e publicado pela nutricionista.</p>
          </Panel>
        </aside>
      </div>
    </>
  )
}
