import { brand } from '../config/brand'

export function Logo() {
  return (
    <span className="flex items-center gap-2">
      <svg width="28" height="28" viewBox="0 0 32 32" aria-hidden><rect width="32" height="32" rx="9" fill="#14231C" />
        <circle cx="16" cy="16" r="9" fill="none" stroke="#2E9B70" strokeWidth="3.2" strokeDasharray="40 57" strokeLinecap="round" transform="rotate(-90 16 16)" />
        <circle cx="16" cy="16" r="4" fill="#6A5CF0" /></svg>
      <span className="whitespace-nowrap font-display text-lg font-semibold tracking-tight max-sm:sr-only">{brand.name}</span>
    </span>
  )
}
