import { useEffect, useState } from 'react'
import type { Avatar as AvatarData } from '../lib/types'
import { sb } from '../lib/supabase'

export const SKIN_TONES = ['#F6D7C3', '#E9B98F', '#C98E62', '#A56B43', '#7A4A2C', '#4E2E1C']
export const HAIR_COLORS = ['#1F1A17', '#4A3020', '#8A5A33', '#C9A26A', '#B9B4AE', '#7A3B2E']
export const TOP_COLORS = ['#4B32B4', '#3B7DD8', '#1F9D6B', '#C98A12', '#5A5868', '#C8433A']
export const BG_COLORS = ['#EEEAFB', '#EAF2FC', '#E6F5EE', '#FBF3E0', '#F1F0F5']
export const HAIR_STYLES: { id: NonNullable<AvatarData['hair']>; label: string }[] = [
  { id: 'short', label: 'Curto' }, { id: 'long', label: 'Longo' }, { id: 'curly', label: 'Cacheado' },
  { id: 'bun', label: 'Preso' }, { id: 'covered', label: 'Coberto (lenço)' }, { id: 'none', label: 'Sem cabelo' },
]

/** Retrato ilustrado e neutro: não representa diagnóstico, corpo ou características clínicas. */
export function AvatarArt({ a, size = 96, label }: { a: AvatarData; size?: number; label?: string }) {
  const skin = a.skin ?? SKIN_TONES[2]
  const hair = a.hairColor ?? HAIR_COLORS[1]
  const top = a.top ?? TOP_COLORS[0]
  const bg = a.bg ?? BG_COLORS[0]
  const style = a.hair ?? 'short'
  return (
    <svg width={size} height={size} viewBox="0 0 100 100" role="img" aria-label={label ?? 'Retrato ilustrado do paciente fictício'} className="shrink-0 rounded-full">
      <rect width="100" height="100" fill={bg} />
      {style === 'long' && <path d="M27 44c0-18 10-27 23-27s23 9 23 27v30H27Z" fill={hair} />}
      {style === 'covered' && <path d="M24 50c0-22 11-33 26-33s26 11 26 33v34H24Z" fill={top} opacity=".85" />}
      <path d="M18 100c2-17 15-26 32-26s30 9 32 26Z" fill={top} />
      <rect x="43" y="58" width="14" height="16" rx="6" fill={skin} />
      <ellipse cx="50" cy="45" rx="17" ry="19" fill={skin} />
      {style === 'short' && <path d="M33 42c0-13 8-20 17-20s17 7 17 20c-3-6-9-9-17-9s-14 3-17 9Z" fill={hair} />}
      {style === 'long' && <path d="M33 42c0-13 8-20 17-20s17 7 17 20c-5-5-11-8-17-8s-12 3-17 8Z" fill={hair} />}
      {style === 'curly' && (
        <g fill={hair}>
          {[[36, 32], [43, 26], [50, 24], [57, 26], [64, 32], [33, 40], [67, 40]].map(([x, y], i) => <circle key={i} cx={x} cy={y} r="7" />)}
        </g>
      )}
      {style === 'bun' && <g fill={hair}><circle cx="50" cy="20" r="7" /><path d="M33 42c0-13 8-19 17-19s17 6 17 19c-3-6-9-9-17-9s-14 3-17 9Z" /></g>}
      {style === 'covered' && <path d="M31 46c0-15 8-24 19-24s19 9 19 24c-4-8-11-12-19-12s-15 4-19 12Z" fill={top} />}
      <circle cx="44" cy="46" r="1.7" fill="#1B1A23" />
      <circle cx="56" cy="46" r="1.7" fill="#1B1A23" />
      <path d="M45 54c3 2 7 2 10 0" stroke="#1B1A23" strokeWidth="1.6" fill="none" strokeLinecap="round" />
      {a.glasses && (
        <g fill="none" stroke="#1B1A23" strokeWidth="1.4">
          <rect x="38" y="42" width="10" height="8" rx="3" /><rect x="52" y="42" width="10" height="8" rx="3" /><path d="M48 46h4" />
        </g>
      )}
    </svg>
  )
}

/** Usa a foto enviada pelo professor (se houver, com URL assinada) ou o retrato ilustrado. */
export function PatientAvatar({ a, size = 96, name }: { a: AvatarData; size?: number; name?: string }) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let live = true
    if (a.photo_path) {
      sb().storage.from('case-media').createSignedUrl(a.photo_path, 3600).then(({ data }) => { if (live) setUrl(data?.signedUrl ?? null) })
    } else setUrl(null)
    return () => { live = false }
  }, [a.photo_path])
  if (url) return <img src={url} alt={`Imagem ilustrativa de ${name ?? 'paciente fictício'}`} width={size} height={size} className="shrink-0 rounded-full object-cover" style={{ width: size, height: size }} />
  return <AvatarArt a={a} size={size} label={name ? `Retrato ilustrado de ${name} (fictício)` : undefined} />
}
