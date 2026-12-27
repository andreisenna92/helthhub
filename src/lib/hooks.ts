import { useCallback, useEffect, useRef, useState } from 'react'

/** Carrega dados assíncronos com estado de carregamento/erro e recarga manual. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[]) {
  const [data, setData] = useState<T | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)
  const fnRef = useRef(fn)
  fnRef.current = fn
  const run = useCallback(async () => {
    setLoading(true); setError(null)
    try { setData(await fnRef.current()) } catch (e) { setError(errMsg(e)) } finally { setLoading(false) }
  }, [])
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => { run() }, deps)
  return { data, error, loading, reload: run, setData }
}

export function errMsg(e: unknown): string {
  if (!e) return 'Erro desconhecido'
  if (typeof e === 'string') return e
  if (e instanceof Error) return friendly(e.message)
  const m = (e as { message?: string }).message
  return m ? friendly(m) : 'Erro desconhecido'
}

function friendly(m: string) {
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou senha incorretos.'
  if (/Email not confirmed/i.test(m)) return 'Confirme seu e-mail pelo link enviado antes de entrar.'
  if (/User already registered/i.test(m)) return 'Já existe uma conta com esse e-mail. Entre com sua senha.'
  if (/Password should be/i.test(m)) return 'A senha precisa ter pelo menos 8 caracteres.'
  if (/row-level security/i.test(m)) return 'Você não tem permissão para essa ação.'
  if (/email rate limit/i.test(m)) return 'O limite de e-mails de confirmação do servidor foi atingido. Tente de novo mais tarde ou avise o responsável pela plataforma.'
  if (/rate limit/i.test(m)) return 'Muitas tentativas seguidas. Aguarde alguns minutos.'
  if (/Failed to fetch/i.test(m)) return 'Sem conexão com o servidor. Verifique sua internet.'
  return m
}

/** Garante resultado do Supabase ou lança o erro. */
export function must<T>(r: { data: T | null; error: { message: string } | null }): T {
  if (r.error) throw new Error(r.error.message)
  return r.data as T
}
