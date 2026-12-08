import { lazy } from 'react'
import { Route, Routes } from 'react-router-dom'
import { Shell } from './Shell'

// Protótipo visual com dados de demonstração. Cada tela sai daqui quando a versão real ficar pronta.
const Landing = lazy(() => import('./pages/Landing'))
const PatientToday = lazy(() => import('./pages/PatientToday'))
const PlanEditor = lazy(() => import('./pages/PlanEditor'))
const Pro = lazy(() => import('./pages/Pro').then((m) => ({ default: m.ProLayout })))
const ProDashboard = lazy(() => import('./pages/Pro').then((m) => ({ default: m.ProDashboard })))
const ProPatients = lazy(() => import('./pages/Pro').then((m) => ({ default: m.ProPatients })))
const ProPatientRecord = lazy(() => import('./pages/Pro').then((m) => ({ default: m.ProPatientRecord })))
const Ws = lazy(() => import('./pages/Workspace').then((m) => ({ default: m.WorkspaceLayout })))
const WsHome = lazy(() => import('./pages/Workspace').then((m) => ({ default: m.WorkspaceHome })))
const WsTeam = lazy(() => import('./pages/Workspace').then((m) => ({ default: m.WorkspaceTeam })))
const WsBilling = lazy(() => import('./pages/Workspace').then((m) => ({ default: m.WorkspaceBilling })))
const Com = lazy(() => import('./pages/Commercial').then((m) => ({ default: m.CommercialLayout })))
const ComHome = lazy(() => import('./pages/Commercial').then((m) => ({ default: m.CommercialHome })))
const ComPlans = lazy(() => import('./pages/Commercial').then((m) => ({ default: m.CommercialPlans })))

export default function PrototypeRoutes() {
  return (
    <Routes>
      <Route element={<Shell />}>
        <Route index element={<Landing />} />
        <Route path="app" element={<PatientToday />} />
        <Route path="pro" element={<Pro />}>
          <Route index element={<ProDashboard />} />
          <Route path="pacientes" element={<ProPatients />} />
          <Route path="pacientes/:id" element={<ProPatientRecord />} />
          <Route path="planos" element={<PlanEditor />} />
        </Route>
        <Route path="workspace" element={<Ws />}>
          <Route index element={<WsHome />} />
          <Route path="equipe" element={<WsTeam />} />
          <Route path="assinatura" element={<WsBilling />} />
        </Route>
        <Route path="comercial" element={<Com />}>
          <Route index element={<ComHome />} />
          <Route path="planos" element={<ComPlans />} />
        </Route>
        <Route path="*" element={<Landing />} />
      </Route>
    </Routes>
  )
}
