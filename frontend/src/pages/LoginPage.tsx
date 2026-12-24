// frontend/src/pages/LoginPage.tsx
import { FormEvent, useState } from 'react'
import { Navigate, useLocation } from 'react-router-dom'
import { AppVersion } from '@/components/ui/AppVersion'
import { useAuthStore } from '@/store/authStore'

export function LoginPage() {
  const { session, signIn } = useAuthStore()
  // Posé par ProtectedRoute, donc toujours une page d'Omni Eye.
  const from = (useLocation().state as { from?: string } | null)?.from
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState<string | null>(null)
  const [isSubmitting, setIsSubmitting] = useState(false)

  if (session) return <Navigate to={from ?? '/dashboard'} replace />

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    setIsSubmitting(true)
    try {
      await signIn(email, password)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur de connexion')
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center bg-gradient-to-br from-brand-50 to-gray-100 px-4">
      <div className="w-full max-w-md">
        {/* Header */}
        <div className="mb-8 text-center">
          <img src="/favicon.svg" alt="" className="mx-auto h-16 w-16" />
          <h1 className="mt-4 text-3xl font-bold text-gray-900">Omni Eye</h1>
          <p className="mt-2 text-sm text-gray-500">Suivi de vie — accès privé</p>
        </div>

        {/* Card */}
        <div className="rounded-2xl bg-surface p-8 shadow-lg">
          <form onSubmit={(e) => void handleSubmit(e)} className="space-y-5">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-gray-700">
                Email
              </label>
              <input
                id="email"
                type="email"
                autoComplete="email"
                required
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 block w-full form-field"
                placeholder="you@example.com"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-gray-700">
                Mot de passe
              </label>
              <input
                id="password"
                type="password"
                autoComplete="current-password"
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 block w-full form-field"
                placeholder="••••••••"
              />
            </div>

            {error && (
              <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={isSubmitting}
              className="w-full rounded-lg btn-primary px-4 py-2.5"
            >
              {isSubmitting ? 'Connexion…' : 'Se connecter'}
            </button>
          </form>
        </div>

        <p className="mt-6 text-center">
          <AppVersion />
        </p>
      </div>
    </div>
  )
}
