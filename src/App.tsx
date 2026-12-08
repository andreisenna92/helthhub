import { HashRouter, Route, Routes } from 'react-router-dom'
import { Shell } from './components/Shell'
import Landing from './pages/Landing'
import PatientToday from './pages/PatientToday'
import { ProDashboard, ProLayout, ProPatientRecord, ProPatients } from './pages/Pro'
import PlanEditor from './pages/PlanEditor'
import { WorkspaceBilling, WorkspaceHome, WorkspaceLayout, WorkspaceTeam } from './pages/Workspace'
import { CommercialHome, CommercialLayout, CommercialPlans } from './pages/Commercial'

export default function App() {
  return (
    <HashRouter>
      <Routes>
        <Route element={<Shell />}>
          <Route index element={<Landing />} />
          <Route path="app" element={<PatientToday />} />
          <Route path="pro" element={<ProLayout />}>
            <Route index element={<ProDashboard />} />
            <Route path="pacientes" element={<ProPatients />} />
            <Route path="pacientes/:id" element={<ProPatientRecord />} />
            <Route path="planos" element={<PlanEditor />} />
          </Route>
          <Route path="workspace" element={<WorkspaceLayout />}>
            <Route index element={<WorkspaceHome />} />
            <Route path="equipe" element={<WorkspaceTeam />} />
            <Route path="assinatura" element={<WorkspaceBilling />} />
          </Route>
          <Route path="comercial" element={<CommercialLayout />}>
            <Route index element={<CommercialHome />} />
            <Route path="planos" element={<CommercialPlans />} />
          </Route>
          <Route path="*" element={<Landing />} />
        </Route>
      </Routes>
    </HashRouter>
  )
}
