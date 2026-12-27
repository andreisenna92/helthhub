import { Link, Outlet } from 'react-router-dom'
import { Logo } from '../../ui/Logo'
import { brand } from '../../config/brand'
import { useAuth } from '../../lib/auth'

export default function PublicLayout() {
  const { session } = useAuth()
  return (
    <div className="flex min-h-dvh flex-col">
      <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-white focus:px-3 focus:py-2">Pular para o conteúdo</a>
      <header className="border-b border-line bg-white/80 backdrop-blur">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-3.5">
          <Link to="/" aria-label={`${brand.name}, início`}><Logo /></Link>
          <nav aria-label="Principal" className="flex items-center gap-1.5 text-sm">
            {session ? (
              <Link to="/app" className="rounded-md bg-plum-700 px-4 py-2 font-semibold text-white hover:bg-plum-800">Abrir o Clinova</Link>
            ) : (
              <>
                <Link to="/entrar" className="rounded-md px-3.5 py-2 font-medium text-ink-soft hover:bg-lav-100 hover:text-plum-800">Entrar</Link>
                <Link to="/cadastro" className="rounded-md bg-plum-700 px-4 py-2 font-semibold text-white hover:bg-plum-800">Criar conta</Link>
              </>
            )}
          </nav>
        </div>
      </header>
      <main id="conteudo" className="flex-1"><Outlet /></main>
      <footer className="border-t border-line bg-white">
        <div className="mx-auto flex max-w-6xl flex-wrap items-start justify-between gap-4 px-4 py-6 text-[0.82rem] text-ink-faint">
          <span className="font-medium text-ink-soft">{brand.name} · {brand.tagline}</span>
          <p className="max-w-[70ch]">{brand.disclaimer} Composição de alimentos: TACO 4ª ed. (NEPA/UNICAMP, 2011).</p>
          <Link to="/design" className="text-ink-soft underline-offset-2 hover:underline">Design system</Link>
        </div>
      </footer>
    </div>
  )
}
