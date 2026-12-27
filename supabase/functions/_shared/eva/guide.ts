// Respostas por regras (sem IA): resumem apenas o que está registrado. Funcionam mesmo sem provedor de IA.
import { BARRIERS } from '../engine/engine.ts'
import type { EvaContext, LabCtx, StudentCtx, TeacherCtx } from './types.ts'

export type QuickIntent = { id: string; label: string }

export const QUICK: Record<'student' | 'teacher' | 'patient', QuickIntent[]> = {
  student: [
    { id: 'pendencias', label: 'O que falta neste mês?' },
    { id: 'resumo_paciente', label: 'Resumo do paciente' },
    { id: 'exames', label: 'Exames fora da referência' },
    { id: 'dieta', label: 'Revisar meu plano' },
    { id: 'evolucao', label: 'Como está a evolução?' },
  ],
  teacher: [
    { id: 'atencao', label: 'Quem precisa de atenção?' },
    { id: 'turma', label: 'Resumo das turmas' },
    { id: 'casos', label: 'Situação dos pacientes' },
    { id: 'aluno', label: 'Resumo deste acompanhamento' },
  ],
  patient: [],
}

const n1 = (v: number) => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 })
const FOOT = '\n\n_Resumo automático dos dados registrados, feito por regras — não é uma resposta de IA._'

export function labStatus(l: LabCtx) {
  if (l.ref_high != null && l.value > l.ref_high) return 'acima'
  if (l.ref_low != null && l.value < l.ref_low) return 'abaixo'
  if (l.ref_low == null && l.ref_high == null) return 'sem referência'
  return 'dentro'
}

function latestLabs(c: StudentCtx): LabCtx[] {
  const map = new Map(c.labs.map((l) => [l.analyte, l]))
  for (const e of c.evolutions) for (const l of e.labs) map.set(l.analyte, l)
  return [...map.values()]
}

