import { Fragment, type ReactNode } from 'react'

/** Markdown mínimo e seguro (sem HTML): títulos ###, listas, negrito, itálico e `código`. */
function inline(text: string): ReactNode[] {
  const out: ReactNode[] = []
  const re = /(\*\*[^*]+\*\*|_[^_]+_|\*[^*]+\*|`[^`]+`)/g
  let last = 0
  for (const m of text.matchAll(re)) {
    if (m.index! > last) out.push(text.slice(last, m.index))
    const t = m[0]
    if (t.startsWith('**')) out.push(<strong key={m.index}>{t.slice(2, -2)}</strong>)
    else if (t.startsWith('`')) out.push(<code key={m.index} className="rounded bg-lav-100 px-1 text-[0.9em]">{t.slice(1, -1)}</code>)
    else out.push(<em key={m.index} className="text-ink-soft">{t.slice(1, -1)}</em>)
    last = m.index! + t.length
  }
  if (last < text.length) out.push(text.slice(last))
  return out
}

export function Markdown({ text }: { text: string }) {
  const blocks: ReactNode[] = []
  let list: { ordered: boolean; items: string[] } | null = null
  const flush = () => {
    if (!list) return
    const L = list.ordered ? 'ol' : 'ul'
    blocks.push(<L key={blocks.length} className={list.ordered ? 'ml-4 list-decimal space-y-0.5' : 'ml-4 list-disc space-y-0.5'}>{list.items.map((i, k) => <li key={k}>{inline(i)}</li>)}</L>)
    list = null
  }
  for (const raw of text.split('\n')) {
    const line = raw.trimEnd()
    const ul = line.match(/^\s*[-•]\s+(.*)/), ol = line.match(/^\s*\d+[.)]\s+(.*)/)
    if (ul || ol) {
      const ordered = !!ol
      if (!list || list.ordered !== ordered) { flush(); list = { ordered, items: [] } }
      list.items.push((ul ?? ol)![1])
      continue
    }
    flush()
    if (!line.trim()) continue
    const h = line.match(/^#{1,4}\s+(.*)/)
    blocks.push(h ? <p key={blocks.length} className="font-display font-semibold text-ink">{inline(h[1])}</p> : <p key={blocks.length}>{inline(line)}</p>)
  }
  flush()
  return <div className="grid gap-1.5">{blocks.map((b, i) => <Fragment key={i}>{b}</Fragment>)}</div>
}
