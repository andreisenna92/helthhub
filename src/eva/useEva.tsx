import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { useLocation } from 'react-router-dom'
import { sb } from '../lib/supabase'
import { useAuth } from '../lib/auth'
import { errMsg } from '../lib/hooks'
import { getEvaDraft } from './store'
import type { EvaState } from './assets'

export type EvaMessage = { id: string; role: 'user' | 'assistant'; content: string; mode: 'ai' | 'guide' | 'notice'; route: string | null; created_at: string }
type Status = { role: 'student' | 'teacher' | 'patient'; ai: { configured: boolean; provider?: string; model?: string }; quick: { id: string; label: string }[] }
type Reaction = { state: EvaState; text: string } | null

type Ctx = {
  open: boolean; setOpen: (v: boolean) => void
  status: Status | null; statusError: string | null
  messages: EvaMessage[]; loading: boolean; busy: boolean; error: string | null
  send: (text: string) => Promise<void>; quick: (id: string) => Promise<void>; clear: () => Promise<void>
  reaction: Reaction; react: (state: EvaState, text: string) => void
}
const EvaCtx = createContext<Ctx | null>(null)

async function call(body: Record<string, unknown>) {
  const { data, error } = await sb().functions.invoke('eva-chat', { body })
  if (error) {
    let msg = error.message
    try { msg = (await (error as { context?: Response }).context?.json())?.error ?? msg } catch { /* mantém */ }
    throw new Error(msg)
  }
  return data
}

export function EvaProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth()
  const loc = useLocation()
  const [open, setOpen] = useState(false)
  const [status, setStatus] = useState<Status | null>(null)
  const [statusError, setStatusError] = useState<string | null>(null)
  const [messages, setMessages] = useState<EvaMessage[]>([])
  const [loading, setLoading] = useState(false)
  const [loaded, setLoaded] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [reaction, setReaction] = useState<Reaction>(null)

  useEffect(() => {
    if (!session) return
    call({ action: 'status', route: loc.pathname }).then(setStatus).catch((e) => setStatusError(errMsg(e)))
  }, [session]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open || loaded || !session) return
    setLoading(true)
    sb().from('eva_messages').select('id,role,content,mode,route,created_at').order('created_at', { ascending: false }).limit(40)
      .then(({ data, error }) => {
        if (error) setError(errMsg(error)); else setMessages(((data ?? []) as EvaMessage[]).reverse())
        setLoaded(true); setLoading(false)
      })
  }, [open, loaded, session])

  const run = useCallback(async (body: Record<string, unknown>, optimistic?: string) => {
    setBusy(true); setError(null)
    const temp = optimistic ? { id: `tmp-${Date.now()}`, role: 'user' as const, content: optimistic, mode: 'ai' as const, route: loc.pathname, created_at: new Date().toISOString() } : null
    if (temp) setMessages((m) => [...m, temp])
    try {
      const draft = loc.pathname.startsWith('/app/dieta') ? getEvaDraft() : null
      const res = await call({ ...body, route: loc.pathname, ...(draft ? { draft } : {}) })
      setMessages((m) => [...m.filter((x) => x.id !== temp?.id), ...((res?.messages ?? []).filter(Boolean) as EvaMessage[])])
    } catch (e) {
      setError(errMsg(e))
      if (temp) setMessages((m) => m.filter((x) => x.id !== temp.id))
    } finally { setBusy(false) }
  }, [loc.pathname])

  const value: Ctx = {
    open, setOpen, status, statusError, messages, loading, busy, error, reaction,
    send: (text) => run({ action: 'send', message: text }, text),
    quick: (id) => run({ action: 'quick', intent: id }),
    clear: async () => {
      const { error } = await sb().from('eva_messages').delete().not('id', 'is', null)
      if (error) setError(errMsg(error)); else setMessages([])
    },
    react: (state, text) => { setReaction({ state, text }); window.setTimeout(() => setReaction(null), 9000) },
  }
  return <EvaCtx.Provider value={value}>{children}</EvaCtx.Provider>
}

export function useEva() {
  return useContext(EvaCtx)
}
