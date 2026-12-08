import { useState } from 'react'
import { Link, Outlet, useParams } from 'react-router-dom'
import { Line, LineChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import { AlertTriangle, CalendarDays, ChevronRight, LayoutDashboard, NotebookPen, Users, Video } from 'lucide-react'
import { SideLayout } from '../Shell'
import { PageTitle, Panel, Pill } from '../../ui'
import { patients, todayAppointments, weightSeries } from '../data/demo'

const items = [
  { to: '/prototipo/pro', label: 'Painel', icon: LayoutDashboard, end: true },
  { to: '/prototipo/pro/pacientes', label: 'Pacientes', icon: Users },
  { to: '/prototipo/pro/planos', label: 'Criador de planos', icon: NotebookPen },
]

function WorkspaceSwitcher() {
  const [ws, setWs] = useState('Consultório Helena Duarte')
  return (
    <label className="block">
      <span className="text-xs text-ink-faint">Workspace</span>
      <select value={ws} onChange={(e) => setWs(e.target.value)} className="mt-0.5 w-full bg-transparent font-medium focus:outline-none">
        <option>Consultório Helena Duarte</option>
        <option>Clínica Vida Plena</option>
      </select>
      <span className="mt-1 block text-xs text-ink-faint">Dra. Helena Duarte · CRN-3 12345</span>
    </label>
  )
}

export function ProLayout() {
  return <SideLayout items={items} context={<WorkspaceSwitcher />}><Outlet /></SideLayout>
}

const stats = [
  { label: 'Pacientes ativos', value: '42', note: 'de 200 no plano' },
  { label: 'Consultas hoje', value: '4', note: '1 primeira consulta' },
  { label: 'Realizadas no mês', value: '37', note: '+6 que novembro' },
  { label: 'Pendentes de confirmação', value: '3', note: 'próximos 7 dias' },
  { label: 'Novos pacientes', value: '5', note: 'neste mês' },
  { label: 'Retornos programados', value: '18', note: 'até 31/12' },
]

export function ProDashboard() {
  const attention = patients.filter((p) => p.flag)
  return (
    <>
      <PageTitle title="Bom dia, Helena" sub="Quinta, 11 de dezembro · 4 consultas hoje" />
      <div className="grid grid-cols-2 gap-3 md:grid-cols-3 xl:grid-cols-6">
        {stats.map((s) => (
          <Panel key={s.label} className="p-4">
            <p className="text-sm text-ink-soft">{s.label}</p>
            <p className="mt-1 font-display text-3xl font-semibold tabular">{s.value}</p>
            <p className="text-xs text-ink-faint">{s.note}</p>
          </Panel>
        ))}
      </div>
      <div className="mt-5 grid gap-5 xl:grid-cols-[1.3fr_1fr]">
        <Panel>
          <h2 className="flex items-center gap-2 px-5 pt-5 font-display text-xl font-semibold"><CalendarDays size={20} className="text-iris-500" /> Próximas consultas</h2>
          <ul className="mt-3 divide-y divide-line">
            {todayAppointments.map((a) => (
              <li key={a.time} className="flex items-center gap-4 px-5 py-3.5">
                <span className="w-12 font-display font-semibold tabular">{a.time}</span>
                <div className="min-w-0 flex-1"><p className="truncate font-medium">{a.name}</p><p className="text-sm text-ink-soft">{a.kind}</p></div>
                <button className="flex items-center gap-1.5 rounded-full border border-line px-3 py-1.5 text-sm hover:border-ink"><Video size={15} /> Entrar</button>
              </li>
            ))}
          </ul>
        </Panel>
        <Panel>
          <h2 className="flex items-center gap-2 px-5 pt-5 font-display text-xl font-semibold"><AlertTriangle size={20} className="text-amber-500" /> Precisam de atenção</h2>
          <ul className="mt-3 divide-y divide-line">
            {attention.map((p) => (
              <li key={p.id}>
                <Link to={`/prototipo/pro/pacientes/${p.id}`} className="flex items-center gap-3 px-5 py-3.5 hover:bg-surface">
                  <div className="flex-1"><p className="font-medium">{p.name}</p><p className="text-sm text-ink-soft">{p.flag}</p></div>
                  <ChevronRight size={18} className="text-ink-faint" />
                </Link>
              </li>
            ))}
          </ul>
          <p className="px-5 pb-5 pt-2 text-xs text-ink-faint">Regra: sem registro no diário há mais de 5 dias ou retorno vencido.</p>
        </Panel>
      </div>
    </>
  )
}

export function ProPatients() {
  return (
    <>
      <PageTitle title="Pacientes" sub="42 ativos · limite do plano Professional: 200" />
      <Panel>
        <div className="hidden grid-cols-[2fr_1.4fr_1fr_1.4fr] gap-4 border-b border-line px-5 py-3 text-sm text-ink-faint md:grid">
          <span>Paciente</span><span>Objetivo</span><span>Adesão (30 dias)</span><span>Próxima consulta</span>
        </div>
        <ul className="divide-y divide-line">
          {patients.map((p) => (
            <li key={p.id}>
              <Link to={`/prototipo/pro/pacientes/${p.id}`} className="grid gap-1 px-5 py-4 hover:bg-surface md:grid-cols-[2fr_1.4fr_1fr_1.4fr] md:items-center md:gap-4">
                <span><span className="font-medium">{p.name}</span> <span className="text-sm text-ink-faint">{p.age} anos</span></span>
                <span className="text-sm text-ink-soft">{p.goal}</span>
                <span className="flex items-center gap-2">
                  <span className="h-1.5 w-20 overflow-hidden rounded-full bg-surface"><span className={`block h-full rounded-full ${p.adherence >= 70 ? 'bg-sage-500' : 'bg-amber-500'}`} style={{ width: `${p.adherence}%` }} /></span>
                  <span className="text-sm tabular">{p.adherence}%</span>
                </span>
                <span className="text-sm">{p.flag ? <Pill tone="amber">{p.next}</Pill> : <span className="text-ink-soft">{p.next}</span>}</span>
              </Link>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  )
}

const tabs = ['Resumo', 'Anamnese', 'Antropometria', 'Exames', 'Planos', 'Diário', 'Consultas', 'Observações']

export function ProPatientRecord() {
  const { id } = useParams()
  const p = patients.find((x) => x.id === id) ?? patients[0]
  const [tab, setTab] = useState('Resumo')
  return (
    <>
      <PageTitle title={p.name} sub={`${p.age} anos · ${p.goal} · vínculo ativo desde setembro`}
        action={<Link to="/prototipo/pro/planos" className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white">Editar plano alimentar</Link>} />
      <div className="mb-5 flex flex-wrap gap-2 text-sm">
        <Pill tone="sage">Equipe de cuidado: Dra. Helena (responsável)</Pill>
        <Pill tone="iris">Compartilha diário e peso com este Workspace</Pill>
        <Pill tone="plain">Alergia: camarão</Pill>
      </div>
      <div role="tablist" className="mb-5 flex gap-1 overflow-x-auto border-b border-line">
        {tabs.map((t) => (
          <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}
            className={`whitespace-nowrap border-b-2 px-3 py-2 text-sm ${tab === t ? 'border-ink font-medium' : 'border-transparent text-ink-soft hover:text-ink'}`}>{t}</button>
        ))}
      </div>
      {tab === 'Resumo' ? (
        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <Panel className="p-5">
            <h2 className="font-display text-xl font-semibold">Evolução do peso</h2>
            <div className="mt-3 h-56">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={weightSeries} margin={{ left: -18, right: 8, top: 6 }}>
                  <CartesianGrid vertical={false} stroke="#E2E8E4" />
                  <XAxis dataKey="d" tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#8A9790' }} tickFormatter={(v) => (typeof v === 'number' ? v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : v)} />
                  <YAxis domain={['dataMin - 1', 'dataMax + 1']} tickLine={false} axisLine={false} tick={{ fontSize: 12, fill: '#8A9790' }} tickFormatter={(v) => (typeof v === 'number' ? v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) : v)} />
                  <Tooltip formatter={(v) => [`${String(v).replace('.', ',')} kg`, 'Peso']} />
                  <Line type="monotone" dataKey="kg" animationDuration={500} stroke="#6A5CF0" strokeWidth={2.5} dot={{ r: 3 }} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </Panel>
          <Panel className="p-5">
            <h2 className="font-display text-xl font-semibold">Última avaliação</h2>
            <dl className="mt-3 grid grid-cols-2 gap-y-3 text-sm">
              <dt className="text-ink-soft">Peso</dt><dd className="tabular">78,8 kg</dd>
              <dt className="text-ink-soft">Altura</dt><dd className="tabular">1,66 m</dd>
              <dt className="text-ink-soft">IMC</dt><dd className="tabular">28,6</dd>
              <dt className="text-ink-soft">Cintura</dt><dd className="tabular">86 cm</dd>
              <dt className="text-ink-soft">Quadril</dt><dd className="tabular">104 cm</dd>
              <dt className="text-ink-soft">Adesão (30 dias)</dt><dd className="tabular">{p.adherence}%</dd>
            </dl>
            <p className="mt-4 rounded-xl bg-surface p-3 text-sm text-ink-soft">Observação de 01/12: trocou o lanche da tarde; relata menos fome à noite.</p>
          </Panel>
        </div>
      ) : (
        <Panel className="p-10 text-center text-ink-soft">A aba "{tab}" entra na implementação real do prontuário (etapas 7 e 8).</Panel>
      )}
    </>
  )
}
