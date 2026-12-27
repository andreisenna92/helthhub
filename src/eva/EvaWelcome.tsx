import { MessageCircle } from 'lucide-react'
import { EvaAssistant } from './EvaAssistant'
import { useEva } from './useEva'
import type { EvaState } from './assets'

/** Boas-vindas da Eva nas telas iniciais: mensagem por regras, a partir dos dados da tela. */
export function EvaWelcome({ title, text, state = 'greeting' }: { title: string; text: string; state?: EvaState }) {
  const eva = useEva()
  return (
    <div className="rise mb-6 flex items-center gap-4 rounded-lg border border-plum-200 bg-lav-50 p-4 pr-5">
      <EvaAssistant state={state} size={64} />
      <div className="min-w-0 flex-1">
        <p className="font-display font-semibold text-plum-950">{title}</p>
        <p className="mt-0.5 text-[0.9rem] text-ink-soft">{text}</p>
      </div>
      {eva && <button onClick={() => eva.setOpen(true)} className="hidden shrink-0 items-center gap-1.5 rounded-md bg-white px-3 py-2 text-sm font-semibold text-plum-800 ring-1 ring-plum-200 hover:bg-lav-100 sm:inline-flex"><MessageCircle className="size-4" />Falar com a Eva</button>}
    </div>
  )
}
