import { useState } from 'react'
import { Plus } from 'lucide-react'
import { Link } from 'react-router-dom'
import { EvaAssistant } from '../../eva/EvaAssistant'
import { Logo, LogoMark } from '../../ui/Logo'
import { AvatarArt, BG_COLORS, HAIR_COLORS, SKIN_TONES, TOP_COLORS } from '../../ui/Avatar'
import { Badge, Button, Card, CardHeader, FictionNotice, Meter, MonthRail, Notice, Select, Stat, Tabs, TextField, useToast } from '../../ui'

const COLORS: [string, string, string][] = [
  ['plum-950', '#1E1240', 'Roxo profundo — fundos de destaque'], ['plum-800', '#3A2490', 'Texto de marca, estados ativos'], ['plum-700', '#4B32B4', 'Ação primária'],
  ['plum-600', '#6248D8', 'Foco e gráficos'], ['lav-100', '#EEEAFB', 'Lavanda — seleção'], ['lav-50', '#F7F5FE', 'Lavanda clara — superfícies'],
  ['sky-600', '#3B7DD8', 'Azul clínico — exames, informação'], ['leaf-600', '#1F9D6B', 'Verde — adequado, concluído'], ['amber-600', '#C98A12', 'Âmbar — atenção'],
  ['rose-600', '#C8433A', 'Vermelho — alerta'], ['ink', '#1B1A23', 'Texto'], ['line', '#E7E5EE', 'Divisórias'],
]

