import { useEffect, useRef, useState, type FormEvent } from 'react'
import { useLocation } from 'react-router-dom'
import { Minus, Send, Trash2, X } from 'lucide-react'
import { useAuth } from '../lib/auth'
import { EvaAssistant } from './EvaAssistant'
import { Markdown } from './Markdown'
import { useEva } from './useEva'
import type { Tip } from './tips'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

export function EvaWidget({ tip }: { tip?: Tip | null }) {
  const eva = useEva()
  const loc = useLocation()
  const { profile } = useAuth()
  const [text, setText] = useState('')
  const [bubble, setBubble] = useState<Tip | null>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLTextAreaElement>(null)

  // dica contextual: uma vez por tela em cada sessão, some sozinha
  useEffect(() => {
    if (!tip || eva?.open) return
    const key = `eva-tip:${loc.pathname}`
    try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1') } catch { /* armazenamento indisponível */ }
    const show = window.setTimeout(() => setBubble(tip), 900)
    const hide = window.setTimeout(() => setBubble(null), 10000)
    return () => { window.clearTimeout(show); window.clearTimeout(hide) }
  }, [loc.pathname, tip?.text]) // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (eva?.reaction) setBubble(eva.reaction) }, [eva?.reaction])
  useEffect(() => { listRef.current?.scrollTo({ top: listRef.current.scrollHeight, behavior: 'smooth' }) }, [eva?.messages.length, eva?.busy])
  useEffect(() => {
    if (!eva?.open) return
    inputRef.current?.focus()
    const esc = (e: KeyboardEvent) => { if (e.key === 'Escape') eva.setOpen(false) }
    window.addEventListener('keydown', esc)
    return () => window.removeEventListener('keydown', esc)
  }, [eva?.open]) // eslint-disable-line react-hooks/exhaustive-deps

  if (!eva) return null
  const aiOn = !!eva.status?.ai.configured
  const quick = (eva.status?.quick ?? []).filter((q) => q.id !== 'aluno' || loc.pathname.startsWith('/app/acompanhamento/'))
  const first = profile?.full_name.split(' ')[0]
  const headState = eva.busy ? 'thinking' : eva.error ? 'sad' : eva.messages.length ? 'idle' : 'greeting'

  function submit(e?: FormEvent) {
    e?.preventDefault()
    const t = text.trim()
    if (!t || eva!.busy) return
    setText(''); eva!.send(t)
  }

  return (
    <div className="no-print">
      {!eva.open && (
        <div className="fixed right-4 bottom-[calc(5.5rem+env(safe-area-inset-bottom))] z-40 flex items-end gap-2 lg:right-6 lg:bottom-6">
          {bubble && (
            <div className="eva-float-in relative mb-2 max-w-[17rem] rounded-lg rounded-br-sm border border-line bg-white px-4 py-3 text-[0.86rem] shadow-[var(--shadow-lift)]" role="status">
              <button className="absolute top-1.5 right-1.5 rounded p-0.5 text-ink-faint hover:text-ink" onClick={() => setBubble(null)} aria-label="Fechar dica"><X className="size-3.5" /></button>
              <p className="pr-4"><span className="font-semibold text-plum-800">Eva: </span>{bubble.text}</p>
              <button className="mt-1.5 text-[0.8rem] font-semibold text-plum-700" onClick={() => { setBubble(null); eva.setOpen(true) }}>Conversar</button>
            </div>
          )}
          <button onClick={() => { setBubble(null); eva.setOpen(true) }} aria-label="Abrir conversa com a Eva, assistente do Clinova"
            className="group relative rounded-full bg-white p-1 shadow-[var(--shadow-lift)] ring-1 ring-plum-200 transition-transform hover:scale-105 active:scale-95">
            <EvaAssistant state={bubble?.state ?? 'idle'} size={56} showBadge={false} />
            {bubble && <span className="absolute top-0.5 right-0.5 size-3 rounded-full border-2 border-white bg-plum-600" aria-hidden />}
          </button>
        </div>
      )}

      {eva.open && (
        <section role="dialog" aria-label="Conversa com a Eva" className="eva-float-in fixed inset-0 z-50 flex flex-col bg-surface lg:inset-auto lg:right-6 lg:bottom-6 lg:h-[min(660px,calc(100dvh-3rem))] lg:w-[400px] lg:overflow-hidden lg:rounded-xl lg:border lg:border-line lg:shadow-[var(--shadow-lift)]">
          <header className="flex items-center gap-3 bg-plum-950 px-4 pt-[calc(0.75rem+env(safe-area-inset-top))] pb-3 text-white">
            <EvaAssistant state={headState} size={44} />
            <div className="min-w-0 flex-1">
              <p className="font-display font-semibold leading-tight">Eva</p>
              <p className="flex items-center gap-1.5 text-[0.74rem] text-plum-200">
                <span className={cx('size-2 rounded-full', aiOn ? 'bg-[#9EE0C3]' : 'bg-amber-600')} />
                {eva.statusError ? 'Indisponível agora' : aiOn ? 'Online' : 'Modo guia · IA ainda não configurada'}
              </p>
            </div>
            {eva.messages.length > 0 && <button onClick={() => { if (confirm('Apagar todo o seu histórico de conversa com a Eva?')) eva.clear() }} className="rounded-md p-2 text-plum-200 hover:bg-white/10 hover:text-white" aria-label="Apagar histórico"><Trash2 className="size-4" /></button>}
            <button onClick={() => eva.setOpen(false)} className="rounded-md p-2 text-plum-200 hover:bg-white/10 hover:text-white" aria-label="Minimizar conversa"><Minus className="size-5" /></button>
          </header>

          <div ref={listRef} className="flex-1 overflow-y-auto px-4 py-4" aria-live="polite">
            {eva.loading ? <p className="py-8 text-center text-sm text-ink-soft">Carregando conversa…</p> : (
              <div className="grid gap-3">
                <Bot>
                  <p>Oi{first ? `, ${first}` : ''}! Eu sou a Eva. {eva.status?.role === 'teacher' ? 'Posso resumir suas turmas, apontar quem precisa de atenção e apoiar a avaliação.' : 'Posso resumir os dados do seu paciente, revisar o plano e lembrar o que falta em cada mês.'}</p>
                  {!aiOn && <p className="mt-1.5 text-[0.8rem] text-ink-soft">A conversa livre com IA ainda não foi ativada. Os atalhos abaixo funcionam por regras, usando só o que está registrado.</p>}
                </Bot>
                {eva.messages.map((m) => m.role === 'user'
                  ? <div key={m.id} className="ml-auto max-w-[85%] rounded-lg rounded-br-sm bg-plum-700 px-3.5 py-2 text-[0.9rem] text-white whitespace-pre-line">{m.content}</div>
                  : <Bot key={m.id} mode={m.mode}><Markdown text={m.content} /></Bot>)}
                {eva.busy && (
                  <div className="flex items-center gap-2 text-[0.84rem] text-ink-soft"><EvaAssistant state="thinking" size={28} showBadge={false} />Eva está analisando os dados<span className="inline-flex gap-0.5"><Dot d={0} /><Dot d={150} /><Dot d={300} /></span></div>
                )}
                {eva.error && <p className="rounded-md bg-rose-50 px-3 py-2 text-[0.84rem] text-rose-600">{eva.error}</p>}
              </div>
            )}
          </div>

          {quick.length > 0 && (
            <div className="flex gap-1.5 overflow-x-auto border-t border-line bg-white px-3 py-2">
              {quick.map((q) => <button key={q.id} disabled={eva.busy} onClick={() => eva.quick(q.id)} className="shrink-0 rounded-full bg-lav-100 px-3 py-1.5 text-[0.8rem] font-medium text-plum-800 hover:bg-plum-200 disabled:opacity-50">{q.label}</button>)}
            </div>
          )}
          <form onSubmit={submit} className="flex items-end gap-2 border-t border-line bg-white px-3 pt-2 pb-[calc(0.5rem+env(safe-area-inset-bottom))]">
            <textarea ref={inputRef} rows={1} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000}
              onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submit() } }}
              placeholder={aiOn ? 'Pergunte à Eva…' : 'Mensagem (IA ainda não ativada)'} aria-label="Mensagem para a Eva"
              className="max-h-32 min-h-10 flex-1 resize-none rounded-md border border-line-strong px-3 py-2 text-[0.9rem] focus:border-plum-600 focus:outline-none" />
            <button type="submit" disabled={!text.trim() || eva.busy} className="grid size-10 place-items-center rounded-md bg-plum-700 text-white disabled:opacity-40" aria-label="Enviar"><Send className="size-4" /></button>
          </form>
          <p className="bg-white px-4 pb-2 text-center text-[0.68rem] text-ink-faint">A Eva apoia o estudo e não substitui o professor nem o julgamento profissional. Pacientes fictícios.</p>
        </section>
      )}
    </div>
  )
}

function Bot({ children, mode }: { children: React.ReactNode; mode?: 'ai' | 'guide' | 'notice' }) {
  return (
    <div className="flex max-w-[92%] gap-2">
      <EvaAssistant state="idle" size={28} animated={false} showBadge={false} className="mt-0.5" />
      <div className="min-w-0 rounded-lg rounded-tl-sm border border-line bg-white px-3.5 py-2.5 text-[0.88rem] leading-relaxed">
        {mode === 'guide' && <p className="mb-1 text-[0.68rem] font-semibold tracking-wide text-leaf-600">RESUMO POR REGRAS</p>}
        {mode === 'ai' && <p className="mb-1 text-[0.68rem] font-semibold tracking-wide text-plum-700">RESPOSTA DE IA · CONFIRA COM O PROFESSOR</p>}
        {children}
      </div>
    </div>
  )
}
const Dot = ({ d }: { d: number }) => <span className="size-1 animate-bounce rounded-full bg-plum-600" style={{ animationDelay: `${d}ms` }} />
