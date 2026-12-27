/** Critérios de avaliação do raciocínio clínico (notas de 0 a 10 por critério). */
export const RUBRIC = [
  { id: 'assessment', label: 'Avaliação e interpretação dos dados', hint: 'Usou anamnese, antropometria e exames para identificar problemas.' },
  { id: 'plan', label: 'Adequação do plano alimentar', hint: 'Energia, macronutrientes e escolhas coerentes com o caso.' },
  { id: 'strategies', label: 'Estratégias frente às barreiras', hint: 'Reconheceu barreiras e escolheu estratégias adequadas.' },
  { id: 'adjustments', label: 'Ajustes ao longo do acompanhamento', hint: 'Revisou o plano diante da evolução e dos eventos.' },
  { id: 'safety', label: 'Segurança e encaminhamentos', hint: 'Agiu dentro da competência e encaminhou quando necessário.' },
  { id: 'justification', label: 'Clareza das justificativas', hint: 'Explicou o raciocínio de cada decisão.' },
] as const
