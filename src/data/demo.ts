// DADOS DE DEMONSTRAÇÃO — pessoas, números e valores nutricionais fictícios ou aproximados.
// Na implementação real, tudo aqui vem do Supabase; a base de alimentos oficial (TACO) entra na etapa 8.

export type Food = { id: string; name: string; kcal: number; p: number; c: number; g: number; portion: { label: string; plural: string; grams: number } }

export const foods: Food[] = [
  { id: 'arroz', name: 'Arroz branco cozido', kcal: 128, p: 2.5, c: 28.1, g: 0.2, portion: { label: 'colher de sopa', plural: 'colheres de sopa', grams: 25 } },
  { id: 'feijao', name: 'Feijão carioca cozido', kcal: 76, p: 4.8, c: 13.6, g: 0.5, portion: { label: 'concha', plural: 'conchas', grams: 86 } },
  { id: 'frango', name: 'Peito de frango grelhado', kcal: 159, p: 32, c: 0, g: 2.5, portion: { label: 'filé médio', plural: 'filés médios', grams: 100 } },
  { id: 'ovo', name: 'Ovo cozido', kcal: 146, p: 13.3, c: 0.6, g: 9.5, portion: { label: 'unidade', plural: 'unidades', grams: 50 } },
  { id: 'pao', name: 'Pão francês', kcal: 300, p: 8, c: 58.6, g: 3.1, portion: { label: 'unidade', plural: 'unidades', grams: 50 } },
  { id: 'banana', name: 'Banana prata', kcal: 98, p: 1.3, c: 26, g: 0.1, portion: { label: 'unidade', plural: 'unidades', grams: 55 } },
  { id: 'aveia', name: 'Aveia em flocos', kcal: 394, p: 13.9, c: 66.6, g: 8.5, portion: { label: 'colher de sopa', plural: 'colheres de sopa', grams: 15 } },
  { id: 'iogurte', name: 'Iogurte natural', kcal: 51, p: 4.1, c: 1.9, g: 3, portion: { label: 'pote', plural: 'potes', grams: 170 } },
  { id: 'brocolis', name: 'Brócolis cozido', kcal: 25, p: 2.1, c: 4.4, g: 0.5, portion: { label: 'xícara', plural: 'xícaras', grams: 60 } },
  { id: 'azeite', name: 'Azeite de oliva', kcal: 884, p: 0, c: 0, g: 100, portion: { label: 'colher de chá', plural: 'colheres de chá', grams: 4 } },
  { id: 'mamao', name: 'Mamão papaia', kcal: 40, p: 0.5, c: 10.4, g: 0.1, portion: { label: 'fatia', plural: 'fatias', grams: 100 } },
  { id: 'batata', name: 'Batata-doce cozida', kcal: 77, p: 0.6, c: 18.4, g: 0.1, portion: { label: 'colher de sopa', plural: 'colheres de sopa', grams: 42 } },
  { id: 'queijo', name: 'Queijo minas frescal', kcal: 264, p: 17.4, c: 3.2, g: 20.2, portion: { label: 'fatia', plural: 'fatias', grams: 30 } },
]

export type PlanItem = { foodId: string; qty: number; subs?: string[] }
export type Meal = { id: string; name: string; time: string; items: PlanItem[]; note?: string }

export const initialPlan: Meal[] = [
  { id: 'cafe', name: 'Café da manhã', time: '07:30', items: [{ foodId: 'pao', qty: 1, subs: ['aveia'] }, { foodId: 'ovo', qty: 2 }, { foodId: 'mamao', qty: 1 }], note: 'Pode trocar o pão por 3 colheres de aveia.' },
  { id: 'almoco', name: 'Almoço', time: '12:30', items: [{ foodId: 'arroz', qty: 4 }, { foodId: 'feijao', qty: 1 }, { foodId: 'frango', qty: 1 }, { foodId: 'brocolis', qty: 1 }, { foodId: 'azeite', qty: 1 }] },
  { id: 'lanche', name: 'Lanche', time: '16:00', items: [{ foodId: 'iogurte', qty: 1 }, { foodId: 'banana', qty: 1 }] },
  { id: 'jantar', name: 'Jantar', time: '19:30', items: [{ foodId: 'batata', qty: 3 }, { foodId: 'frango', qty: 1 }, { foodId: 'brocolis', qty: 1 }] },
  { id: 'ceia', name: 'Ceia', time: '22:00', items: [{ foodId: 'queijo', qty: 1 }] },
]

