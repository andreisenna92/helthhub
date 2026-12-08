import { Link } from 'react-router-dom'
import { Check, Droplet, Utensils, CalendarClock } from 'lucide-react'
import { Ring } from '../../ui'
import { brl } from '../../lib/format'
import { plans } from '../data/demo'
import { brand } from '../../config/brand'

const steps = [
  { t: 'Conte sobre você', d: 'Objetivos, rotina, alimentação, restrições e exames, num formulário que salva a cada etapa.' },
  { t: 'Escolha sua nutricionista', d: 'Veja abordagem, registro no CRN e horários livres. Ou peça uma indicação.' },
  { t: 'Faça a consulta online', d: 'Sem sair de casa. A profissional já chega conhecendo seu histórico.' },
  { t: 'Siga seu plano no app', d: 'Refeições do dia, água, peso e medidas, com a nutricionista acompanhando.' },
]

function PhonePreview() {
  return (
    <div className="relative mx-auto w-full max-w-[340px] rounded-[2.2rem] border border-line bg-card p-5 shadow-[0_30px_60px_-30px_rgba(20,35,28,.35)]">
      <p className="text-sm text-ink-soft">Quinta, 11 de dezembro</p>
      <p className="font-display text-2xl font-semibold tracking-tight">Bom dia, Marina</p>
      <div className="mt-5 flex items-center gap-4">
        <Ring value={3} max={5} size={112} stroke={11}>
          <div><p className="font-display text-2xl font-semibold tabular leading-none">3/5</p><p className="text-[11px] text-ink-soft">refeições</p></div>
        </Ring>
        <Ring value={1.4} max={2.2} size={84} stroke={9} color="var(--color-iris-500)" track="var(--color-iris-50)">
          <div><p className="font-display text-lg font-semibold tabular leading-none">1,4 L</p><p className="text-[10px] text-ink-soft">de 2,2 L</p></div>
        </Ring>
      </div>
      <div className="mt-5 rounded-2xl bg-sage-50 p-4">
        <p className="flex items-center gap-2 text-xs font-medium text-sage-800"><Utensils size={14} /> Próxima refeição · 16:00</p>
        <p className="mt-1 font-medium">Lanche</p>
        <p className="text-sm text-ink-soft">Iogurte natural e 1 banana prata</p>
      </div>
      <div className="mt-3 flex items-center gap-3 rounded-2xl border border-line p-3 text-sm">
        <CalendarClock size={18} className="text-iris-500" />
        <span>Retorno com Dra. Helena · <span className="text-ink-soft">qui, 18/12</span></span>
      </div>
    </div>
  )
}

export default function Landing() {
  return (
    <main>
      <section className="mx-auto grid max-w-7xl items-center gap-12 px-4 pb-16 pt-12 md:grid-cols-[1.15fr_1fr] md:pt-20">
        <div>
          <p className="text-sage-600 font-medium">{brand.module} online</p>
          <h1 className="mt-3 font-display text-[2.6rem] leading-[1.04] font-semibold tracking-[-0.025em] sm:text-6xl">
            Sinta no seu corpo o impacto de uma alimentação saudável.
          </h1>
          <p className="mt-6 max-w-xl text-lg text-ink-soft leading-relaxed">
            Nosso time de nutricionistas desenvolve, junto com você, um plano alimentar personalizado, possível e focado nas suas necessidades, objetivos e expectativas. Tudo sem sair de casa.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link to="/prototipo/app" className="rounded-full bg-ink px-6 py-3 font-medium text-white hover:bg-sage-800">Começar minha avaliação</Link>
            <a href="#profissionais" className="rounded-full border border-line bg-card px-6 py-3 font-medium hover:border-ink">Sou profissional de saúde</a>
          </div>
          <p className="mt-4 text-sm text-ink-faint">Para pacientes, o app é gratuito.</p>
        </div>
        <PhonePreview />
      </section>

      <section className="border-y border-line bg-card">
        <div className="mx-auto max-w-7xl px-4 py-16">
          <h2 className="font-display text-3xl font-semibold tracking-tight">Como funciona</h2>
          <ol className="mt-10 grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {steps.map((s, i) => (
              <li key={s.t} className="relative pl-12">
                <span className="absolute left-0 top-0 grid h-8 w-8 place-items-center rounded-full bg-sage-50 font-display font-semibold text-sage-800 tabular">{i + 1}</span>
                <h3 className="font-medium text-lg">{s.t}</h3>
                <p className="mt-1 text-ink-soft">{s.d}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section id="profissionais" className="mx-auto max-w-7xl px-4 py-16">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-semibold tracking-tight">Para nutricionistas, médicos e clínicas</h2>
          <p className="mt-3 text-ink-soft text-lg">Agenda, prontuário, planos alimentares e acompanhamento do paciente entre as consultas. Teste por 14 dias, sem cartão.</p>
        </div>
        <div className="mt-10 grid gap-4 md:grid-cols-2 xl:grid-cols-4">
          {plans.map((p) => (
            <article key={p.code} className={`flex flex-col rounded-3xl border p-6 ${p.code === 'professional' ? 'border-ink bg-ink text-white' : 'border-line bg-card'}`}>
              <h3 className="font-display text-xl font-semibold">{p.name}</h3>
              <p className={`text-sm ${p.code === 'professional' ? 'text-white/70' : 'text-ink-soft'}`}>{p.who}</p>
              <p className="mt-5 font-display text-3xl font-semibold tabular">
                {p.price ? <>{brl(p.price)}<span className="text-base font-normal opacity-70">/mês</span></> : 'Sob consulta'}
              </p>
              <p className={`mt-1 text-sm ${p.code === 'professional' ? 'text-white/70' : 'text-ink-soft'}`}>
                {p.pros ? `${p.pros} ${p.pros > 1 ? 'profissionais' : 'profissional'} · até ${p.patients} pacientes ativos` : 'Profissionais e unidades sob medida'}
              </p>
              <ul className="mt-5 flex-1 space-y-2 text-sm">
                {p.features.map((f) => <li key={f} className="flex gap-2"><Check size={16} className={`mt-0.5 shrink-0 ${p.code === 'professional' ? 'text-sage-100' : 'text-sage-500'}`} />{f}</li>)}
              </ul>
              <Link to="/prototipo/workspace/assinatura" className={`mt-6 rounded-full px-4 py-2.5 text-center text-sm font-medium ${p.code === 'professional' ? 'bg-white text-ink' : 'border border-line hover:border-ink'}`}>
                {p.price ? 'Testar 14 dias grátis' : 'Falar com vendas'}
              </Link>
            </article>
          ))}
        </div>
        <p className="mt-4 flex items-center gap-2 text-sm text-ink-faint"><Droplet size={14} /> Preços e limites são configurados no painel comercial; os valores acima são os parâmetros iniciais.</p>
      </section>

      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-7xl flex-wrap justify-between gap-4 px-4 py-8 text-sm text-ink-faint">
          <span>{brand.name} · protótipo</span>
          <span>Os planos são sempre revisados e aprovados por um nutricionista. A plataforma não prescreve dietas automaticamente.</span>
        </div>
      </footer>
    </main>
  )
}
