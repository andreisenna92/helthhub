import { describe, expect, it } from 'vitest'
import { readPublicEnv } from './env'

const ok = { VITE_SUPABASE_URL: 'https://abcxyz.supabase.co', VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_123' }

describe('readPublicEnv', () => {
  it('aceita URL e chave publicável', () => {
    expect(readPublicEnv(ok)).toEqual({ supabaseUrl: ok.VITE_SUPABASE_URL, supabasePublishableKey: ok.VITE_SUPABASE_PUBLISHABLE_KEY })
  })

  it('lista o que está faltando', () => {
    expect(readPublicEnv({})).toEqual({ missing: ['VITE_SUPABASE_URL', 'VITE_SUPABASE_PUBLISHABLE_KEY'] })
  })

  it('recusa URL fora do Supabase', () => {
    expect(readPublicEnv({ ...ok, VITE_SUPABASE_URL: 'http://exemplo.com' })).toEqual({ missing: ['VITE_SUPABASE_URL (formato inválido)'] })
  })

  it('bloqueia chave secreta colocada por engano numa variável pública', () => {
    expect(() => readPublicEnv({ ...ok, VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_secret_abc' })).toThrow(/chave secreta/)
    expect(() => readPublicEnv({ ...ok, VITE_SUPABASE_PUBLISHABLE_KEY: 'eyJ...service_role...' })).toThrow(/chave secreta/)
  })
})
