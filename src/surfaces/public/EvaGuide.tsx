import { useState } from 'react'
import { Link } from 'react-router-dom'
import { Check, X } from 'lucide-react'
import { EvaAssistant } from '../../eva/EvaAssistant'
import { EVA_ASSETS, EVA_STATES, type EvaState } from '../../eva/assets'

const TRAITS = [
  'Personagem feminina em estilo 3D, aparência simpática, acolhedora e inteligente',
  'Cabelos castanhos escuros, volumosos e ondulados, presos no alto',
  'Olhos verdes expressivos',
  'Óculos redondos roxos',
  'Jaleco branco sobre blusa roxa',
  'Folha verde como acessório no cabelo',
  'Símbolo Clinova discreto no jaleco',
]
// Cores amostradas da arte de referência (valores médios); a lavanda de fundo é a do Clinova.
const PALETTE: [string, string][] = [['Roxo da blusa', '#5C0C93'], ['Verde da folha', '#A1C90E'], ['Cabelo', '#2C1111'], ['Jaleco', '#FFFFFF'], ['Lavanda de fundo', '#EEEAFB']]

export default function EvaGuide() {
  const [state, setState] = useState<EvaState>('greeting')
  const [replay, setReplay] = useState(0)
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <Link to="/design" className="text-sm font-semibold text-plum-700">Design system</Link>
      <div className="mt-3 grid items-center gap-8 lg:grid-cols-[1fr_320px]">
        <div>
          <h1 className="font-display text-[2.2rem] font-semibold tracking-[-0.03em]">Eva · guia de identidade</h1>
          <p className="mt-3 max-w-[60ch] text-ink-soft">A Eva é a mascote oficial e a assistente do Clinova. Ela aparece sempre igual: a mesma personagem, as mesmas proporções e as mesmas cores, em todas as telas. Toda imagem dela vem da biblioteca oficial em <code className="rounded bg-lav-100 px-1.5 text-[0.85em]">public/eva</code>.</p>
        </div>
        <img src={EVA_ASSETS.corpo.src} alt={EVA_ASSETS.corpo.alt} className="mx-auto h-80 rounded-xl object-cover" />
      </div>

      <Block title="Traços que não mudam">
        <ul className="grid gap-2 sm:grid-cols-2">{TRAITS.map((t) => <li key={t} className="flex gap-2 text-[0.92rem]"><Check className="mt-0.5 size-4 shrink-0 text-leaf-600" />{t}</li>)}</ul>
        <div className="mt-5 flex flex-wrap gap-3">{PALETTE.map(([n, hex]) => <div key={n} className="flex items-center gap-2 rounded-md border border-line bg-white py-1.5 pr-3 pl-1.5 text-[0.82rem]"><span className="size-7 rounded" style={{ background: hex, boxShadow: 'inset 0 0 0 1px rgb(0 0 0 / .08)' }} />{n} <span className="text-ink-faint">{hex}</span></div>)}</div>
      </Block>

      <Block title="Estados do componente EvaAssistant">
        <div className="grid gap-6 lg:grid-cols-[280px_1fr]">
          <div className="flex flex-col items-center gap-3 rounded-xl border border-line bg-white p-6">
            <EvaAssistant key={`${state}-${replay}`} state={state} size={160} />
            <p className="font-display font-semibold">{EVA_STATES[state].label}</p>
            <p className="text-center text-[0.84rem] text-ink-soft">{EVA_STATES[state].use}</p>
            <button className="text-[0.82rem] font-semibold text-plum-700" onClick={() => setReplay((r) => r + 1)}>Repetir animação</button>
          </div>
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
            {(Object.keys(EVA_STATES) as EvaState[]).map((s) => (
              <button key={s} onClick={() => { setState(s); setReplay((r) => r + 1) }} aria-pressed={state === s}
                className={`flex flex-col items-center gap-2 rounded-lg border p-3 text-center transition-colors ${state === s ? 'border-plum-600 bg-lav-50' : 'border-line bg-white hover:border-line-strong'}`}>
                <EvaAssistant state={s} size={64} animated={false} />
                <span className="text-[0.8rem] font-semibold">{s}</span>
                <span className="text-[0.72rem] text-ink-faint">{EVA_ASSETS[EVA_STATES[s].asset].pose}</span>
              </button>
            ))}
          </div>
        </div>
        <pre className="mt-4 overflow-x-auto rounded-md bg-plum-950 px-4 py-3 text-[0.8rem] text-lav-100">{`<EvaAssistant state="${state}" size={64} />   // shape="circle" | "card", animated, showBadge`}</pre>
      </Block>

      <Block title="Biblioteca oficial de poses">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {(Object.keys(EVA_ASSETS) as (keyof typeof EVA_ASSETS)[]).filter((k) => k !== 'corpo').map((k) => (
            <figure key={k} className="overflow-hidden rounded-lg border border-line bg-white">
              <img src={EVA_ASSETS[k].src} alt={EVA_ASSETS[k].alt} className="aspect-square w-full object-cover" />
              <figcaption className="px-3 py-2 text-[0.8rem]"><strong>{EVA_ASSETS[k].pose}</strong><br /><code className="text-ink-faint">eva-{k}.webp</code></figcaption>
            </figure>
          ))}
        </div>
        <p className="mt-3 text-[0.84rem] text-ink-soft">Os arquivos foram recortados da arte de referência aprovada. Para usar renders em alta resolução (de preferência PNG/WebP com fundo transparente), substitua os arquivos mantendo os nomes. Uma expressão triste própria ainda não existe na arte: o estado <code>sad</code> usa a pose de acolhimento.</p>
      </Block>

      <Block title="Como a Eva fala">
        <div className="grid gap-4 md:grid-cols-2">
          <Rule ok items={['Acolhedora, clara e objetiva, sem infantilizar', 'Separa o que está registrado, o que é hipótese e o que é sugestão educacional', 'Com estudantes, ensina o raciocínio em vez de entregar a resposta pronta', 'Encaminha ao professor ou a outro profissional quando há risco']} />
          <Rule items={['Inventar exames, valores, diagnósticos ou resultados', 'Prescrever medicamentos ou informar dosagens', 'Tratar pacientes fictícios como pessoas reais', 'Fingir que é uma IA quando o provedor não está configurado']} />
        </div>
      </Block>

      <Block title="Onde ela aparece">
        <ul className="grid gap-2 text-[0.92rem]">
          <li><strong>Botão flutuante</strong> em todas as telas autenticadas (acima da barra inferior no celular). Abre a conversa.</li>
          <li><strong>Dica contextual</strong>: um balão por tela em cada sessão, some em 10 segundos e pode ser fechado.</li>
          <li><strong>Boas-vindas</strong> no início do estudante e do professor, com mensagem a partir dos dados da tela.</li>
          <li><strong>Reações</strong>: ao finalizar um mês (comemora, acolhe ou alerta) e nos alertas do plano alimentar.</li>
        </ul>
        <p className="mt-3 text-[0.84rem] text-ink-soft">As animações são suaves e desligam automaticamente para quem ativa “reduzir movimento” no sistema. Toda imagem tem texto alternativo.</p>
      </Block>
    </div>
  )
}

function Rule({ ok, items }: { ok?: boolean; items: string[] }) {
  return (
    <div className={`rounded-lg border p-5 ${ok ? 'border-leaf-600/30 bg-leaf-50' : 'border-rose-600/30 bg-rose-50'}`}>
      <p className="mb-2 font-display font-semibold">{ok ? 'Faz' : 'Nunca faz'}</p>
      <ul className="grid gap-1.5 text-[0.9rem]">{items.map((i) => <li key={i} className="flex gap-2">{ok ? <Check className="mt-0.5 size-4 shrink-0 text-leaf-600" /> : <X className="mt-0.5 size-4 shrink-0 text-rose-600" />}{i}</li>)}</ul>
    </div>
  )
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="mt-12"><h2 className="mb-4 font-display text-lg font-semibold">{title}</h2>{children}</section>
}
