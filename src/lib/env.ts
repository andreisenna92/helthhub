// Só variáveis públicas (prefixo VITE_) chegam ao navegador.
// Chaves de serviço, de pagamento e de IA nunca entram aqui: ficam nos segredos das Edge Functions.

export type PublicEnv = { supabaseUrl: string; supabasePublishableKey: string }

export function readPublicEnv(source: Record<string, string | undefined>): PublicEnv | { missing: string[] } {
  const supabaseUrl = source.VITE_SUPABASE_URL?.trim()
  const supabasePublishableKey = source.VITE_SUPABASE_PUBLISHABLE_KEY?.trim()
  const missing = [
    !supabaseUrl && 'VITE_SUPABASE_URL',
    !supabasePublishableKey && 'VITE_SUPABASE_PUBLISHABLE_KEY',
  ].filter(Boolean) as string[]
  if (missing.length) return { missing }
  if (!/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(supabaseUrl!)) return { missing: ['VITE_SUPABASE_URL (formato inválido)'] }
  if (/service_role|sb_secret_/.test(supabasePublishableKey!)) {
    throw new Error('Uma chave secreta do Supabase foi colocada numa variável pública. Remova-a da Vercel imediatamente.')
  }
  return { supabaseUrl: supabaseUrl!, supabasePublishableKey: supabasePublishableKey! }
}
