import { EVA_ASSETS, EVA_STATES, type EvaState } from './assets'

const cx = (...c: (string | false | null | undefined)[]) => c.filter(Boolean).join(' ')

type Props = {
  state?: EvaState
  size?: number
  /** circle: avatar recortado; card: pose inteira com cantos arredondados */
  shape?: 'circle' | 'card'
  animated?: boolean
  showBadge?: boolean
  className?: string
  label?: string
}

/** Representação única da Eva em todo o app. Sempre usa a biblioteca oficial — nunca gera outra personagem. */
export function EvaAssistant({ state = 'idle', size = 64, shape = 'circle', animated = true, showBadge = true, className, label }: Props) {
  const s = EVA_STATES[state]
  const asset = EVA_ASSETS[s.asset]
  return (
    <span className={cx('relative inline-block shrink-0', animated && s.motion, className)} style={{ width: size, height: size }} data-eva-state={state}>
      <img
        src={asset.src}
        alt={label ?? `Eva, assistente do Clinova — ${s.label.toLowerCase()}`}
        width={size}
        height={size}
        draggable={false}
        className={cx('size-full object-cover select-none', shape === 'circle' ? 'rounded-full ring-2 ring-white' : 'rounded-[22%]', 'bg-lav-100')}
        style={{ objectPosition: shape === 'circle' ? '50% 22%' : 'center' }}
      />
      {showBadge && s.badge && size >= 40 && (
        <span aria-hidden className={cx('eva-badge absolute -top-0.5 -right-0.5 grid place-items-center rounded-full border-2 border-white font-bold text-white',
          state === 'warning' ? 'bg-amber-600' : state === 'success' ? 'bg-leaf-600' : 'bg-plum-700')}
          style={{ width: Math.max(18, size * 0.3), height: Math.max(18, size * 0.3), fontSize: Math.max(10, size * 0.16) }}>
          {s.badge}
        </span>
      )}
      {state === 'celebrating' && animated && (
        <span aria-hidden className="pointer-events-none absolute inset-0">
          {[0, 1, 2, 3, 4].map((i) => <span key={i} className="eva-spark absolute size-1.5 rounded-full" style={{ left: `${10 + i * 20}%`, top: '8%', background: ['#9EE0C3', '#6248D8', '#C98A12', '#3B7DD8', '#9EE0C3'][i], animationDelay: `${i * 90}ms` }} />)}
        </span>
      )}
    </span>
  )
}
