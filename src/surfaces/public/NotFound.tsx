import { Link } from 'react-router-dom'

export default function NotFound() {
  return (
    <section className="mx-auto max-w-6xl px-4 py-20">
      <h1 className="font-display text-4xl font-semibold tracking-tight">Página não encontrada</h1>
      <p className="mt-3 text-ink-soft">Esse endereço não existe no Clinova. Volte ao início ou entre na sua conta.</p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link to="/" className="rounded-md bg-plum-700 px-5 py-2.5 font-semibold text-white">Ir para o início</Link>
        <Link to="/entrar" className="rounded-md border border-line-strong bg-white px-5 py-2.5 font-medium hover:border-plum-600">Entrar</Link>
      </div>
    </section>
  )
}
