import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { Check, ChevronLeft, ChevronRight, Eye, ImagePlus, Plus, Trash2, X } from 'lucide-react'
import { sb } from '../../lib/supabase'
import { useAuth } from '../../lib/auth'
import { errMsg, must, useLoad } from '../../lib/hooks'
import { ACTIVITY_LABEL, ADHERENCE_LABEL, DIFFICULTY_LABEL, SEVERITY_LABEL, type Anamnesis, type CaseCondition, type CaseLab, type CaseRow, type CaseScript, type CatalogCondition } from '../../lib/types'
import { bmi as calcBmi, estimateNeeds } from '../../../supabase/functions/_shared/engine/nutrition.ts'
import { BARRIERS, labKind } from '../../../supabase/functions/_shared/engine/engine.ts'
import type { ScriptEvent } from '../../../supabase/functions/_shared/engine/types.ts'
import { AvatarArt, BG_COLORS, HAIR_COLORS, HAIR_STYLES, PatientAvatar, SKIN_TONES, TOP_COLORS } from '../../ui/Avatar'
import { Badge, Button, Card, ErrorNote, Field, Input, Loading, Notice, Select, TextAreaField, TextField, Textarea, cx, useToast } from '../../ui'
import { dec } from '../../lib/format'

const STEPS = ['Identificação', 'Avaliação corporal', 'Condições', 'Anamnese', 'Exames', 'Comportamento', 'Objetivos e critérios'] as const

type Draft = Omit<CaseRow, 'id' | 'created_at' | 'updated_at' | 'created_by' | 'institution_id'> & { id?: string; institution_id?: string }

const EMPTY: Draft = {
  class_id: null, status: 'draft', difficulty: 'intermediate', full_name: '', age: null, sex: null, gender_note: null, occupation: null,
  city: null, marital_status: null, work_routine: null, socioeconomic: null, activity_level: 'light', eating_habits: null,
  avatar: { skin: SKIN_TONES[2], hair: 'short', hairColor: HAIR_COLORS[1], top: TOP_COLORS[0], bg: BG_COLORS[0], glasses: false },
  height_cm: null, weight_kg: null, waist_cm: null, hip_cm: null, arm_cm: null, abdominal_cm: null, body_fat_pct: null, muscle_mass_kg: null,
  weight_history: [], anamnesis: {}, primary_goal: null, secondary_goals: [], indicators: [],
}
const EMPTY_SCRIPT: CaseScript = {
  adherence_profile: 'moderate', barriers: [], habitual_intake_factor: 1.1, response_factor: 1, variability: 0.1, events: [],
  success_criteria: null, intervention_criteria: null, attention_points: null, teacher_notes: null,
}

/** Referências usuais para adultos; o professor ajusta conforme o laboratório adotado na disciplina. */
const LAB_PRESETS: Omit<CaseLab, 'value' | 'collected_label'>[] = [
  { analyte: 'Glicemia de jejum', unit: 'mg/dL', ref_low: 70, ref_high: 99, ref_text: null },
  { analyte: 'Hemoglobina glicada (HbA1c)', unit: '%', ref_low: null, ref_high: 5.6, ref_text: null },
  { analyte: 'Insulina de jejum', unit: 'µUI/mL', ref_low: 2.6, ref_high: 24.9, ref_text: null },
  { analyte: 'Colesterol total', unit: 'mg/dL', ref_low: null, ref_high: 190, ref_text: null },
  { analyte: 'LDL', unit: 'mg/dL', ref_low: null, ref_high: 130, ref_text: null },
  { analyte: 'HDL', unit: 'mg/dL', ref_low: 40, ref_high: null, ref_text: null },
  { analyte: 'Triglicerídeos', unit: 'mg/dL', ref_low: null, ref_high: 150, ref_text: null },
  { analyte: 'TGO (AST)', unit: 'U/L', ref_low: null, ref_high: 40, ref_text: null },
  { analyte: 'TGP (ALT)', unit: 'U/L', ref_low: null, ref_high: 41, ref_text: null },
  { analyte: 'GGT', unit: 'U/L', ref_low: null, ref_high: 60, ref_text: null },
  { analyte: 'Hemoglobina', unit: 'g/dL', ref_low: 12, ref_high: 16, ref_text: null },
  { analyte: 'Ferritina', unit: 'ng/mL', ref_low: 15, ref_high: 150, ref_text: null },
  { analyte: 'Ureia', unit: 'mg/dL', ref_low: 15, ref_high: 40, ref_text: null },
]

const EVENT_TYPES: { id: ScriptEvent['type']; label: string }[] = [
  { id: 'financial', label: 'Dificuldade financeira' }, { id: 'motivation_drop', label: 'Queda de motivação' },
  { id: 'holiday', label: 'Festas / viagem' }, { id: 'illness', label: 'Adoecimento' },
  { id: 'substance', label: 'Uso de produto inadequado' }, { id: 'custom', label: 'Outro evento' },
]

export function bmiClass(v: number | null) {
  if (v == null) return null
  if (v < 18.5) return 'Baixo peso'
  if (v < 25) return 'Eutrofia'
  if (v < 30) return 'Sobrepeso'
  if (v < 35) return 'Obesidade grau I'
  if (v < 40) return 'Obesidade grau II'
  return 'Obesidade grau III'
}

