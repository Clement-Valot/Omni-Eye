// frontend/src/App.tsx
import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { watchSystemTheme } from '@/store/themeStore'
import { LoginPage } from '@/pages/LoginPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { SportPage } from '@/pages/SportPage'
import { HealthPage } from '@/pages/HealthPage'
import { NutritionPage } from '@/pages/NutritionPage'
import { FinancePage } from '@/pages/FinancePage'
import { PrivacyPage } from '@/pages/PrivacyPage'
import { TermsPage } from '@/pages/TermsPage'
import { GoalsPage } from '@/pages/GoalsPage'
import { AppLayout } from '@/components/ui/AppLayout'
import { ProtectedRoute } from '@/components/ui/ProtectedRoute'

export default function App() {
  const initialize = useAuthStore((s) => s.initialize)

  useEffect(() => {
    let cleanup: (() => void) | undefined
    void initialize().then((unsubscribe) => {
      cleanup = unsubscribe
    })
    return () => cleanup?.()
  }, [initialize])

  useEffect(() => watchSystemTheme(), [])

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<LoginPage />} />
        {/* Publiques, hors auth : requises par le formulaire d'application
            Production d'Enable Banking (description, privacy policy URL, ToS
            URL) — cf. décision agrégation Finance. */}
        <Route path="/privacy" element={<PrivacyPage />} />
        <Route path="/terms" element={<TermsPage />} />
        <Route
          path="/"
          element={
            <ProtectedRoute>
              <AppLayout />
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="goals" element={<GoalsPage />} />
          <Route path="sport" element={<SportPage />} />
          <Route path="health" element={<HealthPage />} />
          <Route path="nutrition" element={<NutritionPage />} />
          <Route path="finance" element={<FinancePage />} />
          {/* Les autres domaines seront ajoutés sprint par sprint, sur ce même pattern */}
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
