import { useState } from 'react'
import { Outlet } from 'react-router-dom'
import { Bar, BarChart, CartesianGrid, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { BarChart3, Layers, ShieldOff } from 'lucide-react'
import { SideLayout } from '../Shell'
import { PageTitle, Panel, Pill } from '../../ui'
import { brl } from '../../lib/format'
import { mrrSeries, plans, revenueByPlan } from '../data/demo'

const items = [
  { to: '/prototipo/comercial', label: 'Receita', icon: BarChart3, end: true },
  { to: '/prototipo/comercial/planos', label: 'Planos e limites', icon: Layers },
]

const ctx = (
  <div>
    <p className="text-xs text-ink-faint">Plataforma · comercial</p>
    <p className="font-medium">Equipe Health Hub</p>
    <p className="mt-1 flex items-center gap-1 text-xs text-ink-faint"><ShieldOff size={12} /> Sem acesso a prontuários</p>
  </div>
)

export function CommercialLayout() {
  return <SideLayout items={items} context={ctx}><Outlet /></SideLayout>
}

const kpis = [
  { l: 'MRR', v: 'R$ 38,1 mil', n: '+9,5% no mês' },
  { l: 'ARR', v: 'R$ 457 mil', n: 'MRR × 12' },
  { l: 'Assinaturas ativas', v: '318', n: '+27 no mês' },
  { l: 'Novas assinaturas', v: '34', n: '21 vindas de teste' },
  { l: 'Cancelamentos', v: '7', n: 'churn 2,4%' },
  { l: 'Ticket médio', v: 'R$ 119,81', n: 'MRR ÷ ativas' },
  { l: 'Inadimplência', v: '3,1%', n: 'do MRR em atraso' },
  { l: 'Conversão de testes', v: '41%', n: 'testes encerrados no mês' },
]

export function CommercialHome() {
  return (
    <>
      <PageTitle title="Receita" sub="Dezembro de 2026 · todos os planos" />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {kpis.map((k) => (
          <Panel key={k.l} className="p-4"><p className="text-sm text-ink-soft">{k.l}</p><p className="mt-1 font-display text-2xl font-semibold tabular">{k.v}</p><p className="text-xs text-ink-faint">{k.n}</p></Panel>
        ))}
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-2">
        <Panel className="p-5">
          <h2 className="font-display text-xl font-semibold">MRR nos últimos 6 meses</h2>
          <p className="text-sm text-ink-soft">em milhares de reais</p>
          <div className="mt-4 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={mrrSeries} margin={{ left: -18, right: 8, top: 6 }}>
                <CartesianGrid vertical={false} stroke="#E2E8E4" />
                <XAxis dataKey="m" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#8A9790' }} tickFormatter={(v) => (typeof v === 'number' ? v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : v)} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#8A9790' }} tickFormatter={(v) => (typeof v === 'number' ? v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : v)} />
                <Tooltip formatter={(v) => [`R$ ${String(v).replace('.', ',')} mil`, 'MRR']} />
                <Line type="monotone" dataKey="mrr" animationDuration={500} stroke="#2E9B70" strokeWidth={2.5} dot={{ r: 3 }} />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </Panel>
        <Panel className="p-5">
          <h2 className="font-display text-xl font-semibold">MRR por plano</h2>
          <p className="text-sm text-ink-soft">em milhares de reais</p>
          <div className="mt-4 h-60">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={revenueByPlan} margin={{ left: -18, right: 8, top: 6 }}>
                <CartesianGrid vertical={false} stroke="#E2E8E4" />
                <XAxis dataKey="plan" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#8A9790' }} tickFormatter={(v) => (typeof v === 'number' ? v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : v)} />
                <YAxis tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#8A9790' }} tickFormatter={(v) => (typeof v === 'number' ? v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : v)} />
                <Tooltip formatter={(v) => [`R$ ${String(v).replace('.', ',')} mil`, 'MRR']} />
                <Bar dataKey="mrr" animationDuration={500} fill="#6A5CF0" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </Panel>
      </div>
    </>
  )
}

const featureRows = [
  { key: 'max_professionals', label: 'Profissionais', vals: ['1', '1', '5', 'Contratado'] },
  { key: 'max_active_patients', label: 'Pacientes ativos', vals: ['50', '200', '500', 'Contratado'] },
  { key: 'shared_calendar', label: 'Agenda compartilhada', vals: ['—', '—', 'Sim', 'Sim'] },
  { key: 'custom_templates', label: 'Modelos de dieta', vals: ['—', 'Sim', 'Sim', 'Sim'] },
  { key: 'advanced_reports', label: 'Relatórios avançados', vals: ['—', 'Sim', 'Sim', 'Sim'] },
  { key: 'multiple_locations', label: 'Várias unidades', vals: ['—', '—', '—', 'Sim'] },
  { key: 'advanced_analytics', label: 'Analytics avançado', vals: ['—', '—', '—', 'Sim'] },
]

export function CommercialPlans() {
  const [prices, setPrices] = useState(plans.map((p) => p.price))
  const [saved, setSaved] = useState(false)
  return (
    <>
      <PageTitle title="Planos e limites" sub="Mudanças criam uma nova versão do plano; contratos e faturas antigos não mudam"
        action={<button onClick={() => setSaved(true)} className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white">Publicar nova versão</button>} />
      {saved && <p className="mb-4 rounded-xl bg-sage-50 px-4 py-3 text-sm text-sage-800">Versão 2 publicada. Assinaturas atuais continuam na versão 1 até a migração com aviso de 30 dias. (Simulação do protótipo.)</p>}
      <Panel className="overflow-x-auto">
        <table className="w-full min-w-[640px] text-sm">
          <thead>
            <tr className="border-b border-line text-left">
              <th className="px-5 py-3 font-normal text-ink-faint">Feature</th>
              {plans.map((p) => <th key={p.code} className="px-3 py-3 font-display text-base font-semibold">{p.name}</th>)}
            </tr>
          </thead>
          <tbody className="divide-y divide-line">
            <tr>
              <td className="px-5 py-3 text-ink-soft">Preço mensal</td>
              {plans.map((p, i) => (
                <td key={p.code} className="px-3 py-2">
                  {prices[i] !== null ? (
                    <label className="flex items-center gap-1 rounded-lg border border-line px-2 py-1 focus-within:border-ink">
                      <span className="text-ink-faint">R$</span>
                      <input aria-label={`Preço do ${p.name}`} inputMode="decimal" value={String(prices[i]).replace('.', ',')}
                        onChange={(e) => { setSaved(false); const v = Number(e.target.value.replace(',', '.')); setPrices((ps) => ps.map((x, j) => (j === i ? (isNaN(v) ? x : v) : x))) }}
                        className="w-20 bg-transparent tabular focus:outline-none" />
                    </label>
                  ) : <Pill tone="plain">Personalizado</Pill>}
                </td>
              ))}
            </tr>
            {featureRows.map((r) => (
              <tr key={r.key}>
                <td className="px-5 py-3"><span>{r.label}</span> <code className="ml-1 text-xs text-ink-faint">{r.key}</code></td>
                {r.vals.map((v, i) => <td key={i} className={`px-3 py-3 tabular ${v === '—' ? 'text-ink-faint' : ''}`}>{v}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </Panel>
      <p className="mt-3 text-xs text-ink-faint">Valores atuais em vigor: {plans.filter((p) => p.price).map((p) => `${p.name} ${brl(p.price!)}`).join(', ')}.</p>
    </>
  )
}
