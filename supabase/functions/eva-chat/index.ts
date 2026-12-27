// Edge Function da Eva.
// - Identifica o usuário pelo token e o perfil pelo banco.
// - Monta o contexto com o cliente do PRÓPRIO usuário (RLS decide o que a Eva enxerga).
// - Atalhos ("quick") respondem por regras, sem IA, e dizem isso.
// - Perguntas livres só vão para um provedor de IA se ele estiver configurado nos segredos; caso contrário, a Eva avisa.
// - Histórico gravado com a chave de serviço, apenas aqui no servidor.
import { createClient } from 'npm:@supabase/supabase-js@2'
import { buildContext, detectRole } from '../_shared/eva/context.ts'
import { QUICK, quickAnswer } from '../_shared/eva/guide.ts'
import { contextBlock, systemPrompt } from '../_shared/eva/prompt.ts'
import { getProvider, type ChatTurn } from '../_shared/eva/provider.ts'
import type { PlanMeal } from '../_shared/engine/types.ts'

const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })
const MAX_PER_HOUR = 40

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json({ error: 'Método não permitido' }, 405)

  const url = Deno.env.get('SUPABASE_URL')!
  const userDb = createClient(url, Deno.env.get('SUPABASE_ANON_KEY')!, { global: { headers: { Authorization: req.headers.get('Authorization') ?? '' } } })
  const { data: u } = await userDb.auth.getUser()
  if (!u.user) return json({ error: 'Sessão inválida. Entre novamente.' }, 401)
  const uid = u.user.id
  const admin = createClient(url, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, { auth: { persistSession: false } })
  const provider = getProvider((k) => Deno.env.get(k))

  let body: { action?: string; message?: string; intent?: string; route?: string; draft?: PlanMeal[] }
  try { body = await req.json() } catch { return json({ error: 'Requisição inválida' }, 400) }
  const route = typeof body.route === 'string' ? body.route.slice(0, 200) : '/app'
  const role = await detectRole(userDb, uid)

  if (body.action === 'status') {
    return json({ role, ai: provider ? { configured: true, provider: provider.name, model: provider.model } : { configured: false }, quick: QUICK[role] })
  }

  // limite de uso por hora
  const since = new Date(Date.now() - 3600_000).toISOString()
  const { count } = await admin.from('eva_messages').select('id', { count: 'exact', head: true }).eq('user_id', uid).eq('role', 'user').gte('created_at', since)
  if ((count ?? 0) >= MAX_PER_HOUR) return json({ error: 'Você atingiu o limite de mensagens desta hora. Tente novamente mais tarde.' }, 429)

  const draft = Array.isArray(body.draft) ? body.draft.slice(0, 12).map((m) => ({ name: String(m.name ?? '').slice(0, 60), items: (m.items ?? []).slice(0, 40).map((i) => ({ food_id: Number(i.food_id), grams: Math.max(0, Math.min(3000, Number(i.grams) || 0)) })) })) : undefined

  const save = async (r: 'user' | 'assistant', content: string, mode: 'ai' | 'guide' | 'notice') => {
    const { data } = await admin.from('eva_messages').insert({ user_id: uid, role: r, content: content.slice(0, 8000), mode, route }).select('id,role,content,mode,route,created_at').single()
    return data
  }

  if (body.action === 'quick') {
    const intent = QUICK[role].find((q) => q.id === body.intent)
    if (!intent) return json({ error: 'Atalho desconhecido' }, 400)
    const ctx = await buildContext(userDb, uid, role, route, draft)
    const answer = quickAnswer(ctx, intent.id) ?? 'Não encontrei dados para esse atalho nesta tela.'
    const q = await save('user', intent.label, 'guide')
    const a = await save('assistant', answer, 'guide')
    return json({ messages: [q, a] })
  }

  if (body.action === 'send') {
    const text = String(body.message ?? '').trim().slice(0, 2000)
    if (!text) return json({ error: 'Mensagem vazia' }, 400)
    const q = await save('user', text, provider ? 'ai' : 'notice')
    if (!provider) {
      const a = await save('assistant', 'A conversa livre com inteligência artificial **ainda não está ativada** no Clinova, então não vou inventar uma resposta.\n\nEnquanto isso, use os **atalhos** abaixo: eles resumem os dados registrados por regras, sem IA.\n\n_Administradores: configure o provedor nos segredos da função `eva-chat` (veja docs/eva/integracao-ia.md)._', 'notice')
      return json({ messages: [q, a], ai: false })
    }
    try {
      const ctx = await buildContext(userDb, uid, role, route, draft)
      const { data: hist } = await admin.from('eva_messages').select('role,content,mode').eq('user_id', uid).in('mode', ['ai']).order('created_at', { ascending: false }).limit(13)
      const turns: ChatTurn[] = (hist ?? []).reverse().map((m) => ({ role: m.role as 'user' | 'assistant', content: m.content }))
      while (turns.length && turns[0].role !== 'user') turns.shift()
      const merged: ChatTurn[] = []
      for (const t of turns) { if (merged.at(-1)?.role === t.role) merged.at(-1)!.content += `\n\n${t.content}`; else merged.push({ ...t }) }
      const reply = await provider.complete(`${systemPrompt(role)}\n\n${contextBlock(ctx)}`, merged)
      const a = await save('assistant', reply || 'Não consegui formular uma resposta agora.', 'ai')
      return json({ messages: [q, a], ai: true })
    } catch (e) {
      const a = await save('assistant', `Não consegui falar com o provedor de IA agora (${e instanceof Error ? e.message : 'erro'}). Tente de novo em instantes ou use os atalhos.`, 'notice')
      return json({ messages: [q, a], ai: false })
    }
  }

  return json({ error: 'Ação desconhecida' }, 400)
})