function student(c: StudentCtx, id: string): string | null {
  if (!c.patient || !c.simulation) return 'Você ainda não tem um paciente atribuído. Assim que o professor liberar um caso, eu consigo ajudar com os dados dele.' + FOOT
  const p = c.patient
  const last = c.evolutions.at(-1)
  switch (id) {
    case 'pendencias': {
      const m = c.simulation.month
      if (c.simulation.status === 'finished') return '### Acompanhamento concluído\nTodos os meses foram registrados. Revise o **relatório final** e os comentários do professor.' + FOOT
      if (c.simulation.status === 'paused') return '### Simulação pausada\nO professor pausou a simulação. Você pode revisar os dados, mas não pode salvar nem finalizar meses agora.' + FOOT
      const todo: string[] = []
      if (!c.plan) todo.push('Salvar a **primeira versão do plano alimentar**, com justificativa.')
      if (!c.consultationDraft) todo.push(`Registrar a **consulta do mês ${m}** (avaliação, estratégias e justificativa).`)
      else {
        if (!c.consultationDraft.assessment || c.consultationDraft.assessment.trim().length < 10) todo.push('Completar a **avaliação do paciente** na consulta.')
        if (!c.consultationDraft.justification || c.consultationDraft.justification.trim().length < 20) todo.push('Escrever a **justificativa da conduta** (mínimo de 20 caracteres).')
        if (!c.consultationDraft.strategies.length) todo.push('Escolher ao menos uma **estratégia de acompanhamento**, se perceber barreiras no relato.')
      }
      if (last?.alerts.some((a) => a.level === 'alert') && !c.consultationDraft?.referral) todo.push('Houve **alerta importante** no último mês: avalie se é caso de encaminhamento.')
      return `### Mês ${m} de ${c.totalMonths}\n` + (todo.length ? todo.map((t) => `- ${t}`).join('\n') + '\n\nQuando terminar, use **Finalizar mês** na consulta.' : 'Tudo registrado. Revise a consulta e use **Finalizar mês** quando estiver segura(o) da conduta.') + FOOT
    }
    case 'resumo_paciente': {
      const bmi = p.weight_kg && p.height_cm ? p.weight_kg / (p.height_cm / 100) ** 2 : null
      const lines = [
        `### ${p.name}`,
        '**Registrado**',
        `- ${[p.age && `${p.age} anos`, p.occupation].filter(Boolean).join(', ')}${p.height_cm ? ` · ${n1(p.height_cm)} cm` : ''}${p.weight_kg ? ` · ${n1(p.weight_kg)} kg no início` : ''}${bmi ? ` · IMC inicial ${n1(bmi)}` : ''}`,
        `- Objetivo: ${p.primary_goal ?? 'não informado'}`,
        `- Condições: ${c.conditions.length ? c.conditions.map((x) => `${x.name} (${x.severity})`).join(', ') : 'nenhuma registrada'}`,
      ]
      if (p.anamnesis.allergies) lines.push(`- Alergias: ${p.anamnesis.allergies}`)
      if (p.anamnesis.restrictions) lines.push(`- Restrições: ${p.anamnesis.restrictions}`)
      if (last) lines.push(`- Mês ${last.month}: ${n1(last.weight_kg)} kg, adesão ${last.adherence_pct}%${last.alerts.length ? `, alertas: ${last.alerts.map((a) => a.title).join('; ')}` : ''}`, `- Relato: “${last.patient_report}”`)
      return lines.join('\n') + FOOT
    }
    case 'exames': {
      const labs = latestLabs(c)
      if (!labs.length) return 'Não há exames registrados para este paciente.' + FOOT
      const out = labs.filter((l) => ['acima', 'abaixo'].includes(labStatus(l)))
      return '### Exames mais recentes\n**Registrado**\n' +
        (out.length ? out.map((l) => `- ${l.analyte}: ${n1(l.value)} ${l.unit} (${labStatus(l)} da referência)`).join('\n') : '- Todos os exames registrados estão dentro das referências informadas.') +
        `\n\n**Para refletir**\n- Relacione cada resultado às condições e ao objetivo do paciente.\n- Próximos exames da turma: meses ${c.labMonths.filter((m) => m > c.simulation!.month).join(', ') || 'nenhum'}.\n- A interpretação é educacional; o diagnóstico é sempre médico.` + FOOT
    }
    case 'dieta': {
      const src = c.draft ? { label: 'rascunho em edição (não salvo)', t: c.draft.totals } : c.plan ? { label: `versão ${c.plan.version} salva`, t: c.plan.totals } : null
      if (!src) return 'Ainda não há plano alimentar. Abra **Dieta**, adicione as refeições e salve a primeira versão com justificativa.' + FOOT
      const t = src.t
      const lines = [`### Plano: ${src.label}`, '**Registrado**', `- ${Math.round(t.kcal)} kcal · proteínas ${n1(t.protein_g)} g · carboidratos ${n1(t.carbs_g)} g · gorduras ${n1(t.fat_g)} g`, `- Fibras ${n1(t.fiber_g)} g · sódio ${Math.round(t.sodium_mg)} mg · ${t.meals} refeição(ões)`]
      if (c.needs) lines.push(`- Estimativas: GEB ${c.needs.bmr} kcal · GET ${c.needs.tdee} kcal · meta ${c.needs.target} kcal (Mifflin-St Jeor)`)
      if (c.planWarnings.length) lines.push('', '**Alertas educacionais**', ...c.planWarnings.map((w) => `- ${w.message}`))
      lines.push('', 'A decisão final é sua: justifique cada escolha ao salvar a versão.')
      return lines.join('\n') + FOOT
    }
    case 'evolucao': {
      if (!c.evolutions.length) return 'Nenhum mês concluído ainda. A evolução aparece depois que você finalizar a primeira consulta.' + FOOT
      const avg = Math.round(c.evolutions.reduce((a, e) => a + e.adherence_pct, 0) / c.evolutions.length)
      const delta = p.weight_kg != null ? last!.weight_kg - p.weight_kg : null
      const alertMonths = c.evolutions.filter((e) => e.alerts.length).map((e) => e.month)
      return [`### ${c.evolutions.length} mês(es) concluído(s)`, '**Registrado**',
        `- Peso: ${p.weight_kg != null ? n1(p.weight_kg) : '—'} → ${n1(last!.weight_kg)} kg${delta != null ? ` (${delta > 0 ? '+' : ''}${n1(delta)} kg)` : ''}`,
        `- Adesão média: ${avg}% · último mês: ${last!.adherence_pct}%`,
        `- Meses com alertas: ${alertMonths.length ? alertMonths.join(', ') : 'nenhum'}`,
        '', '**Para refletir**', avg < 50 ? '- Adesão baixa costuma indicar barreiras não resolvidas ou plano difícil de seguir. Releia os relatos e veja o “Por que isso aconteceu?” de cada mês.' : '- A adesão está razoável. Verifique se os indicadores do objetivo (peso, exames) estão na direção esperada.',
      ].join('\n') + FOOT
    }
  }
  return null
}