export default function DesignSystem() {
  const toast = useToast()
  const [tab, setTab] = useState<'a' | 'b'>('a')
  const [month, setMonth] = useState(4)
  return (
    <div className="mx-auto max-w-6xl px-4 py-12">
      <h1 className="font-display text-[2.2rem] font-semibold tracking-[-0.03em]">Design system Clinova</h1>
      <p className="mt-2 max-w-[62ch] text-ink-soft">Tokens e componentes usados em todas as telas. Fonte única: <code className="rounded bg-lav-100 px-1.5 text-[0.85em]">src/index.css</code> e <code className="rounded bg-lav-100 px-1.5 text-[0.85em]">src/ui</code>.</p>

      <Block title="Eva, a assistente">
        <Link to="/design/eva" className="flex items-center gap-4 rounded-lg border border-plum-200 bg-lav-50 p-4 hover:bg-lav-100">
          <EvaAssistant state="greeting" size={56} />
          <span><span className="block font-display font-semibold">Guia de identidade da Eva</span><span className="text-[0.88rem] text-ink-soft">Traços, estados do componente, biblioteca de poses e tom de voz.</span></span>
        </Link>
      </Block>

      <Block title="Marca">
        <div className="flex flex-wrap items-center gap-8">
          <Logo /><div className="rounded-lg bg-plum-950 px-5 py-4"><Logo inverted /></div><LogoMark size={56} />
          <p className="max-w-[44ch] text-[0.9rem] text-ink-soft">Uma folha cuja nervura é uma linha de evolução com marcos: cada ponto é uma consulta, o último (verde) é a meta alcançada. Sem cruzes ou símbolos hospitalares.</p>
        </div>
      </Block>

      <Block title="Cores">
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {COLORS.map(([n, hex, use]) => (
            <div key={n} className="overflow-hidden rounded-lg border border-line bg-white">
              <div className="h-14" style={{ background: hex }} />
              <div className="px-3 py-2"><p className="text-[0.84rem] font-semibold">{n} <span className="font-normal text-ink-faint">{hex}</span></p><p className="text-[0.76rem] text-ink-soft">{use}</p></div>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[0.84rem] text-ink-soft">Cores de sinal nunca aparecem sozinhas: sempre acompanham texto ou ícone, para quem não distingue cores.</p>
      </Block>

      <Block title="Tipografia">
        <div className="grid gap-3">
          <p className="font-display text-[2.2rem] font-semibold tracking-[-0.03em]">Sora 600 — títulos</p>
          <p className="font-display text-[1.5rem] font-semibold tracking-tight">Sora 600 · 24 px — título de página</p>
          <p className="font-display text-[1.05rem] font-semibold">Sora 600 · 17 px — título de cartão</p>
          <p className="text-[1rem]">Figtree 400 · 16 px — texto corrido, com altura de linha confortável para leitura de anamneses e relatos.</p>
          <p className="text-[0.84rem] text-ink-soft">Figtree 400 · 13,5 px — rótulos e apoio</p>
          <p className="tabular text-[1rem]">Números tabulares: 1.487 kcal · 82,6 kg · 7,4%</p>
        </div>
      </Block>

      <Block title="Ações e formulários">
        <div className="flex flex-wrap gap-2">
          <Button icon={<Plus className="size-4" />} onClick={() => toast('Ação primária executada')}>Primária</Button>
          <Button variant="secondary" onClick={() => toast('Ação secundária', 'plum')}>Secundária</Button>
          <Button variant="soft">Suave</Button><Button variant="ghost">Discreta</Button><Button variant="danger">Destrutiva</Button><Button loading>Salvando</Button><Button disabled>Indisponível</Button>
        </div>
        <div className="mt-5 grid max-w-2xl gap-4 sm:grid-cols-2">
          <TextField label="Campo de texto" placeholder="Digite aqui" hint="Texto de apoio" />
          <TextField label="Com erro" defaultValue="12" error="Informe um valor entre 20 e 300." />
          <label className="flex flex-col gap-1.5 text-[0.84rem] font-medium">Seleção<Select><option>Moderada</option><option>Grave</option></Select></label>
        </div>
      </Block>

      <Block title="Sinais e estado">
        <div className="flex flex-wrap gap-2"><Badge tone="plum">Intermediário</Badge><Badge tone="leaf">Pronto</Badge><Badge tone="amber">Atenção</Badge><Badge tone="rose">Acima da referência</Badge><Badge tone="sky">Exames</Badge><Badge>Rascunho</Badge></div>
        <div className="mt-4 grid gap-3 lg:grid-cols-2">
          <Notice tone="sky" title="Informação">Novos exames aparecem nos meses 3, 6, 9 e 12.</Notice>
          <Notice tone="amber" title="Atenção">Energia 22% abaixo da meta estimada.</Notice>
          <Notice tone="rose" title="Alerta">O plano está abaixo da taxa metabólica basal.</Notice>
          <Notice tone="leaf" title="Adequado">Nenhum alerta para este plano.</Notice>
        </div>
        <div className="mt-4"><FictionNotice /></div>
        <div className="mt-4 grid max-w-xl grid-cols-3 gap-3"><Stat label="Adesão" value="74%" tone="leaf" /><Stat label="Peso" value="81,2" hint="kg" /><Stat label="Alertas" value="2" tone="rose" /></div>
        <div className="mt-4 grid max-w-sm gap-2"><Meter value={74} label="Adesão" tone="leaf" /><Meter value={48} label="Adesão" tone="amber" /><Meter value={22} label="Adesão" tone="rose" /></div>
      </Block>

      <Block title="Trilho dos meses (elemento-assinatura)">
        <Card className="p-5">
          <MonthRail current={month} total={12} labMonths={[0, 3, 6, 9, 12]} />
          <div className="mt-4 flex gap-2"><Button size="sm" variant="secondary" onClick={() => setMonth((m) => Math.max(0, m - 1))}>Mês anterior</Button><Button size="sm" onClick={() => setMonth((m) => Math.min(12, m + 1))}>Avançar mês</Button></div>
          <p className="mt-2 text-[0.8rem] text-ink-soft">Ponto azul: mês com exames. Usado no painel do estudante, na consulta, na evolução e no acompanhamento do professor.</p>
        </Card>
      </Block>

      <Block title="Retratos ilustrados">
        <div className="flex flex-wrap gap-4">
          {(['short', 'long', 'curly', 'bun', 'covered', 'none'] as const).map((h, i) => <AvatarArt key={h} size={80} a={{ hair: h, skin: SKIN_TONES[i % 6], hairColor: HAIR_COLORS[(i + 2) % 6], top: TOP_COLORS[i % 6], bg: BG_COLORS[i % 5], glasses: i % 3 === 0 }} />)}
        </div>
        <p className="mt-2 max-w-[62ch] text-[0.84rem] text-ink-soft">Retratos neutros e intercambiáveis: tom de pele, cabelo e roupa são escolhas de identidade, nunca indicadores de diagnóstico, peso ou comportamento.</p>
      </Block>

      <Block title="Abas e cartões">
        <Card>
          <CardHeader title="Cartão com abas" subtitle="Abas acessíveis por teclado" />
          <div className="px-5"><Tabs value={tab} onChange={setTab} tabs={[{ id: 'a', label: 'Resumo' }, { id: 'b', label: 'Exames' }]} /></div>
          <p className="px-5 py-4 text-sm text-ink-soft">{tab === 'a' ? 'Conteúdo da aba Resumo.' : 'Conteúdo da aba Exames.'}</p>
        </Card>
      </Block>
    </div>
  )
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return <section className="mt-12"><h2 className="mb-4 font-display text-lg font-semibold">{title}</h2>{children}</section>
}
