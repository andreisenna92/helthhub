import { lazy, Suspense } from 'react'
import { BrowserRouter, Route, Routes } from 'react-router-dom'
import PublicLayout from './surfaces/public/PublicLayout'
import Home from './surfaces/public/Home'
import NotFound from './surfaces/public/NotFound'

// O protótipo visual (dados de demonstração) carrega em um pacote separado, só quando aberto.
const PrototypeRoutes = lazy(() => import('./prototype/PrototypeRoutes'))

function Loading() {
  return (
    <div role="status" aria-live="polite" className="grid min-h-[50dvh] place-items-center text-ink-soft">
      Carregando…
    </div>
  )
}

export default function App() {
  return (
    <BrowserRouter>
      <Suspense fallback={<Loading />}>
        <Routes>
          <Route path="/prototipo/*" element={<PrototypeRoutes />} />
          <Route element={<PublicLayout />}>
            <Route index element={<Home />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </BrowserRouter>
  )
}
