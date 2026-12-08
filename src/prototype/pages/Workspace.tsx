import { Outlet } from 'react-router-dom'
import { Building2, CreditCard, LayoutDashboard, Receipt, Users } from 'lucide-react'
import { SideLayout } from '../Shell'
import { Meter, PageTitle, Panel, Pill } from '../../ui'
import { brl } from '../../lib/format'
import { plans } from '../data/demo'

const items = [
  { to: '/prototipo/workspace', label: 'Visão geral', icon: LayoutDashboard, end: true },
  { to: '/prototipo/workspace/equipe', label: 'Equipe', icon: Users },
  { to: '/prototipo/workspace/assinatura', label: 'Assinatura e faturas', icon: CreditCard },
]

const ctx = (
  <div>
    <p className="text-xs text-ink-faint">Workspace · clínica</p>
    <p className="font-medium">Clínica Vida Plena</p>
    <p className="mt-1 text-xs text-ink-faint">Você é dona e administradora</p>
  </div>
)

export function WorkspaceLayout() {
  return <SideLayout items={items} context={ctx}><Outlet /></SideLayout>
}

const team = [
  { name: 'Helena Duarte', role: 'Nutricionista · dona', reg: 'CRN-3 12345' },
  { name: 'Paulo Ventura', role: 'Nutricionista', reg: 'CRN-3 23456' },
  { name: 'Aline Castro', role: 'Médica endocrinologista', reg: 'CRM-SP 98765' },
  { name: 'Rita Moraes', role: 'Recepção', reg: 'sem acesso a prontuários' },
]

export function WorkspaceHome() {
  return (
    <>
      <PageTitle title="Clínica Vida Plena" sub="Visão da gestão: números agregados, sem conteúdo clínico" />
      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {[['Consultas na semana', '46'], ['Ocupação da agenda', '78%'], ['Faltas no mês', '4'], ['Novos pacientes', '19']].map(([l, v]) => (
          <Panel key={l} className="p-4"><p className="text-sm text-ink-soft">{l}</p><p className="mt-1 font-display text-3xl font-semibold tabular">{v}</p></Panel>
        ))}
      </div>
      <Panel className="mt-5 p-5">
        <h2 className="font-display text-xl font-semibold">Uso do plano Clinic</h2>
        <div className="mt-4 grid gap-5 md:grid-cols-2">
          <Meter label="Profissionais" value={3} max={5} />
          <Meter label="Pacientes ativos" value={312} max={500} tone="iris" />
        </div>
      </Panel>
    </>
  )
}

export function WorkspaceTeam() {
  return (
    <>
      <PageTitle title="Equipe" sub="3 de 5 profissionais do plano" action={<button className="rounded-full bg-ink px-5 py-2.5 text-sm font-medium text-white">Convidar pessoa</button>} />
      <Panel>
        <ul className="divide-y divide-line">
          {team.map((t) => (
            <li key={t.name} className="flex flex-wrap items-center gap-3 px-5 py-4">
              <span className="grid h-10 w-10 place-items-center rounded-full bg-sage-50 font-display font-semibold text-sage-800">{t.name[0]}</span>
              <div className="flex-1"><p className="font-medium">{t.name}</p><p className="text-sm text-ink-soft">{t.role}</p></div>
              <span className="text-sm text-ink-faint">{t.reg}</span>
            </li>
          ))}
        </ul>
      </Panel>
    </>
  )
}

const invoices = [
  { n: 'HH-2026-0112', comp: 'dez/2026', v: 299.9, st: 'Paga', nf: true },
  { n: 'HH-2026-0098', comp: 'nov/2026', v: 299.9, st: 'Paga', nf: true },
  { n: 'HH-2026-0071', comp: 'out/2026', v: 149.95, st: 'Paga', nf: true },
]

export function WorkspaceBilling() {
  return (
    <>
      <PageTitle title="Assinatura e faturas" />
      <div className="grid gap-5 xl:grid-cols-[1.2fr_1fr]">
        <Panel className="p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-sm text-ink-soft">Plano atual</p>
              <p className="font-display text-3xl font-semibold">Clinic <span className="text-xl font-normal text-ink-soft tabular">{brl(299.9)}/mês</span></p>
            </div>
            <Pill tone="sage">Ativa · renova em 05/01</Pill>
          </div>
          <div className="mt-6 space-y-5">
            <Meter label="Profissionais" value={3} max={5} />
            <Meter label="Pacientes ativos" value={312} max={500} tone="iris" />
          </div>
          <div className="mt-6 flex flex-wrap gap-2 text-sm">
            <button className="rounded-full bg-ink px-4 py-2 font-medium text-white">Mudar de plano</button>
            <button className="flex items-center gap-1.5 rounded-full border border-line px-4 py-2 hover:border-ink"><CreditCard size={16} /> Atualizar pagamento</button>
            <button className="rounded-full px-4 py-2 text-ink-soft hover:text-coral-500">Cancelar assinatura</button>
          </div>
          <p className="mt-4 text-xs text-ink-faint">Cartão Visa final 4242 · os dados do cartão ficam só com o provedor de pagamento.</p>
        </Panel>

        <Panel className="p-6">
          <h2 className="font-display text-xl font-semibold">Se a assinatura atrasar</h2>
          <ol className="mt-3 space-y-3 text-sm">
            <li><span className="font-medium">Até 7 dias:</span> <span className="text-ink-soft">tudo funciona normalmente, com aviso.</span></li>
            <li><span className="font-medium">Do 8º ao 30º dia:</span> <span className="text-ink-soft">sem novos pacientes ou agendamentos; consultas já marcadas, leitura e exportação continuam.</span></li>
            <li><span className="font-medium">Depois disso:</span> <span className="text-ink-soft">somente leitura. Os prontuários nunca são apagados por falta de pagamento.</span></li>
          </ol>
        </Panel>
      </div>

      <Panel className="mt-5">
        <h2 className="flex items-center gap-2 px-5 pt-5 font-display text-xl font-semibold"><Receipt size={20} /> Faturas</h2>
        <ul className="mt-3 divide-y divide-line">
          {invoices.map((i) => (
            <li key={i.n} className="flex flex-wrap items-center gap-4 px-5 py-3.5 text-sm">
              <span className="w-28 font-medium tabular">{i.comp}</span>
              <span className="flex-1 text-ink-soft tabular">{i.n}</span>
              <span className="tabular">{brl(i.v)}</span>
              <Pill tone="sage">{i.st}</Pill>
              <button className="text-iris-600 hover:underline">NFS-e</button>
            </li>
          ))}
        </ul>
        <p className="px-5 pb-5 pt-2 text-xs text-ink-faint">Outubro saiu com pró-rata: a clínica mudou do plano Professional para o Clinic no dia 16.</p>
      </Panel>

      <h2 className="mb-3 mt-8 flex items-center gap-2 font-display text-xl font-semibold"><Building2 size={20} /> Outros planos</h2>
      <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
        {plans.map((p) => (
          <Panel key={p.code} className={`p-4 ${p.code === 'clinic' ? 'border-ink' : ''}`}>
            <p className="font-medium">{p.name}{p.code === 'clinic' && <span className="ml-2 text-xs text-sage-600">plano atual</span>}</p>
            <p className="font-display text-xl font-semibold tabular">{p.price ? brl(p.price) : 'Sob consulta'}</p>
            <p className="text-xs text-ink-soft">{p.pros ? `${p.pros} prof. · ${p.patients} pacientes` : 'Várias unidades'}</p>
          </Panel>
        ))}
      </div>
    </>
  )
}
