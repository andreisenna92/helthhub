import { createClient, type SupabaseClient } from '@supabase/supabase-js'
import { readPublicEnv } from './env'

// Valores públicos do projeto (URL e chave publicável). Podem ficar no código: quem controla o acesso é o RLS.
// A chave de serviço NUNCA entra aqui — ela existe só nos segredos da Edge Function.
const PUBLIC_FALLBACK = {
  VITE_SUPABASE_URL: 'https://ohxediphcdjhfrvslbhs.supabase.co',
  VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_mtkRmeWIHbdUHHLu4QeD-w_TVCLlIPu',
}

let client: SupabaseClient | null = null

export function getSupabase(): SupabaseClient {
  if (client) return client
  const env = readPublicEnv({ ...PUBLIC_FALLBACK, ...stripEmpty(import.meta.env) })
  if ('missing' in env) throw new Error(`Configuração do Supabase ausente: ${env.missing.join(', ')}`)
  client = createClient(env.supabaseUrl, env.supabasePublishableKey, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
  })
  return client
}

function stripEmpty(src: Record<string, unknown>) {
  return Object.fromEntries(Object.entries(src).filter(([, v]) => typeof v === 'string' && v.trim() !== '')) as Record<string, string>
}

export const sb = () => getSupabase()
