import type { StudentData } from '../lib/student'
import type { EvaState } from './assets'

export type Tip = { state: EvaState; text: string }

/** Dicas contextuais por regras, a partir dos dados já carregados na tela. Não são respostas de IA. */
export function studentTip(route: string, d: StudentData | null): Tip | null {
  if (!d) return null
  if (!d.patient || !d.simulation) return { state: 'curious', text: 'Assim que o professor liberar um paciente para você, eu te ajudo a conhecê-lo.' }
  const sim = d.simulation, last = d.evolutions.at(-1)
  const draft = d.consultations.find((c) => c.month === sim.current_month && c.status === 'draft')
  if (sim.status === 'finished') return { state: 'celebrating', text: 'Você concluiu os 12 meses! Que tal revisar o relatório final?' }
  if (sim.status === 'paused') return { state: 'warning', text: 'O professor pausou a simulação. Dá para revisar tudo, mas não salvar agora.' }
  if (route.startsWith('/app/dieta')) return d.plans.length ? { state: 'explaining', text: 'Os alertas ao lado são regras de apoio. Se mudar o plano, registre o porquê na nova versão.' } : { state: 'greeting', text: 'Comece pelas necessidades estimadas no painel ao lado e monte as refeições com a TACO.' }
  if (route.startsWith('/app/consulta')) return last?.alerts.some((a) => a.level === 'alert') ? { state: 'warning', text: 'O último mês teve alerta importante. Avalie se é caso de encaminhamento.' } : { state: 'thinking', text: 'Releia o relato do paciente: as barreiras dele indicam quais estratégias escolher.' }
  if (route.startsWith('/app/evolucao')) return last ? { state: 'explaining', text: `Abra “Por que isso aconteceu?” no mês ${last.month} para ver as regras que explicam o resultado.` } : null
  if (route.startsWith('/app/paciente')) return { state: 'curious', text: 'Repare nas alergias, restrições e no recordatório: eles mudam o que cabe no plano.' }
  if (route === '/app') {
    if (!d.plans.length) return { state: 'greeting', text: `Vamos começar? Conheça ${d.patient.full_name.split(' ')[0]} e monte o primeiro plano alimentar.` }
    if (!draft) return { state: 'happy', text: `Hora da consulta do mês ${sim.current_month}. Estou aqui se precisar de um resumo.` }
    if (last && last.adherence_pct >= 70) return { state: 'success', text: 'A adesão do último mês foi boa. Continue observando os exames e o relato.' }
    if (last && last.adherence_pct < 40) return { state: 'sad', text: 'Mês difícil para o paciente. Você consegue: olhe as barreiras e ajuste a estratégia.' }
  }
  return null
}
