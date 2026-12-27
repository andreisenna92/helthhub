/** Marca Clinova: folha cuja nervura é uma linha de evolução com marcos (consultas). */
export function LogoMark({ size = 32, className = '' }: { size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" className={className} aria-hidden="true">
      <path d="M8 40C8 20 20 8 42 6c0 22-12 34-34 34Z" fill="#4B32B4" />
      <path d="M8 40c3-3 5-4 9-8s5-3 9-8 6-6 9-10" fill="none" stroke="#fff" strokeWidth="2.6" strokeLinecap="round" />
      <circle cx="17" cy="32" r="2.6" fill="#fff" />
      <circle cx="26" cy="24" r="2.6" fill="#fff" />
      <circle cx="35" cy="14" r="2.8" fill="#9EE0C3" />
    </svg>
  )
}

export function Logo({ className = '', inverted = false }: { className?: string; inverted?: boolean }) {
  return (
    <span className={`inline-flex items-center gap-2 ${className}`}>
      <LogoMark size={30} />
      <span className={`font-display text-[1.28rem] font-semibold tracking-[-0.03em] ${inverted ? 'text-white' : 'text-plum-950'}`}>clinova</span>
    </span>
  )
}
