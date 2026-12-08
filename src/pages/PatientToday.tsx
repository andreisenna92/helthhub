import { useMemo, useState } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { CalendarClock, Check, Droplet, MessageCircle, Minus, Target } from 'lucide-react'
import { Panel, Ring } from '../components/ui'
import { foods, initialPlan, weightSeries } from '../data/demo'

const foodName = (id: string) => foods.find((f) => f.id === id)?.name ?? id
const periods = [{ k: '30d', n: 3 }, { k: '90d', n: 7 }, { k: 'Tudo', n: 99 }]

export default function PatientToday() {
  const [done, setDone] = useState<Record<string, boolean>>({ cafe: true, almoco: true })
  const [water, setWater] = useState(1250)
  const [period, setPeriod] = useState('90d')
  const doneCount = Object.values(done).filter(Boolean).length
  const series = useMemo(() => weightSeries.slice(-(periods.find((p) => p.k === period)?.n ?? 99)), [period])
  const lost = (weightSeries[0].kg - weightSeries[weightSeries.length - 1].kg).toFixed(1).replace('.', ',')

  return (
    <main className="mx-auto max-w-6xl px-4 py-6 lg:py-10">
      <p className="text-ink-soft">Quinta, 11 de dezembro</p>
      <h1 className="font-display text-4xl font-semibold tracking-tight">Bom dia, Marina</h1>

      <div className="mt-6 grid gap-5 lg:grid-cols-[1.1fr_1fr]">
        <div className="space-y-5">
          <Panel className="p-5 sm:p-6">
            <div className="flex flex-wrap items-center gap-6">
              <Ring value={doneCount} max={initialPlan.length} size={136} stroke={13}>
                <div><p className="font-display text-3xl font-semibold tabular leading-none">{doneCount}/{initialPlan.length}</p><p className="text-xs text-ink-soft">refeições</p></div>
              </Ring>
              <Ring value={water} max={2200} size={104} stroke={10} color="var(--color-iris-500)" track="var(--color-iris-50)">
                <div><p className="font-display text-xl font-semibold tabular leading-none">{(water / 1000).toFixed(2).replace('.', ',')} L</p><p className="text-[11px] text-ink-soft">de 2,2 L</p></div>
              </Ring>
              <div className="flex flex-col gap-2">
                <button onClick={() => setWater((w) => w + 250)} className="flex items-center gap-2 rounded-full bg-iris-50 px-4 py-2 text-sm font-medium text-iris-600 hover:bg-iris-100">
                  <Droplet size={16} /> Registrar um copo (250 ml)</button>
                <button onClick={() => setWater((w) => Math.max(0, w - 250))} className="flex items-center gap-2 self-start rounded-full px-3 py-1.5 text-xs text-ink-soft hover:text-ink">
                  <Minus size={14} /> Desfazer</button>
              </div>
            </div>
          </Panel>

          <Panel>
            <div className="flex items-baseline justify-between px-5 pt-5 sm:px-6">
              <h2 className="font-display text-xl font-semibold">Refeições de hoje</h2>
              <span className="text-sm text-ink-soft">Plano da Dra. Helena Duarte</span>
            </div>
            <ul className="mt-3 divide-y divide-line">
              {initialPlan.map((m) => (
                <li key={m.id} className="flex items-start gap-4 px-5 py-4 sm:px-6">
                  <button aria-pressed={!!done[m.id]} aria-label={`Marcar ${m.name} como feita`}
                    onClick={() => setDone((d) => ({ ...d, [m.id]: !d[m.id] }))}
                    className={`mt-0.5 grid h-7 w-7 shrink-0 place-items-center rounded-full border-2 transition-colors ${done[m.id] ? 'border-sage-500 bg-sage-500 text-white' : 'border-line hover:border-sage-500'}`}>
                    {done[m.id] && <Check size={16} strokeWidth={3} />}
                  </button>
                  <div className="min-w-0 flex-1">
                    <p className="flex items-baseline gap-2"><span className={`font-medium ${done[m.id] ? 'text-ink-soft' : ''}`}>{m.name}</span><span className="text-sm text-ink-faint tabular">{m.time}</span></p>
                    <p className="text-sm text-ink-soft">{m.items.map((i) => foodName(i.foodId)).join(', ')}</p>
                    {m.note && <p className="mt-1 text-xs text-sage-800">{m.note}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </Panel>
        </div>

        <div className="space-y-5">
          <Panel className="p-5 sm:p-6">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h2 className="font-display text-xl font-semibold">Seu peso</h2>
                <p className="text-sm text-ink-soft"><span className="font-display text-2xl font-semibold text-ink tabular">78,8 kg</span> · {lost} kg a menos desde setembro</p>
              </div>
              <div role="group" aria-label="Período" className="flex rounded-full border border-line p-0.5 text-sm">
                {periods.map((p) => (
                  <button key={p.k} onClick={() => setPeriod(p.k)} aria-pressed={period === p.k}
                    className={`rounded-full px-3 py-1 ${period === p.k ? 'bg-ink text-white' : 'text-ink-soft'}`}>{p.k}</button>
                ))}
              </div>
            </div>
            <div className="mt-4 h-52">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={series} margin={{ left: -18, right: 6, top: 6 }}>
                  <defs><linearGradient id="kg" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stopColor="#2E9B70" stopOpacity={0.22} /><stop offset="1" stopColor="#2E9B70" stopOpacity={0} /></linearGradient></defs>
                  <CartesianGrid vertical={false} stroke="#E2E8E4" />
                  <XAxis dataKey="d" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#8A9790' }} tickFormatter={(v) => (typeof v === 'number' ? v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : v)} />
                  <YAxis domain={['dataMin - 1', 'dataMax + 1']} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#8A9790' }} tickFormatter={(v) => (typeof v === 'number' ? v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : v)} />
                  <Tooltip formatter={(v) => [`${String(v).replace('.', ',')} kg`, 'Peso']} />
                  <Area type="monotone" dataKey="kg" animationDuration={500} stroke="#2E9B70" strokeWidth={2.5} fill="url(#kg)" dot={{ r: 3, fill: '#2E9B70' }} />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </Panel>

          <Panel className="p-5 sm:p-6">
            <h2 className="flex items-center gap-2 font-display text-xl font-semibold"><Target size={20} className="text-sage-500" /> Metas da nutricionista</h2>
            <ul className="mt-3 space-y-2 text-sm">
              <li className="flex justify-between"><span>Chegar a 76 kg</span><span className="text-ink-soft">até março</span></li>
              <li className="flex justify-between"><span>2,2 L de água por dia</span><span className="text-ink-soft">diária</span></li>
              <li className="flex justify-between"><span>Cintura abaixo de 84 cm</span><span className="text-ink-soft">hoje: 86 cm</span></li>
            </ul>
          </Panel>

          <div className="grid gap-3 sm:grid-cols-2">
            <Panel className="p-4">
              <p className="flex items-center gap-2 text-sm text-ink-soft"><CalendarClock size={16} className="text-iris-500" /> Próxima consulta</p>
              <p className="mt-1 font-medium">Qui, 18/12 · 09:00</p>
              <p className="text-sm text-ink-soft">Retorno online</p>
            </Panel>
            <Panel className="p-4">
              <p className="flex items-center gap-2 text-sm text-ink-soft"><MessageCircle size={16} className="text-iris-500" /> Mensagens</p>
              <p className="mt-1 font-medium">1 nova da Dra. Helena</p>
              <p className="text-sm text-ink-soft">"Como foi a semana com o novo lanche?"</p>
            </Panel>
          </div>
        </div>
      </div>
    </main>
  )
}
