import { BrowserRouter, Navigate, Outlet, Route, Routes } from 'react-router-dom'
import { AppShell } from './components/AppShell'
import { AlertsProvider } from './lib/alerts'
import { AuthProvider, useAuth } from './lib/auth'
import { SessionProvider } from './lib/session'
import { AuthPage } from './pages/Auth'
import { Dashboard } from './pages/Dashboard'
import { Company } from './pages/Company'
import { Upload } from './pages/Upload'
import { BaselinePage } from './pages/Baseline'
import { Simulate } from './pages/Simulate'
import { LibraryPage } from './pages/Library'
import { Circular } from './pages/Circular'
import { ReportPage } from './pages/Report'

function BootScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-ink">
      <div className="flex flex-col items-center gap-3">
        <span className="h-8 w-8 animate-spin rounded-full border-2 border-[#d7dee9] border-t-forge" />
        <p className="text-[12.5px] font-medium text-[#64748b]">
          Opening your workspace…
        </p>
      </div>
    </div>
  )
}

function RequireAuth() {
  const { user, isDemo, ready } = useAuth()
  if (!ready) return <BootScreen />
  if (!user && !isDemo) return <Navigate to="/auth" replace />
  return <Outlet />
}

export default function App() {
  return (
    <AuthProvider>
      <SessionProvider>
        <BrowserRouter>
          <AlertsProvider>
            <Routes>
              <Route path="/auth" element={<AuthPage />} />
              <Route element={<RequireAuth />}>
                <Route element={<AppShell />}>
                  <Route path="/" element={<Dashboard />} />
                  <Route path="/company" element={<Company />} />
                  <Route path="/upload" element={<Upload />} />
                  <Route path="/baseline" element={<BaselinePage />} />
                  <Route path="/simulate" element={<Simulate />} />
                  <Route path="/circular" element={<Circular />} />
                  <Route path="/library" element={<LibraryPage />} />
                  <Route path="/report" element={<ReportPage />} />
                </Route>
              </Route>
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </AlertsProvider>
        </BrowserRouter>
      </SessionProvider>
    </AuthProvider>
  )
}