export default function CaseBuilder() {
  const { caseId } = useParams()
  const nav = useNavigate()
  const toast = useToast()
  const { institutions, classes } = useAuth()
  const teacherClasses = classes.filter((c) => c.role === 'teacher').map((c) => c.classes)
  const [step, setStep] = useState(0)
  const [c, setC] = useState<Draft>(EMPTY)
  const [conds, setConds] = useState<CaseCondition[]>([])
  const [labs, setLabs] = useState<CaseLab[]>([])
  const [script, setScript] = useState<CaseScript>(EMPTY_SCRIPT)
  const [saving, setSaving] = useState(false)
  const [dirty, setDirty] = useState(false)
  const [showPreview, setShowPreview] = useState(false)

  const { data: catalog } = useLoad(async () => must(await sb().from('condition_catalog').select('*').order('sort')) as CatalogCondition[], [])
  const loaded = useLoad(async () => {
    if (!caseId) return null
    const [k, cc, l, s] = await Promise.all([
      sb().from('cases').select('*').eq('id', caseId).single(),
      sb().from('case_conditions').select('*').eq('case_id', caseId),
      sb().from('case_labs').select('*').eq('case_id', caseId),
      sb().from('case_scripts').select('*').eq('case_id', caseId).maybeSingle(),
    ])
    return { k: must(k) as CaseRow, cc: must(cc) as CaseCondition[], l: must(l) as CaseLab[], s: must(s) as CaseScript | null }
  }, [caseId])

  useEffect(() => {
    if (!loaded.data) { if (!caseId) { setC(EMPTY); setConds([]); setLabs([]); setScript(EMPTY_SCRIPT) } return }
    const { k, cc, l, s } = loaded.data
    setC({ ...k, avatar: { ...EMPTY.avatar, ...k.avatar } }); setConds(cc); setLabs(l.map((x) => ({ ...x, value: Number(x.value) })))
    setScript(s ? { ...s, habitual_intake_factor: Number(s.habitual_intake_factor), response_factor: Number(s.response_factor), variability: Number(s.variability) } : EMPTY_SCRIPT)
    setDirty(false)
  }, [loaded.data, caseId])

  useEffect(() => {
    const h = (e: BeforeUnloadEvent) => { if (dirty) e.preventDefault() }
    window.addEventListener('beforeunload', h)
    return () => window.removeEventListener('beforeunload', h)
  }, [dirty])

  const up = <K extends keyof Draft>(k: K, v: Draft[K]) => { setC((x) => ({ ...x, [k]: v })); setDirty(true) }
  const upA = (k: keyof Anamnesis, v: string) => { setC((x) => ({ ...x, anamnesis: { ...x.anamnesis, [k]: v } })); setDirty(true) }
  const upS = <K extends keyof CaseScript>(k: K, v: CaseScript[K]) => { setScript((x) => ({ ...x, [k]: v })); setDirty(true) }
  const num = (v: string) => (v === '' ? null : Number(v.replace(',', '.')))

  const problems = useMemo(() => {
    const p: { step: number; msg: string }[] = []
    if (c.full_name.trim().length < 2) p.push({ step: 0, msg: 'Informe o nome fictício do paciente.' })
    if (!c.age) p.push({ step: 0, msg: 'Informe a idade.' })
    if (!c.sex) p.push({ step: 0, msg: 'Informe o sexo (usado nas equações de gasto energético).' })
    if (!c.height_cm || !c.weight_kg) p.push({ step: 1, msg: 'Informe altura e peso.' })
    if (conds.some((x) => x.condition_code === 'other' && !x.custom_name?.trim())) p.push({ step: 2, msg: 'Descreva a condição “Outra”.' })
    if (labs.some((l) => !l.analyte.trim() || !l.unit.trim() || Number.isNaN(l.value))) p.push({ step: 4, msg: 'Complete exame, valor e unidade de todos os exames.' })
    if (script.events.some((e) => !e.title.trim() || e.month < 1)) p.push({ step: 5, msg: 'Cada evento precisa de título e mês (1 a 12).' })
    if (!c.primary_goal?.trim()) p.push({ step: 6, msg: 'Defina o objetivo principal.' })
    return p
  }, [c, conds, labs, script])

  async function save(markReady = false) {
    if (markReady && problems.length) { setStep(problems[0].step); toast(problems[0].msg, 'rose'); return }
    if (c.full_name.trim().length < 2) { setStep(0); toast('Dê pelo menos um nome ao paciente para salvar.', 'rose'); return }
    setSaving(true)
    try {
      const { id: _id, ...rest } = c
      void _id
      const payload = { ...rest, institution_id: c.institution_id ?? institutions[0]?.institution_id, status: markReady ? 'ready' : c.status === 'ready' ? 'ready' : c.status }
      if (!payload.institution_id) throw new Error('Você não pertence a uma instituição.')
      let id = c.id
      if (id) must(await sb().from('cases').update(payload).eq('id', id).select('id').single())
      else {
        const { data: auth } = await sb().auth.getUser()
        id = (must(await sb().from('cases').insert({ ...payload, created_by: auth.user!.id }).select('id').single()) as { id: string }).id
      }
      must(await sb().from('case_conditions').delete().eq('case_id', id).select('id'))
      if (conds.length) must(await sb().from('case_conditions').insert(conds.map(({ id: _x, ...k }) => { void _x; return { ...k, case_id: id } })).select('id'))
      must(await sb().from('case_labs').delete().eq('case_id', id).select('id'))
      if (labs.length) must(await sb().from('case_labs').insert(labs.map(({ id: _x, ...l }) => { void _x; return { ...l, case_id: id } })).select('id'))
      must(await sb().from('case_scripts').upsert({ ...script, case_id: id }).select('case_id'))
      setDirty(false)
      setC((x) => ({ ...x, id, status: payload.status as Draft['status'] }))
      toast(markReady ? 'Paciente pronto para distribuição' : 'Rascunho salvo')
      if (!caseId) nav(`/app/pacientes/${id}`, { replace: true })
    } catch (e) {
      toast(errMsg(e), 'rose')
    } finally { setSaving(false) }
  }

  if (loaded.loading) return <Loading />
  if (loaded.error) return <ErrorNote error={loaded.error} onRetry={loaded.reload} />

  const b = calcBmi(c.weight_kg, c.height_cm)
  const preview = <Preview c={c} conds={conds} catalog={catalog ?? []} labs={labs} script={script} />

  return (
    <>
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3">
        <div>
          <Link to="/app/pacientes" className="text-[0.84rem] text-plum-700 hover:underline">Pacientes</Link>
          <h1 className="font-display text-[1.5rem] font-semibold tracking-tight">{caseId ? c.full_name || 'Paciente sem nome' : 'Novo paciente fictício'}</h1>
          <p className="text-[0.84rem] text-ink-soft">{c.status === 'ready' ? 'Pronto · alterações valem para novas consultas' : c.status === 'archived' ? 'Arquivado' : 'Rascunho'}{dirty && ' · alterações não salvas'}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button variant="ghost" className="xl:hidden" icon={<Eye className="size-4" />} onClick={() => setShowPreview(true)}>Prévia</Button>
          <Button variant="secondary" loading={saving} onClick={() => save(false)}>Salvar rascunho</Button>
          {c.status !== 'ready' && <Button loading={saving} icon={<Check className="size-4" />} onClick={() => save(true)}>Marcar como pronto</Button>}
          {c.status === 'ready' && <Button loading={saving} onClick={() => save(false)} disabled={!dirty}>Salvar alterações</Button>}
        </div>
      </div>

      <ol className="mb-6 flex gap-1 overflow-x-auto pb-1" aria-label="Etapas">
        {STEPS.map((s, i) => {
          const bad = problems.some((p) => p.step === i)
          return (
            <li key={s}>
              <button onClick={() => setStep(i)} aria-current={step === i ? 'step' : undefined}
                className={cx('flex items-center gap-2 whitespace-nowrap rounded-full px-3 py-1.5 text-[0.82rem] font-medium transition-colors',
                  step === i ? 'bg-plum-700 text-white' : 'bg-white text-ink-soft ring-1 ring-line hover:text-ink')}>
                <span className={cx('grid size-5 place-items-center rounded-full text-[0.7rem] tabular', step === i ? 'bg-white/20' : bad ? 'bg-amber-50 text-amber-600' : 'bg-lav-100 text-plum-800')}>{i + 1}</span>
                {s}
              </button>
            </li>
          )
        })}
      </ol>

      <div className="grid gap-6 xl:grid-cols-[1fr_340px]">
        <Card className="p-5 sm:p-6">
          <div key={step} className="rise">
            {step === 0 && (
              <div className="grid gap-5">
                <Notice tone="plum">Use apenas nomes e dados fictícios. Não reproduza pacientes reais nem associe condições a estereótipos de aparência.</Notice>
                <div className="grid gap-4 sm:grid-cols-[2fr_1fr_1fr]">
                  <TextField label="Nome fictício" value={c.full_name} onChange={(e) => up('full_name', e.target.value)} />
                  <TextField label="Idade" type="number" min={2} max={110} value={c.age ?? ''} onChange={(e) => up('age', num(e.target.value))} />
                  <Field label="Sexo (equações)" htmlFor="sex"><Select id="sex" value={c.sex ?? ''} onChange={(e) => up('sex', (e.target.value || null) as Draft['sex'])}><option value="">—</option><option value="female">Feminino</option><option value="male">Masculino</option></Select></Field>
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <TextField label="Identidade de gênero (opcional)" value={c.gender_note ?? ''} onChange={(e) => up('gender_note', e.target.value || null)} />
                  <TextField label="Profissão" value={c.occupation ?? ''} onChange={(e) => up('occupation', e.target.value || null)} />
                  <TextField label="Cidade" value={c.city ?? ''} onChange={(e) => up('city', e.target.value || null)} />
                </div>
                <div className="grid gap-4 sm:grid-cols-3">
                  <TextField label="Estado civil" value={c.marital_status ?? ''} onChange={(e) => up('marital_status', e.target.value || null)} />
                  <TextField label="Condição socioeconômica" value={c.socioeconomic ?? ''} onChange={(e) => up('socioeconomic', e.target.value || null)} />
                  <Field label="Nível de atividade física" htmlFor="act"><Select id="act" value={c.activity_level} onChange={(e) => up('activity_level', e.target.value as Draft['activity_level'])}>{Object.entries(ACTIVITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
                </div>
                <TextAreaField label="Rotina de trabalho e estudos" value={c.work_routine ?? ''} onChange={(e) => up('work_routine', e.target.value || null)} />
                <TextAreaField label="Hábitos alimentares" value={c.eating_habits ?? ''} onChange={(e) => up('eating_habits', e.target.value || null)} />
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Turma" htmlFor="cls" hint="Sem turma: o caso fica disponível para todas as turmas da instituição.">
                    <Select id="cls" value={c.class_id ?? ''} onChange={(e) => up('class_id', e.target.value || null)}>
                      <option value="">Todas as turmas</option>{teacherClasses.map((k) => <option key={k.id} value={k.id}>{k.name}</option>)}
                    </Select>
                  </Field>
                </div>
                <AvatarEditor c={c} up={up} />
              </div>
            )}

            {step === 1 && (
              <div className="grid gap-5">
                <div className="grid gap-4 sm:grid-cols-4">
                  <TextField label="Altura (cm)" type="number" step="0.1" value={c.height_cm ?? ''} onChange={(e) => up('height_cm', num(e.target.value))} />
                  <TextField label="Peso (kg)" type="number" step="0.1" value={c.weight_kg ?? ''} onChange={(e) => up('weight_kg', num(e.target.value))} />
                  <TextField label="Cintura (cm)" type="number" step="0.1" value={c.waist_cm ?? ''} onChange={(e) => up('waist_cm', num(e.target.value))} />
                  <TextField label="Quadril (cm)" type="number" step="0.1" value={c.hip_cm ?? ''} onChange={(e) => up('hip_cm', num(e.target.value))} />
                  <TextField label="Braço (cm)" type="number" step="0.1" value={c.arm_cm ?? ''} onChange={(e) => up('arm_cm', num(e.target.value))} />
                  <TextField label="Abdominal (cm)" type="number" step="0.1" value={c.abdominal_cm ?? ''} onChange={(e) => up('abdominal_cm', num(e.target.value))} />
                  <TextField label="Gordura corporal (%)" type="number" step="0.1" value={c.body_fat_pct ?? ''} onChange={(e) => up('body_fat_pct', num(e.target.value))} />
                  <TextField label="Massa muscular (kg)" type="number" step="0.1" value={c.muscle_mass_kg ?? ''} onChange={(e) => up('muscle_mass_kg', num(e.target.value))} />
                </div>
                <div className="grid gap-3 sm:grid-cols-3">
                  <Calc label="IMC" value={b != null ? dec(b, 1) : '—'} hint={bmiClass(b) ?? 'Informe peso e altura'} />
                  <Calc label="Relação cintura/quadril" value={c.waist_cm && c.hip_cm ? dec(c.waist_cm / c.hip_cm, 2) : '—'} />
                  <Calc label="Gasto energético estimado" value={c.weight_kg && c.height_cm && c.age ? `${estimateNeeds({ ...c, activity_level: c.activity_level }).tdee} kcal` : '—'} hint="Mifflin-St Jeor × fator de atividade" />
                </div>
                <div>
                  <div className="flex items-center justify-between"><p className="text-[0.84rem] font-medium">Histórico de peso (relatado)</p>
                    <Button size="sm" variant="soft" icon={<Plus className="size-3.5" />} onClick={() => up('weight_history', [...c.weight_history, { label: '', weight_kg: c.weight_kg ?? 70 }])}>Adicionar</Button></div>
                  {c.weight_history.map((w, i) => (
                    <div key={i} className="mt-2 flex gap-2">
                      <Input aria-label="Quando" placeholder="Ex.: há 2 anos" value={w.label} onChange={(e) => up('weight_history', c.weight_history.map((x, j) => j === i ? { ...x, label: e.target.value } : x))} />
                      <Input aria-label="Peso em kg" type="number" step="0.1" className="w-28" value={w.weight_kg} onChange={(e) => up('weight_history', c.weight_history.map((x, j) => j === i ? { ...x, weight_kg: Number(e.target.value) } : x))} />
                      <Button variant="ghost" aria-label="Remover" onClick={() => up('weight_history', c.weight_history.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {step === 2 && <ConditionsStep catalog={catalog ?? []} conds={conds} setConds={(v) => { setConds(v); setDirty(true) }} />}

            {step === 3 && (
              <div className="grid gap-4 sm:grid-cols-2">
                {([
                  ['chief_complaint', 'Queixa principal'], ['history', 'História clínica'], ['family_history', 'Histórico familiar'],
                  ['medications', 'Medicamentos em uso'], ['supplements', 'Suplementos'], ['allergies', 'Alergias alimentares'],
                  ['restrictions', 'Intolerâncias e restrições (ex.: vegetariano, sem lactose)'], ['preferences', 'Preferências alimentares'], ['aversions', 'Aversões'],
                  ['intestinal', 'Funcionamento intestinal'], ['sleep', 'Sono'], ['water', 'Consumo de água'], ['alcohol', 'Consumo de álcool'], ['smoking', 'Tabagismo'],
                  ['physical_activity', 'Atividade física (descrição)'],
                ] as [keyof Anamnesis, string][]).map(([k, l]) => (
                  <TextAreaField key={k} label={l} rows={2} value={c.anamnesis[k] ?? ''} onChange={(e) => upA(k, e.target.value)} />
                ))}
                <div className="grid grid-cols-2 gap-3">
                  <TextField label="PA sistólica (mmHg)" type="number" value={c.anamnesis.systolic_bp ?? ''} onChange={(e) => upA('systolic_bp', e.target.value)} />
                  <TextField label="PA diastólica (mmHg)" type="number" value={c.anamnesis.diastolic_bp ?? ''} onChange={(e) => upA('diastolic_bp', e.target.value)} />
                </div>
                <TextAreaField className="sm:col-span-2" label="Recordatório alimentar de 24 h" rows={5} value={c.anamnesis.food_recall ?? ''} onChange={(e) => upA('food_recall', e.target.value)} hint="Uma refeição por linha, ex.: 07:00 — café com açúcar, pão francês com margarina." />
                <p className="text-[0.8rem] text-ink-soft sm:col-span-2">Alergias e restrições são usadas pelo construtor de dietas para alertar o estudante sobre alimentos incompatíveis.</p>
              </div>
            )}

            {step === 4 && <LabsStep labs={labs} setLabs={(v) => { setLabs(v); setDirty(true) }} />}

            {step === 5 && (
              <div className="grid gap-6">
                <Notice tone="amber" title="Visível só para professores">Estas regras definem como o paciente responde. O estudante não vê o roteiro nem os eventos futuros.</Notice>
                <div className="grid gap-4 sm:grid-cols-2">
                  <Field label="Perfil de adesão" htmlFor="adh" hint="Ponto de partida da adesão: alta 85%, moderada 62%, baixa 38%.">
                    <Select id="adh" value={script.adherence_profile} onChange={(e) => upS('adherence_profile', e.target.value as CaseScript['adherence_profile'])}>{Object.entries(ADHERENCE_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
                  </Field>
                  <Slider label="Consumo habitual em relação ao gasto" value={script.habitual_intake_factor} min={0.6} max={1.6} step={0.05} fmt={(v) => `${Math.round(v * 100)}%`} hint="O que o paciente come quando não segue o plano." onChange={(v) => upS('habitual_intake_factor', v)} />
                  <Slider label="Resposta do organismo" value={script.response_factor} min={0.5} max={1.5} step={0.05} fmt={(v) => `${dec(v, 2)}×`} hint="Menor que 1: responde mais devagar à mudança." onChange={(v) => upS('response_factor', v)} />
                  <Slider label="Variabilidade mês a mês" value={script.variability} min={0} max={0.3} step={0.01} fmt={(v) => `±${Math.round(v * 100)} pts`} hint="Oscilação limitada e reproduzível na adesão." onChange={(v) => upS('variability', v)} />
                </div>
                <fieldset>
                  <legend className="text-[0.84rem] font-medium">Barreiras do paciente</legend>
                  <p className="text-[0.78rem] text-ink-faint">Cada barreira reduz a adesão, a menos que o estudante escolha a estratégia adequada na consulta.</p>
                  <div className="mt-2 grid gap-2 sm:grid-cols-2">
                    {Object.entries(BARRIERS).map(([k, v]) => (
                      <label key={k} className={cx('flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-sm', script.barriers.includes(k) ? 'border-plum-600 bg-lav-50' : 'border-line')}>
                        <input type="checkbox" className="accent-plum-700" checked={script.barriers.includes(k)} onChange={(e) => upS('barriers', e.target.checked ? [...script.barriers, k] : script.barriers.filter((x) => x !== k))} />
                        {v.label}
                      </label>
                    ))}
                  </div>
                </fieldset>
                <EventsEditor events={script.events} onChange={(v) => upS('events', v)} />
              </div>
            )}

            {step === 6 && (
              <div className="grid gap-4">
                <div className="grid gap-4 sm:grid-cols-[2fr_1fr]">
                  <TextField label="Objetivo principal" placeholder="Ex.: reduzir peso e melhorar controle glicêmico" value={c.primary_goal ?? ''} onChange={(e) => up('primary_goal', e.target.value || null)} />
                  <Field label="Dificuldade" htmlFor="dif"><Select id="dif" value={c.difficulty} onChange={(e) => up('difficulty', e.target.value as Draft['difficulty'])}>{Object.entries(DIFFICULTY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select></Field>
                </div>
                <Tags label="Objetivos secundários" values={c.secondary_goals} onChange={(v) => up('secondary_goals', v)} placeholder="Ex.: melhorar o sono" />
                <Tags label="Indicadores a acompanhar" values={c.indicators} onChange={(v) => up('indicators', v)} placeholder="Ex.: HbA1c, circunferência da cintura" />
                <TextAreaField label="Critérios de sucesso (só professores)" value={script.success_criteria ?? ''} onChange={(e) => upS('success_criteria', e.target.value || null)} />
                <TextAreaField label="Critérios para intervenção / encaminhamento (só professores)" value={script.intervention_criteria ?? ''} onChange={(e) => upS('intervention_criteria', e.target.value || null)} />
                <TextAreaField label="Pontos de atenção na avaliação (só professores)" value={script.attention_points ?? ''} onChange={(e) => upS('attention_points', e.target.value || null)} />
                <TextAreaField label="Anotações do professor (só professores)" value={script.teacher_notes ?? ''} onChange={(e) => upS('teacher_notes', e.target.value || null)} />
              </div>
            )}
          </div>

          <div className="mt-8 flex justify-between border-t border-line pt-4">
            <Button variant="ghost" icon={<ChevronLeft className="size-4" />} disabled={step === 0} onClick={() => setStep(step - 1)}>Anterior</Button>
            {step < STEPS.length - 1 ? <Button variant="secondary" onClick={() => setStep(step + 1)}>Próxima etapa <ChevronRight className="size-4" /></Button>
              : c.status !== 'ready' ? <Button loading={saving} onClick={() => save(true)}>Marcar como pronto</Button> : <Button loading={saving} onClick={() => save(false)}>Salvar alterações</Button>}
          </div>
        </Card>

        <aside className="hidden xl:block"><div className="sticky top-8">{preview}</div></aside>
      </div>

      {showPreview && (
        <div className="fixed inset-0 z-40 flex items-end bg-plum-950/40 xl:hidden" onClick={() => setShowPreview(false)}>
          <div className="pop max-h-[85dvh] w-full overflow-y-auto rounded-t-xl bg-surface p-4" onClick={(e) => e.stopPropagation()}>
            <div className="mb-3 flex justify-between"><p className="font-display font-semibold">Prévia do estudante</p><button aria-label="Fechar prévia" onClick={() => setShowPreview(false)}><X className="size-5" /></button></div>
            {preview}
          </div>
        </div>
      )}
    </>
  )
}

function Calc({ label, value, hint }: { label: string; value: string; hint?: string }) {
  return <div className="rounded-md bg-lav-50 px-4 py-3"><p className="text-[0.78rem] text-ink-soft">{label}</p><p className="font-display text-lg font-semibold tabular">{value}</p>{hint && <p className="text-[0.76rem] text-ink-faint">{hint}</p>}</div>
}

function Slider({ label, value, min, max, step, fmt, hint, onChange }: { label: string; value: number; min: number; max: number; step: number; fmt: (v: number) => string; hint?: string; onChange: (v: number) => void }) {
  return (
    <Field label={<span className="flex justify-between"><span>{label}</span><span className="tabular text-plum-700">{fmt(value)}</span></span>} hint={hint}>
      <input type="range" aria-label={label} className="accent-plum-700" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />
    </Field>
  )
}

function Tags({ label, values, onChange, placeholder }: { label: string; values: string[]; onChange: (v: string[]) => void; placeholder?: string }) {
  const [t, setT] = useState('')
  const add = () => { const v = t.trim(); if (v && !values.includes(v)) onChange([...values, v]); setT('') }
  return (
    <Field label={label}>
      <div className="flex gap-2"><Input aria-label={label} placeholder={placeholder} value={t} onChange={(e) => setT(e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); add() } }} /><Button type="button" variant="soft" onClick={add}>Adicionar</Button></div>
      {values.length > 0 && <div className="mt-2 flex flex-wrap gap-1.5">{values.map((v) => <span key={v} className="inline-flex items-center gap-1 rounded-full bg-lav-100 py-0.5 pr-1 pl-2.5 text-[0.8rem] text-plum-800">{v}<button aria-label={`Remover ${v}`} className="rounded-full p-0.5 hover:bg-plum-200" onClick={() => onChange(values.filter((x) => x !== v))}><X className="size-3" /></button></span>)}</div>}
    </Field>
  )
}

function Swatches({ label, colors, value, onChange }: { label: string; colors: string[]; value?: string; onChange: (v: string) => void }) {
  return (
    <div role="radiogroup" aria-label={label}>
      <p className="mb-1.5 text-[0.8rem] text-ink-soft">{label}</p>
      <div className="flex flex-wrap gap-1.5">
        {colors.map((col) => <button key={col} type="button" role="radio" aria-checked={value === col} aria-label={col} onClick={() => onChange(col)} className={cx('size-7 rounded-full ring-offset-2 transition', value === col ? 'ring-2 ring-plum-600' : 'ring-1 ring-line')} style={{ background: col }} />)}
      </div>
    </div>
  )
}

function AvatarEditor({ c, up }: { c: Draft; up: <K extends keyof Draft>(k: K, v: Draft[K]) => void }) {
  const toast = useToast()
  const [busy, setBusy] = useState(false)
  const a = c.avatar
  const set = (k: keyof typeof a, v: unknown) => up('avatar', { ...a, [k]: v })
  async function upload(file: File) {
    if (!c.id) return toast('Salve o rascunho antes de enviar uma foto.', 'rose')
    if (file.size > 2 * 1024 * 1024) return toast('A imagem precisa ter até 2 MB.', 'rose')
    setBusy(true)
    const path = `${c.id}/${Date.now()}.${file.type.split('/')[1] || 'jpg'}`
    const { error } = await sb().storage.from('case-media').upload(path, file, { contentType: file.type })
    setBusy(false)
    if (error) return toast(errMsg(error), 'rose')
    set('photo_path', path); toast('Imagem enviada — salve para manter')
  }
  return (
    <fieldset className="rounded-lg border border-line p-4">
      <legend className="px-1 text-[0.84rem] font-medium">Aparência</legend>
      <div className="flex flex-col gap-5 sm:flex-row">
        <div className="flex flex-col items-center gap-2">
          {a.photo_path ? <PatientAvatar a={a} size={112} name={c.full_name} /> : <AvatarArt a={a} size={112} />}
          <span className="text-[0.74rem] text-ink-faint">{a.photo_path ? 'Imagem enviada' : 'Retrato ilustrado'}</span>
        </div>
        <div className="grid flex-1 gap-3 sm:grid-cols-2">
          <Swatches label="Tom de pele" colors={SKIN_TONES} value={a.skin} onChange={(v) => set('skin', v)} />
          <Swatches label="Cor do cabelo" colors={HAIR_COLORS} value={a.hairColor} onChange={(v) => set('hairColor', v)} />
          <Swatches label="Roupa" colors={TOP_COLORS} value={a.top} onChange={(v) => set('top', v)} />
          <Swatches label="Fundo" colors={BG_COLORS} value={a.bg} onChange={(v) => set('bg', v)} />
          <Field label="Cabelo" htmlFor="hair"><Select id="hair" value={a.hair} onChange={(e) => set('hair', e.target.value)}>{HAIR_STYLES.map((h) => <option key={h.id} value={h.id}>{h.label}</option>)}</Select></Field>
          <label className="flex items-center gap-2 self-end pb-2 text-sm"><input type="checkbox" className="accent-plum-700" checked={!!a.glasses} onChange={(e) => set('glasses', e.target.checked)} /> Óculos</label>
          <div className="flex flex-wrap items-center gap-2 sm:col-span-2">
            <label className={cx('inline-flex cursor-pointer items-center gap-2 rounded-md border border-line-strong px-3 py-2 text-sm font-medium hover:border-plum-600', busy && 'opacity-60')}>
              <ImagePlus className="size-4" /> {busy ? 'Enviando…' : 'Enviar imagem ilustrativa'}
              <input type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" disabled={busy} onChange={(e) => e.target.files?.[0] && upload(e.target.files[0])} />
            </label>
            {a.photo_path && <Button size="sm" variant="ghost" onClick={() => set('photo_path', null)}>Usar retrato ilustrado</Button>}
            <p className="w-full text-[0.76rem] text-ink-faint">Use só imagens livres de direitos ou geradas para fins didáticos, nunca fotos de pessoas reais identificáveis.</p>
          </div>
        </div>
      </div>
    </fieldset>
  )
}

function ConditionsStep({ catalog, conds, setConds }: { catalog: CatalogCondition[]; conds: CaseCondition[]; setConds: (v: CaseCondition[]) => void }) {
  const [q, setQ] = useState('')
  const groups = useMemo(() => {
    const n = (t: string) => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    return catalog.filter((x) => !q || n(`${x.name} ${x.category}`).includes(n(q))).reduce<Record<string, CatalogCondition[]>>((g, x) => { (g[x.category] ||= []).push(x); return g }, {})
  }, [catalog, q])
  const has = (code: string) => conds.some((x) => x.condition_code === code)
  const toggle = (code: string) => setConds(has(code) ? conds.filter((x) => x.condition_code !== code) : [...conds, { condition_code: code, custom_name: null, severity: 'moderate', since: null, symptoms: null, notes: null, detail: null }])
  const edit = (code: string, patch: Partial<CaseCondition>) => setConds(conds.map((x) => (x.condition_code === code ? { ...x, ...patch } : x)))
  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <div className="grid content-start gap-4">
        <Input aria-label="Buscar condição" placeholder={`Buscar entre ${catalog.length} condições (ex.: acamado, câncer, bomba de insulina)`} value={q} onChange={(e) => setQ(e.target.value)} />
        <div className="grid max-h-[62vh] content-start gap-4 overflow-y-auto pr-1">
        {!Object.keys(groups).length && <p className="text-sm text-ink-soft">Nenhuma condição encontrada. Use “Outra condição (descrever)”.</p>}
        {Object.entries(groups).map(([cat, items]) => (
          <fieldset key={cat}>
            <legend className="mb-1.5 text-[0.82rem] font-semibold text-ink-soft">{cat}</legend>
            <div className="flex flex-wrap gap-1.5">
              {items.map((x) => (
                <button key={x.code} type="button" aria-pressed={has(x.code)} onClick={() => toggle(x.code)}
                  className={cx('rounded-full px-3 py-1 text-[0.82rem] transition-colors', has(x.code) ? 'bg-plum-700 text-white' : 'bg-white text-ink ring-1 ring-line hover:ring-plum-600')}>
                  {x.name}
                </button>
              ))}
            </div>
          </fieldset>
        ))}
        </div>
      </div>
      <div className="grid content-start gap-3">
        <p className="text-[0.84rem] font-medium">Selecionadas ({conds.length})</p>
        {!conds.length && <p className="text-sm text-ink-soft">Nenhuma condição. Pacientes sem diagnóstico também são válidos (ex.: objetivo de reeducação alimentar).</p>}
        {conds.map((x) => {
          const cat = catalog.find((k) => k.code === x.condition_code)
          const name = cat?.name
          return (
            <div key={x.condition_code} className="rounded-md border border-line p-3">
              <div className="flex items-center justify-between gap-2"><p className="font-medium">{name}</p><button aria-label={`Remover ${name}`} onClick={() => toggle(x.condition_code)} className="text-ink-faint hover:text-rose-600"><X className="size-4" /></button></div>
              {x.condition_code === 'other' && <Input className="mt-2" aria-label="Nome da condição" placeholder="Descreva a condição" value={x.custom_name ?? ''} onChange={(e) => edit(x.condition_code, { custom_name: e.target.value })} />}
              {cat?.detail_options?.length ? (
                <Select className="mt-2" aria-label={cat.detail_label ?? 'Detalhe'} value={x.detail ?? ''} onChange={(e) => edit(x.condition_code, { detail: e.target.value || null })}>
                  <option value="">{cat.detail_label ?? 'Detalhe'}: não informado</option>
                  {cat.detail_options.map((o) => <option key={o} value={o}>{cat.detail_label}: {o}</option>)}
                </Select>
              ) : null}
              <div className="mt-2 grid grid-cols-2 gap-2">
                <Select aria-label="Gravidade" value={x.severity} onChange={(e) => edit(x.condition_code, { severity: e.target.value as CaseCondition['severity'] })}>{Object.entries(SEVERITY_LABEL).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</Select>
                <Input aria-label="Desde quando" placeholder="Desde (ex.: 2021)" value={x.since ?? ''} onChange={(e) => edit(x.condition_code, { since: e.target.value || null })} />
              </div>
              <Textarea className="mt-2" rows={2} aria-label="Sintomas" placeholder="Sintomas relatados" value={x.symptoms ?? ''} onChange={(e) => edit(x.condition_code, { symptoms: e.target.value || null })} />
              <Textarea className="mt-2" rows={2} aria-label="Observações" placeholder="Observações" value={x.notes ?? ''} onChange={(e) => edit(x.condition_code, { notes: e.target.value || null })} />
            </div>
          )
        })}
      </div>
    </div>
  )
}

export function labStatus(l: Pick<CaseLab, 'value' | 'ref_low' | 'ref_high'>): 'low' | 'high' | 'ok' | null {
  if (l.ref_low == null && l.ref_high == null) return null
  if (l.ref_low != null && l.value < Number(l.ref_low)) return 'low'
  if (l.ref_high != null && l.value > Number(l.ref_high)) return 'high'
  return 'ok'
}

function LabsStep({ labs, setLabs }: { labs: CaseLab[]; setLabs: (v: CaseLab[]) => void }) {
  const edit = (i: number, patch: Partial<CaseLab>) => setLabs(labs.map((l, j) => (j === i ? { ...l, ...patch } : l)))
  const present = new Set(labs.map((l) => l.analyte))
  return (
    <div className="grid gap-5">
      <Notice tone="sky">Exames fictícios da avaliação inicial. Nos meses de controle, o motor recalcula somente os exames cadastrados aqui. Referências sugeridas são usuais para adultos; ajuste conforme o laboratório adotado.</Notice>
      <div>
        <p className="mb-1.5 text-[0.82rem] font-medium">Adicionar exame comum</p>
        <div className="flex flex-wrap gap-1.5">
          {LAB_PRESETS.filter((p) => !present.has(p.analyte)).map((p) => (
            <button key={p.analyte} type="button" className="rounded-full bg-white px-3 py-1 text-[0.8rem] ring-1 ring-line hover:ring-plum-600" onClick={() => setLabs([...labs, { ...p, value: NaN, collected_label: 'Avaliação inicial' }])}>+ {p.analyte}</button>
          ))}
          <button type="button" className="rounded-full bg-lav-100 px-3 py-1 text-[0.8rem] font-medium text-plum-800" onClick={() => setLabs([...labs, { analyte: '', unit: '', value: NaN, ref_low: null, ref_high: null, ref_text: null, collected_label: 'Avaliação inicial' }])}>+ Outro exame</button>
        </div>
      </div>
      {labs.length > 0 && (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-sm">
            <thead className="text-left text-[0.76rem] text-ink-faint"><tr><th className="py-2 font-medium">Exame</th><th className="font-medium">Valor</th><th className="font-medium">Unidade</th><th className="font-medium">Ref. mín.</th><th className="font-medium">Ref. máx.</th><th className="font-medium">Situação</th><th /></tr></thead>
            <tbody>
              {labs.map((l, i) => {
                const st = Number.isNaN(l.value) ? null : labStatus(l)
                return (
                  <tr key={i} className="border-t border-line">
                    <td className="py-2 pr-2"><Input aria-label="Exame" value={l.analyte} onChange={(e) => edit(i, { analyte: e.target.value })} />{labKind(l.analyte) && <span className="mt-1 block text-[0.72rem] text-leaf-600">Evolui na simulação</span>}</td>
                    <td className="pr-2"><Input aria-label="Valor" type="number" step="any" className="w-24" value={Number.isNaN(l.value) ? '' : l.value} onChange={(e) => edit(i, { value: e.target.value === '' ? NaN : Number(e.target.value) })} /></td>
                    <td className="pr-2"><Input aria-label="Unidade" className="w-24" value={l.unit} onChange={(e) => edit(i, { unit: e.target.value })} /></td>
                    <td className="pr-2"><Input aria-label="Referência mínima" type="number" step="any" className="w-20" value={l.ref_low ?? ''} onChange={(e) => edit(i, { ref_low: e.target.value === '' ? null : Number(e.target.value) })} /></td>
                    <td className="pr-2"><Input aria-label="Referência máxima" type="number" step="any" className="w-20" value={l.ref_high ?? ''} onChange={(e) => edit(i, { ref_high: e.target.value === '' ? null : Number(e.target.value) })} /></td>
                    <td>{st === 'high' ? <Badge tone="rose">Acima</Badge> : st === 'low' ? <Badge tone="amber">Abaixo</Badge> : st === 'ok' ? <Badge tone="leaf">Normal</Badge> : '—'}</td>
                    <td><Button variant="ghost" aria-label="Remover exame" onClick={() => setLabs(labs.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button></td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      )}
    </div>
  )
}

function EventsEditor({ events, onChange }: { events: ScriptEvent[]; onChange: (v: ScriptEvent[]) => void }) {
  const edit = (i: number, patch: Partial<ScriptEvent>) => onChange(events.map((e, j) => (j === i ? { ...e, ...patch } : e)))
  return (
    <div>
      <div className="flex items-center justify-between">
        <div><p className="text-[0.84rem] font-medium">Eventos programados</p><p className="text-[0.78rem] text-ink-faint">Acontecem no mês indicado e aparecem no relato do paciente. Uso de produto inadequado só se resolve com orientação e encaminhamento.</p></div>
        <Button size="sm" variant="soft" icon={<Plus className="size-3.5" />} onClick={() => onChange([...events, { month: Math.min(12, (events.at(-1)?.month ?? 1) + 2), type: 'financial', title: '', report: '' }])}>Evento</Button>
      </div>
      {events.map((e, i) => (
        <div key={i} className="mt-3 grid gap-2 rounded-md border border-line p-3 sm:grid-cols-[90px_1fr_1.4fr_auto]">
          <Input aria-label="Mês" type="number" min={1} max={12} value={e.month} onChange={(x) => edit(i, { month: Number(x.target.value) })} />
          <Select aria-label="Tipo" value={e.type} onChange={(x) => edit(i, { type: x.target.value as ScriptEvent['type'] })}>{EVENT_TYPES.map((t) => <option key={t.id} value={t.id}>{t.label}</option>)}</Select>
          <Input aria-label="Título do evento" placeholder="Título (ex.: perdeu o emprego)" value={e.title} onChange={(x) => edit(i, { title: x.target.value })} />
          <Button variant="ghost" aria-label="Remover evento" onClick={() => onChange(events.filter((_, j) => j !== i))}><Trash2 className="size-4" /></Button>
          <Textarea className="sm:col-span-4" rows={2} aria-label="Relato do paciente" placeholder="Como o paciente conta isso na consulta (opcional)" value={e.report ?? ''} onChange={(x) => edit(i, { report: x.target.value })} />
        </div>
      ))}
    </div>
  )
}

function Row({ k, v }: { k: string; v: ReactNode }) {
  return <div className="flex justify-between gap-3 py-1.5 text-[0.84rem]"><span className="text-ink-soft">{k}</span><span className="text-right font-medium tabular">{v}</span></div>
}

function Preview({ c, conds, catalog, labs, script }: { c: Draft; conds: CaseCondition[]; catalog: CatalogCondition[]; labs: CaseLab[]; script: CaseScript }) {
  const b = calcBmi(c.weight_kg, c.height_cm)
  return (
    <div className="grid gap-3">
      <Card className="overflow-hidden">
        <div className="flex items-center gap-4 bg-lav-50 p-5">
          <PatientAvatar a={c.avatar} size={72} name={c.full_name} />
          <div className="min-w-0">
            <p className="truncate font-display text-lg font-semibold">{c.full_name || 'Nome do paciente'}</p>
            <p className="text-[0.84rem] text-ink-soft">{[c.age && `${c.age} anos`, c.occupation, c.city].filter(Boolean).join(' · ') || 'Identificação'}</p>
          </div>
        </div>
        <div className="divide-y divide-line px-5 py-2">
          <Row k="Altura · peso" v={c.height_cm && c.weight_kg ? `${c.height_cm} cm · ${c.weight_kg} kg` : '—'} />
          <Row k="IMC" v={b != null ? `${dec(b, 1)} (${bmiClass(b)})` : '—'} />
          <Row k="Atividade" v={ACTIVITY_LABEL[c.activity_level]} />
          <Row k="Exames iniciais" v={labs.length} />
        </div>
        <div className="border-t border-line px-5 py-3">
          <p className="text-[0.78rem] text-ink-soft">Condições</p>
          <div className="mt-1.5 flex flex-wrap gap-1">{conds.length ? conds.map((x) => <Badge key={x.condition_code} tone="plum">{x.custom_name || catalog.find((k) => k.code === x.condition_code)?.name}</Badge>) : <span className="text-[0.84rem] text-ink-faint">Nenhuma</span>}</div>
        </div>
        <div className="border-t border-line px-5 py-3"><p className="text-[0.78rem] text-ink-soft">Objetivo</p><p className="text-[0.88rem]">{c.primary_goal || '—'}</p></div>
      </Card>
      <Card className="border-dashed p-4 text-[0.82rem]">
        <p className="font-semibold">Só o professor vê</p>
        <p className="mt-1 text-ink-soft">Adesão {ADHERENCE_LABEL[script.adherence_profile].toLowerCase()} · {script.barriers.length} barreira(s) · {script.events.length} evento(s) · {DIFFICULTY_LABEL[c.difficulty]}</p>
      </Card>
    </div>
  )
}
