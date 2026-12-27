import { lazy, Suspense, type ReactNode } from 'react'
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom'
import { AuthProvider, useAuth } from './lib/auth'
import { Loading, ToastProvider } from './ui'
import PublicLayout from './surfaces/public/PublicLayout'
import Home from './surfaces/public/Home'
import NotFound from './surfaces/public/NotFound'

const AuthPage = lazy(() => import('./surfaces/public/AuthPage'))
const DesignSystem = lazy(() => import('./surfaces/public/DesignSystem'))
const ResetPassword = lazy(() => import('./surfaces/public/ResetPassword'))
const EvaGuide = lazy(() => import('./surfaces/public/EvaGuide'))
const AppShell = lazy(() => import('./surfaces/app/AppShell'))
const AppHome = lazy(() => import('./surfaces/app/AppHome'))
const Notifications = lazy(() => import('./surfaces/app/Notifications'))
const ProfilePage = lazy(() => import('./surfaces/app/ProfilePage'))
const ClassDetail = lazy(() => import('./surfaces/teacher/ClassDetail'))
const CaseGallery = lazy(() => import('./surfaces/teacher/CaseGallery'))
const CaseBuilder = lazy(() => import('./surfaces/teacher/CaseBuilder'))
const FollowUp = lazy(() => import('./surfaces/teacher/FollowUp'))
const Institution = lazy(() => import('./surfaces/teacher/Institution'))
const PatientPage = lazy(() => import('./surfaces/student/PatientPage'))
const DietPage = lazy(() => import('./surfaces/student/DietPage'))
const ConsultationPage = lazy(() => import('./surfaces/student/ConsultationPage'))
const EvolutionPage = lazy(() => import('./surfaces/student/EvolutionPage'))
const PerformancePage = lazy(() => import('./surfaces/student/PerformancePage'))
const ReportPage = lazy(() => import('./surfaces/shared/ReportPage'))

function RequireAuth({ children, role }: { children: ReactNode; role?: 'teacher' | 'student' }) {
  const { loading, session, role: r } = useAuth()
  const loc = useLocation()
  if (loading) return <Loading />
  if (!session) return <Navigate to={`/entrar?voltar=${encodeURIComponent(loc.pathname)}`} replace />
  if (role && r !== role) return <Navigate to="/app" replace />
  return <>{children}</>
}

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <ToastProvider>
          <Suspense fallback={<Loading />}>
            <Routes>
              <Route path="/app" element={<RequireAuth><AppShell /></RequireAuth>}>
                <Route index element={<AppHome />} />
                <Route path="notificacoes" element={<Notifications />} />
                <Route path="perfil" element={<ProfilePage />} />
                <Route path="turmas/:classId" element={<RequireAuth role="teacher"><ClassDetail /></RequireAuth>} />
                <Route path="pacientes" element={<RequireAuth role="teacher"><CaseGallery /></RequireAuth>} />
                <Route path="pacientes/novo" element={<RequireAuth role="teacher"><CaseBuilder /></RequireAuth>} />
                <Route path="pacientes/:caseId" element={<RequireAuth role="teacher"><CaseBuilder /></RequireAuth>} />
                <Route path="acompanhamento/:simId" element={<RequireAuth role="teacher"><FollowUp /></RequireAuth>} />
                <Route path="instituicao" element={<RequireAuth role="teacher"><Institution /></RequireAuth>} />
                <Route path="paciente" element={<RequireAuth role="student"><PatientPage /></RequireAuth>} />
                <Route path="dieta" element={<RequireAuth role="student"><DietPage /></RequireAuth>} />
                <Route path="consulta" element={<RequireAuth role="student"><ConsultationPage /></RequireAuth>} />
                <Route path="evolucao" element={<RequireAuth role="student"><EvolutionPage /></RequireAuth>} />
                <Route path="desempenho" element={<RequireAuth role="student"><PerformancePage /></RequireAuth>} />
                <Route path="relatorio" element={<ReportPage />} />
                <Route path="relatorio/:simId" element={<ReportPage />} />
              </Route>
              <Route element={<PublicLayout />}>
                <Route index element={<Home />} />
                <Route path="entrar" element={<AuthPage mode="login" />} />
                <Route path="cadastro" element={<AuthPage mode="signup" />} />
                <Route path="redefinir-senha" element={<ResetPassword />} />
                <Route path="design" element={<DesignSystem />} />
                <Route path="design/eva" element={<EvaGuide />} />
                <Route path="*" element={<NotFound />} />
              </Route>
            </Routes>
          </Suspense>
        </ToastProvider>
      </AuthProvider>
    </BrowserRouter>
  )
}
