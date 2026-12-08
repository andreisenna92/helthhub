import { Link } from 'react-router-dom'
import { brand } from '../../config/brand'

const forPatients = [
  'Avaliação inicial com objetivos, rotina, preferências e restrições',
  'Plano alimentar personalizado, feito e revisado por nutricionista',
  'Acompanhamento de refeições, água, peso e medidas pelo celular',
]

const forProfessionals = [
  'Prontuário, anamnese, avaliação corporal e exames em um só lugar',
  'Criador de planos alimentares com bases TACO, IBGE e USDA',
  'Consultório individual, clínica ou rede de clínicas, com dados isolados',
]

export default function Home() {
  return (
    <>
      <section className="mx-auto max-w-6xl px-4 pb-14 pt-14 sm:pt-20">
        <p className="font-medium text-sage-600">{brand.module} online</p>
        <h1 className="mt-3 max-w-3xl font-display text-[2.5rem] font-semibold leading-[1.05] tracking-[-0.025em] sm:text-6xl">
          Melhore sua saúde e sinta no seu corpo o impacto de uma alimentação saudável.
        </h1>
        <p className="mt-6 max-w-2xl text-lg leading-relaxed text-ink-soft">
          Nosso time de nutricionistas desenvolve, juntamente com você, um plano alimentar personalizado, possível e focado em suas necessidades, objetivos e expectativas. Faça uma consultoria alimentar sem sair de casa.
        </p>
      </section>

      <section className="border-y border-line bg-card">
        <div className="mx-auto grid max-w-6xl gap-10 px-4 py-14 md:grid-cols-2">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight">Para pacientes</h2>
            <ul className="mt-4 space-y-3 text-ink-soft">
              {forPatients.map((t) => <li key={t} className="flex gap-3"><span aria-hidden className="mt-2 h-2 w-2 shrink-0 rounded-full bg-sage-500" />{t}</li>)}
            </ul>
          </div>
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight">Para profissionais e clínicas</h2>
            <ul className="mt-4 space-y-3 text-ink-soft">
              {forProfessionals.map((t) => <li key={t} className="flex gap-3"><span aria-hidden className="mt-2 h-2 w-2 shrink-0 rounded-full bg-iris-500" />{t}</li>)}
            </ul>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-14">
        <div className="rounded-3xl border border-line bg-card p-6 sm:p-8">
          <h2 className="font-display text-2xl font-semibold tracking-tight">A plataforma está em construção</h2>
          <p className="mt-2 max-w-2xl text-ink-soft">
            O cadastro de profissionais e pacientes abre na próxima etapa. Enquanto isso, você pode navegar pelo protótipo visual, que usa apenas dados de demonstração.
          </p>
          <Link to="/prototipo" className="mt-5 inline-block rounded-full bg-ink px-5 py-2.5 font-medium text-white hover:bg-sage-800">Ver protótipo</Link>
        </div>
      </section>
    </>
  )
}
