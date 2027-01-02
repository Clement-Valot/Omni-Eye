// frontend/src/App.tsx
import { useEffect } from 'react'
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { watchSystemTheme } from '@/store/themeStore'
import { LoginPage } from '@/pages/LoginPage'
import { AgendaPage } from '@/pages/AgendaPage'
import { BookmarksPage } from '@/pages/BookmarksPage'
import { ConsentPage } from '@/pages/ConsentPage'
import { DashboardPage } from '@/pages/DashboardPage'
import { SportPage } from '@/pages/SportPage'
import { HealthPage } from '@/pages/HealthPage'
import { NutritionPage } from '@/pages/NutritionPage'
import { FinancePage } from '@/pages/FinancePage'
import { PrivacyPage } from '@/pages/PrivacyPage'
import { TermsPage } from '@/pages/TermsPage'
import { PersonalDevelopmentPage } from '@/pages/PersonalDevelopmentPage'
import { IntegrationsPage } from '@/pages/IntegrationsPage'
import { ActivityDomainPage } from '@/pages/ActivityDomainPage'
import { BusinessPage } from '@/pages/BusinessPage'
import { ApartmentPage } from '@/pages/ApartmentPage'
import { LEISURE_CONFIG } from '@/components/domain/activityDomains'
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
          path="/oauth/consent"
          element={
            <ProtectedRoute>
              <ConsentPage />
            </ProtectedRoute>
          }
        />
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
          <Route path="agenda" element={<AgendaPage />} />
          <Route path="bookmarks" element={<BookmarksPage />} />
          {/* Objectifs est fusionnée dans le tableau de bord : ancienne URL conservée */}
          <Route path="goals" element={<Navigate to="/dashboard" replace />} />
          <Route path="integrations" element={<IntegrationsPage />} />
          <Route path="sport" element={<SportPage />} />
          <Route path="health" element={<HealthPage />} />
          <Route path="nutrition" element={<NutritionPage />} />
          <Route path="finance" element={<FinancePage />} />
          <Route path="personal-development" element={<PersonalDevelopmentPage />} />
          {/* Lecture est fusionnée dans Développement : ancienne URL conservée */}
          <Route path="reading" element={<Navigate to="/personal-development?onglet=lecture" replace />} />
          <Route path="leisure" element={<ActivityDomainPage config={LEISURE_CONFIG} />} />
          <Route path="apartment" element={<ApartmentPage />} />
          <Route path="business" element={<BusinessPage />} />
        </Route>
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  )
}
