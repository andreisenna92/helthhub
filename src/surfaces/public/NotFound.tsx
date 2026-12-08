import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <h1 className="font-display text-4xl font-semibold tracking-tight">Página não encontrada</h1>
      <p className="mt-3 text-ink-soft">O endereço pode ter mudado. O protótipo agora fica em /prototipo.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/" className="rounded-full bg-ink px-5 py-2.5 font-medium text-white">Ir para o início</Link>
        <Link to="/prototipo" className="rounded-full border border-line bg-card px-5 py-2.5 font-medium hover:border-ink">Ver protótipo</Link>
      </div>
    </section>
  )
}
