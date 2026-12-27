import { Link } from 'react-router-dom'
import { Bell, CheckCheck } from 'lucide-react'
import { sb } from '../../lib/supabase'
import { must, useLoad } from '../../lib/hooks'
import type { NotificationRow } from '../../lib/types'
import { Button, Card, Empty, ErrorNote, Loading, PageHeader, cx, useToast } from '../../ui'

export default function Notifications() {
  const toast = useToast()
  const { data, error, loading, reload, setData } = useLoad(async () => must(await sb().from('notifications').select('*').order('created_at', { ascending: false }).limit(100)) as NotificationRow[], [])
  async function markAll() {
    const ids = (data ?? []).filter((n) => !n.read_at).map((n) => n.id)
    if (!ids.length) return
    const now = new Date().toISOString()
    const { error } = await sb().from('notifications').update({ read_at: now }).in('id', ids)
    if (error) return toast(error.message, 'rose')
    setData((d) => d?.map((n) => ({ ...n, read_at: n.read_at ?? now })) ?? null)
  }
  async function markOne(n: NotificationRow) {
    if (n.read_at) return
    await sb().from('notifications').update({ read_at: new Date().toISOString() }).eq('id', n.id)
  }
  return (
    <>
      <PageHeader title="Notificações" actions={<Button variant="secondary" icon={<CheckCheck className="size-4" />} onClick={markAll} disabled={!data?.some((n) => !n.read_at)}>Marcar todas como lidas</Button>} />
      {loading ? <Loading /> : error ? <ErrorNote error={error} onRetry={reload} /> : !data!.length ? <Card><Empty icon={<Bell className="size-5" />} title="Nada por aqui">Avisos sobre pacientes, turmas e avaliações aparecem nesta lista.</Empty></Card> : (
        <Card>
          <ul className="divide-y divide-line">
            {data!.map((n) => {
              const inner = (
                <div className="flex gap-3 px-5 py-4">
                  <span className={cx('mt-1.5 size-2 shrink-0 rounded-full', n.read_at ? 'bg-transparent' : 'bg-plum-600')} aria-hidden />
                  <div className="min-w-0 flex-1">
                    <p className={cx('text-[0.92rem]', !n.read_at && 'font-semibold')}>{n.title}</p>
                    {n.body && <p className="mt-0.5 text-[0.86rem] text-ink-soft">{n.body}</p>}
                    <time className="mt-1 block text-[0.76rem] text-ink-faint">{new Date(n.created_at).toLocaleString('pt-BR')}</time>
                  </div>
                </div>
              )
              return <li key={n.id} className="hover:bg-lav-50/60">{n.link ? <Link to={n.link} onClick={() => markOne(n)}>{inner}</Link> : <button className="w-full text-left" onClick={() => { markOne(n); reload() }}>{inner}</button>}</li>
            })}
          </ul>
        </Card>
      )}
    </>
  )
}
