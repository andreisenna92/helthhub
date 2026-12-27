/**
 * Biblioteca oficial da Eva. Todos os arquivos saem da arte de referência aprovada
 * (docs/eva/referencia-oficial.png). Para trocar por renders em alta resolução, substitua os
 * arquivos em public/eva mantendo os nomes — nenhum componente precisa mudar.
 */
export const EVA_ASSETS = {
  retrato: { src: '/eva/eva-retrato.webp', alt: 'Eva sorrindo, com a mão no queixo', pose: 'Retrato principal' },
  corpo: { src: '/eva/eva-corpo.webp', alt: 'Eva sentada de pernas cruzadas, de jaleco', pose: 'Corpo inteiro' },
  otimo: { src: '/eva/eva-otimo.webp', alt: 'Eva piscando e fazendo joinha', pose: 'Ótimo!' },
  hmm: { src: '/eva/eva-hmm.webp', alt: 'Eva pensativa, com a mão no queixo', pose: 'Hmm…' },
  conseguiu: { src: '/eva/eva-conseguiu.webp', alt: 'Eva comemorando com os punhos erguidos', pose: 'Conseguiu!' },
  evolucao: { src: '/eva/eva-evolucao.webp', alt: 'Eva segurando um tablet e apontando', pose: 'Aqui está sua evolução' },
  atencao: { src: '/eva/eva-atencao.webp', alt: 'Eva falando num megafone', pose: 'Atenção!' },
  acolhe: { src: '/eva/eva-acolhe.webp', alt: 'Eva de olhos fechados segurando um coração', pose: 'Você consegue!' },
} as const

export type EvaAsset = keyof typeof EVA_ASSETS

export type EvaState = 'idle' | 'greeting' | 'thinking' | 'explaining' | 'happy' | 'celebrating' | 'warning' | 'curious' | 'sad' | 'success'

/**
 * Cada estado combina uma expressão da biblioteca com uma animação própria.
 * A arte de referência tem 8 poses; estados próximos compartilham a pose e se diferenciam pela animação e pelo selo.
 */
export const EVA_STATES: Record<EvaState, { asset: EvaAsset; motion: string; label: string; use: string; badge?: string }> = {
  idle: { asset: 'retrato', motion: 'eva-breathe', label: 'Em espera', use: 'Botão flutuante e momentos neutros.' },
  greeting: { asset: 'otimo', motion: 'eva-wave', label: 'Cumprimento', use: 'Boas-vindas ao abrir o app ou a conversa.', badge: '👋' },
  thinking: { asset: 'hmm', motion: 'eva-think', label: 'Pensando', use: 'Enquanto processa uma pergunta.', badge: '…' },
  curious: { asset: 'hmm', motion: 'eva-tilt', label: 'Curiosa', use: 'Quando precisa de mais informação do usuário.', badge: '?' },
  explaining: { asset: 'evolucao', motion: 'eva-sway', label: 'Explicando', use: 'Ao apresentar dados, gráficos e resumos.' },
  happy: { asset: 'otimo', motion: 'eva-bounce', label: 'Feliz', use: 'Retorno positivo a uma ação simples.' },
  success: { asset: 'otimo', motion: 'eva-pop', label: 'Sucesso', use: 'Ação salva ou concluída.', badge: '✓' },
  celebrating: { asset: 'conseguiu', motion: 'eva-jump', label: 'Comemorando', use: 'Marcos: mês concluído com boa evolução, 12 meses finalizados.' },
  warning: { asset: 'atencao', motion: 'eva-nudge', label: 'Atenção', use: 'Alertas clínicos simulados e pendências importantes.', badge: '!' },
  sad: { asset: 'acolhe', motion: 'eva-soft', label: 'Acolhimento', use: 'Resultados difíceis: acolhe e incentiva sem culpar.' },
}
