import type { PlanMeal } from '../../supabase/functions/_shared/engine/types.ts'

// Rascunho do plano em edição, para a Eva analisar o que está na tela antes de salvar.
let draft: PlanMeal[] | null = null
export const setEvaDraft = (m: PlanMeal[] | null) => { draft = m }
export const getEvaDraft = () => draft
