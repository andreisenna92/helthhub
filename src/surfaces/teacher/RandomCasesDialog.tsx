import { useMemo, useState } from 'react'
import { Dices } from 'lucide-react'
import { useAuth } from '../../lib/auth'
import { sb } from '../../lib/supabase'
import { errMsg, must, useLoad } from '../../lib/hooks'
import { generateCases } from '../../lib/randomCases'
import type { CatalogCondition } from '../../lib/types'
import { Button, Dialog, Field, Input, Notice, Select, cx, useToast } from '../../ui'

const MAX = 50

export function RandomCasesDialog({ open, onClose, onDone }: { open: boolean; onClose: () => void; onDone: () => void }) {
  const { institutions, classes, session } = useAuth()
  const toast = useToast()
  const teacherClasses = classes.filter((c) => c.role === 'teacher').map((c) => c.classes)
  const [count, setCount] = useState(10)
  const [classId, setClassId] = useState('')
  const [complexity, setComplexity] = useState<'simple' | 'moderate' | 'complex'>('moderate')
  const [ready, setReady] = useState(false)
  const [selected, setSelected] = useState<string[] | null>(null) // null = todas
  const [busy, setBusy] = useState(false)
  const [progress, setProgress] = useState<string | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const { data: catalog } = useLoad(async () => must(await sb().from('condition_catalog').select('*').order('sort')) as CatalogCondition[], [])
  const categories = useMemo(() => [...new Set((catalog ?? []).map((c) => c.category))], [catalog])
  const isOn = (c: string) => !selected || selected.includes(c)
  const toggle = (c: string) => setSelected((s) => { const cur = s ?? categories; const next = cur.includes(c) ? cur.filter((x) => x !== c) : [...cur, c]; return next.length === categories.length ? null : next })

  async function run() {
    if (!catalog || !institutions[0] || !session) return
    const n = Math.max(1, Math.min(MAX, Math.round(count)))
    if (selected && !selected.length) return setErr('Escolha pelo menos uma categoria de condições.')
    setBusy(true); setErr(null)
    try {
      const gen = generateCases(catalog, { count: n, categories: selected, complexity })
      setProgress(`Criando ${gen.length} paciente(s)…`)
      const base = { institution_id: institutions[0].institution_id, created_by: session.user.id, class_id: classId || null, status: ready ? 'ready' : 'draft' }
      must(await sb().from('cases').insert(gen.map((g) => ({ ...g.case, ...base }))).select('id'))
      setProgress('Registrando condições e exames…')
      must(await sb().from('case_conditions').insert(gen.flatMap((g) => g.conditions.map((c) => ({ ...c, case_id: g.case.id })))).select('id'))
      must(await sb().from('case_labs').insert(gen.flatMap((g) => g.labs.map((l) => ({ ...l, case_id: g.case.id })))).select('id'))
      setProgress('Definindo comportamento e eventos…')
      must(await sb().from('case_scripts').insert(gen.map((g) => ({ ...g.script, case_id: g.case.id }))).select('case_id'))
      toast(`${gen.length} paciente(s) fictício(s) criado(s)${ready ? ' e liberado(s) para distribuição' : ' como rascunho'}`)
      onDone()
    } catch (e) {
      setErr(errMsg(e))
    } finally { setBusy(false); setProgress(null) }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Gerar pacientes aleatórios"
      footer={<><Button variant="ghost" onClick={onClose} disabled={busy}>Cancelar</Button><Button icon={<Dices className="size-4" />} loading={busy} onClick={run}>Gerar {Math.max(1, Math.min(MAX, count || 1))} paciente(s)</Button></>}>
      <div className="grid gap-4">
        <p className="text-[0.88rem] text-ink-soft">Cada paciente recebe identificação, medidas, condições, anamnese, exames e comportamento fictícios, sorteados com regras de coerência (sexo, idade, condições incompatíveis e dependências, como bomba de insulina com diabetes tipo 1).</p>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={`Quantidade (1 a ${MAX})`} htmlFor="rc-n"><Input id="rc-n" type="number" min={1} max={MAX} value={count} onChange={(e) => setCount(Number(e.target.value))} /></Field>
          <Field label="Turma" htmlFor="rc-c"><Select id="rc-c" value={classId} onChange={(e) => setClassId(e.target.value)}><option value="">Todas as turmas</option>{teacherClasses.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}</Select></Field>
          <Field label="Complexidade" htmlFor="rc-x"><Select id="rc-x" value={complexity} onChange={(e) => setComplexity(e.target.value as typeof complexity)}>
            <option value="simple">Simples (1 a 2 condições)</option><option value="moderate">Moderada (2 a 3 condições)</option><option value="complex">Complexa (3 a 5 condições)</option>
          </Select></Field>
          <label className="flex items-center gap-2 self-end pb-2.5 text-sm"><input type="checkbox" className="accent-plum-700" checked={ready} onChange={(e) => setReady(e.target.checked)} /> Já liberar para distribuição</label>
        </div>
        <fieldset>
          <div className="flex items-center justify-between"><legend className="text-[0.84rem] font-medium">Categorias de condições sorteadas</legend>
            <button type="button" className="text-[0.8rem] font-semibold text-plum-700" onClick={() => setSelected(selected ? null : [])}>{selected ? 'Marcar todas' : 'Desmarcar todas'}</button></div>
          <p className="text-[0.76rem] text-ink-faint">Com todas marcadas, os pacientes percorrem o catálogo inteiro antes de repetir condições. Peso (IMC) e idade avançada são classificados automaticamente.</p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {categories.map((c) => <button key={c} type="button" aria-pressed={isOn(c)} onClick={() => toggle(c)} className={cx('rounded-full px-3 py-1 text-[0.8rem] transition-colors', isOn(c) ? 'bg-plum-700 text-white' : 'bg-white text-ink ring-1 ring-line')}>{c}</button>)}
          </div>
        </fieldset>
        {!ready && <Notice tone="sky">Os pacientes entram como rascunho para você revisar antes de liberar. Os valores de exames e medidas são fictícios.</Notice>}
        {progress && <p className="text-sm text-plum-700" role="status">{progress}</p>}
        {err && <Notice tone="rose">{err}</Notice>}
      </div>
    </Dialog>
  )
}