function teacher(c: TeacherCtx, id: string): string | null {
  const all = c.classes.flatMap((k) => k.students.map((s) => ({ ...s, klass: k.name })))
  switch (id) {
    case 'turma':
      if (!c.classes.length) return 'Você ainda não tem turmas. Crie uma no início para receber o código de entrada.' + FOOT
      return '### Turmas\n' + c.classes.map((k) => {
        const active = k.students.filter((s) => s.sim_status === 'active').length
        const waiting = k.students.filter((s) => !s.case_name).length
        const adh = k.students.filter((s) => s.last_adherence != null)
        return `- **${k.name}** (código ${k.join_code}): ${k.students.length} estudante(s), ${active} em andamento, ${waiting} sem paciente${adh.length ? `, adesão média ${Math.round(adh.reduce((a, s) => a + (s.last_adherence ?? 0), 0) / adh.length)}%` : ''}`
      }).join('\n') + FOOT
    case 'atencao': {
      const items = [
        ...all.filter((s) => s.alerts_last > 0).map((s) => `- **${s.student_name}** (${s.klass}): ${s.alerts_last} alerta(s) no mês ${s.current_month}`),
        ...all.filter((s) => s.last_adherence != null && s.last_adherence < 40).map((s) => `- **${s.student_name}**: adesão de ${s.last_adherence}% no último mês`),
        ...all.filter((s) => s.sim_status === 'finished' && s.grade == null).map((s) => `- **${s.student_name}** concluiu e aguarda avaliação`),
        ...all.filter((s) => !s.case_name).map((s) => `- **${s.student_name}** está sem paciente`),
      ]
      return '### Precisa de atenção\n' + (items.length ? items.join('\n') : '- Nada urgente agora.') + FOOT
    }
    case 'casos':
      return `### Pacientes fictícios\n- ${c.cases.ready} pronto(s) · ${c.cases.draft} rascunho(s) · ${c.cases.archived} arquivado(s)` +
        (c.cases.withoutScript.length ? `\n- Sem roteiro de comportamento (não entram na distribuição): ${c.cases.withoutScript.join(', ')}` : '') + FOOT
    case 'aluno': {
      const f = c.focus
      if (!f) return 'Abra o acompanhamento de um estudante para eu resumir a simulação dele.' + FOOT
      const avg = f.evolutions.length ? Math.round(f.evolutions.reduce((a, e) => a + e.adherence_pct, 0) / f.evolutions.length) : null
      const alertMonths = f.evolutions.filter((e) => e.alerts.some((a) => a.level === 'alert')).map((e) => e.month)
      const referred = f.consultations.filter((x) => x.referral).map((x) => x.month)
      const shortJust = f.consultations.filter((x) => (x.justification ?? '').trim().length < 40).length
      return [`### ${f.student} · ${f.patient}`, '**Registrado**',
        `- Mês ${f.month} de ${f.totalMonths} (${f.status === 'active' ? 'em andamento' : f.status === 'paused' ? 'pausada' : 'concluída'})`,
        `- Adesão média: ${avg != null ? `${avg}%` : '—'} · ${f.plans.length} versão(ões) do plano`,
        `- Alertas importantes nos meses: ${alertMonths.join(', ') || 'nenhum'} · encaminhamentos nos meses: ${referred.join(', ') || 'nenhum'}`,
        `- Consultas com justificativa curta (< 40 caracteres): ${shortJust} de ${f.consultations.length}`,
        ...(f.script ? [`- Barreiras do roteiro: ${f.script.barriers.map((b) => BARRIERS[b]?.label ?? b).join(', ') || 'nenhuma'}`] : []),
        '', '**Para a avaliação**', '- Compare as estratégias escolhidas com as barreiras do roteiro e veja se os ajustes do plano acompanharam a evolução.',
        f.evaluated ? '- Já existe uma avaliação registrada; você pode atualizá-la.' : '- Ainda não há avaliação registrada.',
      ].join('\n') + FOOT
    }
  }
  return null
}

export function quickAnswer(ctx: EvaContext, id: string): string | null {
  if (ctx.kind === 'student') return student(ctx, id)
  if (ctx.kind === 'teacher') return teacher(ctx, id)
  return null
}
