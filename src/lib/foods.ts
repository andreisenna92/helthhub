import { sb } from './supabase'
import type { Food } from '../../supabase/functions/_shared/engine/types.ts'

export type FoodRow = Food & { category_id: number | null; source: string; vitamin_c_mg: number | null; cholesterol_mg: number | null }

let cache: Promise<{ foods: FoodRow[]; byId: Map<number, FoodRow>; categories: Map<number, string> }> | null = null

const num = (v: unknown) => (v == null ? null : Number(v))

/** Tabela completa (597 alimentos TACO) carregada uma vez: cálculo e busca acontecem no aparelho, sem esperar a rede. */
export function loadFoods() {
  if (!cache) {
    cache = (async () => {
      const [f, c] = await Promise.all([
        sb().from('foods').select('id,name,category_id,source,kcal,protein_g,carbs_g,fat_g,sat_fat_g,fiber_g,sodium_mg,calcium_mg,iron_mg,potassium_mg,vitamin_c_mg,cholesterol_mg').order('name').range(0, 4999),
        sb().from('food_categories').select('id,name'),
      ])
      if (f.error) { cache = null; throw new Error(f.error.message) }
      const foods = (f.data as FoodRow[]).map((x) => ({ ...x, kcal: num(x.kcal), protein_g: num(x.protein_g), carbs_g: num(x.carbs_g), fat_g: num(x.fat_g), sat_fat_g: num(x.sat_fat_g), fiber_g: num(x.fiber_g), sodium_mg: num(x.sodium_mg), calcium_mg: num(x.calcium_mg), iron_mg: num(x.iron_mg), potassium_mg: num(x.potassium_mg), vitamin_c_mg: num(x.vitamin_c_mg), cholesterol_mg: num(x.cholesterol_mg) }))
      return { foods, byId: new Map(foods.map((x) => [x.id, x])), categories: new Map((c.data ?? []).map((x: { id: number; name: string }) => [x.id, x.name])) }
    })()
  }
  return cache
}

export const norm = (s: string) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

export function searchFoods(foods: FoodRow[], q: string, limit = 8) {
  const terms = norm(q).split(/\s+/).filter(Boolean)
  if (!terms.length) return []
  return foods
    .map((f) => ({ f, n: norm(f.name) }))
    .filter(({ n }) => terms.every((t) => n.includes(t)))
    .sort((a, b) => (a.n.startsWith(terms[0]) ? 0 : 1) - (b.n.startsWith(terms[0]) ? 0 : 1) || a.n.length - b.n.length)
    .slice(0, limit)
    .map(({ f }) => f)
}