export const weightSeries = [
  { d: '08/set', kg: 82.4 }, { d: '22/set', kg: 81.9 }, { d: '06/out', kg: 81.1 }, { d: '20/out', kg: 80.6 },
  { d: '03/nov', kg: 80.2 }, { d: '17/nov', kg: 79.5 }, { d: '01/dez', kg: 79.1 }, { d: '08/dez', kg: 78.8 },
]

export const patients = [
  { id: 'marina', name: 'Marina Albuquerque', age: 34, goal: 'Emagrecimento', lastLog: 'hoje', adherence: 86, next: 'qui, 11/12 · 09:00', flag: null as string | null },
  { id: 'rafael', name: 'Rafael Toledo', age: 41, goal: 'Ganho de massa', lastLog: 'há 6 dias', adherence: 48, next: 'sem retorno marcado', flag: 'Sem registros há 6 dias' },
  { id: 'luiza', name: 'Luíza Fontes', age: 27, goal: 'Reeducação alimentar', lastLog: 'ontem', adherence: 73, next: 'ter, 16/12 · 14:30', flag: null },
  { id: 'carlos', name: 'Carlos Menezes', age: 58, goal: 'Saúde e qualidade de vida', lastLog: 'há 2 dias', adherence: 64, next: 'retorno vencido em 02/12', flag: 'Retorno vencido' },
  { id: 'beatriz', name: 'Beatriz Lins', age: 31, goal: 'Manutenção de peso', lastLog: 'hoje', adherence: 91, next: 'seg, 15/12 · 18:00', flag: null },
]

export const todayAppointments = [
  { time: '09:00', name: 'Luíza Fontes', kind: 'Retorno', unit: 'Online' },
  { time: '10:30', name: 'Paciente nova · Júlia Prado', kind: 'Primeira consulta', unit: 'Online' },
  { time: '14:00', name: 'Beatriz Lins', kind: 'Retorno', unit: 'Online' },
  { time: '16:30', name: 'Marina Albuquerque', kind: 'Retorno', unit: 'Online' },
]

export const plans = [
  { code: 'starter', name: 'Starter', price: 59.9, who: 'Para começar o consultório', pros: 1, patients: 50, features: ['Agenda e cadastro de pacientes', 'Prontuário e planos alimentares', 'App gratuito para os pacientes'] },
  { code: 'professional', name: 'Professional', price: 99.9, who: 'Para quem acompanha de perto', pros: 1, patients: 200, features: ['Tudo do Starter', 'Modelos de dieta próprios', 'Relatórios avançados', 'Acompanhamento ampliado'] },
  { code: 'clinic', name: 'Clinic', price: 299.9, who: 'Para clínicas com equipe', pros: 5, patients: 500, features: ['Tudo do Professional', 'Gestão de equipe e recepção', 'Agenda compartilhada', 'Painel administrativo'] },
  { code: 'enterprise', name: 'Enterprise', price: null as number | null, who: 'Para redes com várias unidades', pros: null as number | null, patients: null as number | null, features: ['Múltiplas unidades', 'Analytics avançado', 'Suporte prioritário', 'Contrato sob medida'] },
]

export const mrrSeries = [
  { m: 'jul', mrr: 18.2 }, { m: 'ago', mrr: 21.7 }, { m: 'set', mrr: 25.9 }, { m: 'out', mrr: 30.4 }, { m: 'nov', mrr: 34.8 }, { m: 'dez', mrr: 38.1 },
]

export const revenueByPlan = [
  { plan: 'Starter', mrr: 9.6 }, { plan: 'Professional', mrr: 14.3 }, { plan: 'Clinic', mrr: 10.8 }, { plan: 'Enterprise', mrr: 3.4 },
]
