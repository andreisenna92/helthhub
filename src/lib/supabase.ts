import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { readPublicEnv } from './env'

let client: SupabaseClient | null = null

/** Cliente do navegador: usa apenas a chave pública; quem decide o acesso é o RLS no banco. */
export function getSupabase(): SupabaseClient {
  if (client) return client
  const env = readPublicEnv(import.meta.env)
  if ('missing' in env) {
    throw new Error(`Configuração do Supabase ausente: ${env.missing.join(', ')}. Veja .env.example.`)
  }
  client = createClient(env.supabaseUrl, env.supabasePublishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
  return client
}
