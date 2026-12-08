import { Link, Outlet } from 'react-router-dom'
import { Logo } from '../../ui/Logo'
import { brand } from '../../config/brand'

export default function PublicLayout() {
  return (
    <div className="flex min-h-dvh flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4">
          <Link to="/" aria-label={`${brand.name}, início`}><Logo /></Link>
          <nav aria-label="Principal" className="flex items-center gap-2 text-sm">
            <Link to="/prototipo" className="rounded-full border border-line bg-card px-4 py-2 font-medium hover:border-ink">Ver protótipo</Link>
          </nav>
        </div>
      </header>
      <main id="conteudo" className="flex-1"><Outlet /></main>
      <footer className="border-t border-line">
        <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-4 py-6 text-sm text-ink-faint">
          <span>{brand.name}</span>
          <span>Os planos alimentares são sempre elaborados e aprovados por um profissional. A plataforma não prescreve dietas automaticamente.</span>
        </div>
      </footer>
    </div>
  )
}
