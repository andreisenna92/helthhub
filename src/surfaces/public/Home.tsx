import { Link } from 'react-router-dom'
import { ClipboardList, LineChart, Salad, UserRoundCog, GraduationCap, ShieldCheck } from 'lucide-react'
import { FictionNotice } from '../../ui'

const cycle = [
  { m: '0', t: 'Consulta inicial', d: 'O estudante lê a anamnese, os exames e o histórico do paciente fictício e monta o primeiro plano.' },
  { m: '1–11', t: 'Um mês por consulta', d: 'Cada consulta registrada avança um mês. A adesão, os eventos e o corpo respondem às decisões tomadas.' },
  { m: '3 · 6 · 9', t: 'Exames de controle', d: 'Novos resultados laboratoriais aparecem nos meses definidos pelo professor, calculados por regras.' },
  { m: '12', t: 'Relatório final', d: 'Trajetória completa, versões do plano e justificativas, prontos para avaliação e exportação em PDF.' },
]

const roles = [
  { icon: UserRoundCog, t: 'Professor', d: 'Cria pacientes em 7 etapas, define barreiras, eventos e critérios, acompanha a turma e avalia o raciocínio de cada estudante.' },
  { icon: GraduationCap, t: 'Estudante', d: 'Recebe um paciente ao entrar na turma, monta dietas com a tabela TACO, conduz as consultas e acompanha a evolução no celular ou no computador.' },
  { icon: ShieldCheck, t: 'Instituição', d: 'Organiza professores e turmas. Cada permissão é verificada no banco de dados, não só escondida na tela.' },
]

export default function Home() {
  return (
    <>
      <section className="relative overflow-hidden bg-plum-950 text-white">
        <div className="mx-auto grid max-w-6xl gap-12 px-4 pt-16 pb-14 lg:grid-cols-[1.05fr_1fr] lg:pt-24 lg:pb-20">
          <div className="rise">
            <h1 className="font-display text-[2.35rem] font-semibold leading-[1.05] tracking-[-0.035em] sm:text-[3.2rem]">
              Doze meses de prática clínica, com pacientes que não existem.
            </h1>
            <p className="mt-5 max-w-[52ch] text-[1.05rem] leading-relaxed text-plum-200">
              O Clinova é um ambiente de simulação para cursos de Nutrição. O professor cria o caso, o estudante conduz o acompanhamento e cada decisão muda o que acontece no mês seguinte.
            </p>
            <div className="mt-8 flex flex-wrap gap-3">
              <Link to="/cadastro?perfil=professor" className="rounded-md bg-white px-5 py-3 font-semibold text-plum-950 hover:bg-lav-100">Sou professor</Link>
              <Link to="/cadastro?perfil=estudante" className="rounded-md border border-white/30 px-5 py-3 font-semibold text-white hover:bg-white/10">Tenho um código de turma</Link>
            </div>
          </div>

          <ol className="relative grid gap-0 self-center" aria-label="Como funciona uma simulação">
            {cycle.map((c, i) => (
              <li key={c.t} className="relative grid grid-cols-[4.5rem_1fr] gap-4 pb-6 last:pb-0">
                {i < cycle.length - 1 && <span className="absolute top-9 left-[2.2rem] h-[calc(100%-2rem)] w-0.5 bg-white/15" aria-hidden />}
                <span className={`relative z-10 grid h-9 place-items-center rounded-full text-[0.78rem] font-semibold tabular ${i === cycle.length - 1 ? 'bg-[#9EE0C3] text-plum-950' : 'bg-white/10 text-white ring-1 ring-white/25'}`}>{c.m}</span>
                <div className="pt-1.5">
                  <p className="font-display font-semibold">{c.t}</p>
                  <p className="mt-1 text-[0.92rem] leading-relaxed text-plum-200">{c.d}</p>
                </div>
              </li>
            ))}
          </ol>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="grid gap-10 lg:grid-cols-[1fr_1.4fr]">
          <div>
            <h2 className="font-display text-[1.7rem] font-semibold leading-tight tracking-tight">Resultados por regras, não por sorteio</h2>
            <p className="mt-3 text-ink-soft">O motor de simulação usa balanço energético, perfil de adesão, barreiras e eventos definidos pelo professor. Nada é inventado por inteligência artificial: cada mês traz o registro das regras que foram aplicadas.</p>
          </div>
          <div className="grid gap-4 sm:grid-cols-3">
            {[
              { icon: Salad, t: 'Dieta com a TACO', d: '597 alimentos com energia, macros, fibras, sódio, ferro e cálcio calculados enquanto o plano é montado.' },
              { icon: ClipboardList, t: 'Consulta com justificativa', d: 'Estratégias, encaminhamentos e ajustes ficam registrados e não podem ser reescritos depois.' },
              { icon: LineChart, t: 'Evolução comparável', d: 'Peso, adesão e exames mês a mês, com as versões do plano lado a lado.' },
            ].map((f) => (
              <div key={f.t} className="rounded-lg border border-line bg-white p-5">
                <f.icon className="size-5 text-plum-700" aria-hidden />
                <p className="mt-3 font-display font-semibold">{f.t}</p>
                <p className="mt-1.5 text-[0.88rem] leading-relaxed text-ink-soft">{f.d}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="border-y border-line bg-lav-50">
        <div className="mx-auto grid max-w-6xl gap-6 px-4 py-14 md:grid-cols-3">
          {roles.map((r) => (
            <div key={r.t}>
              <div className="grid size-10 place-items-center rounded-md bg-white text-plum-700 ring-1 ring-plum-200"><r.icon className="size-5" aria-hidden /></div>
              <h3 className="mt-3 font-display text-lg font-semibold">{r.t}</h3>
              <p className="mt-1.5 text-[0.92rem] leading-relaxed text-ink-soft">{r.d}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-12"><FictionNotice /></section>
    </>
  )
}
