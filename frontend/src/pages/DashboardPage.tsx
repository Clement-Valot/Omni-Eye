// frontend/src/pages/DashboardPage.tsx
import { useAuthStore } from '@/store/authStore'
import { useEntries } from '@/hooks/useEntries'
import { useStreak } from '@/hooks/useStreak'
import { HaradaCard } from '@/components/domain/harada/HaradaCard'
import { ChoreReminder } from '@/components/domain/ChoresCard'
import { healthDetails, healthSummary } from '@/utils/health'
import { formatDay, localIsoDate } from '@/utils/date'
import { DOMAIN_ICONS, QUIET_SOURCES, type Entry } from '@/types'

function startOfWeekIso(): string {
  const now = new Date()
  const day = now.getDay() === 0 ? 7 : now.getDay() // lundi = 1 ... dimanche = 7
  const monday = new Date(now)
  monday.setDate(now.getDate() - (day - 1))
  return localIsoDate(monday)
}

// Supabase permet de stocker des métadonnées libres sur l'utilisateur
// (user_metadata, éditable dans Dashboard Supabase → Authentication → Users
// → cliquer sur l'utilisateur → "User Metadata"). On les préfère au préfixe
// de l'email si elles existent, sans jamais bloquer si elles n'y sont pas.
function displayName(user: ReturnType<typeof useAuthStore.getState>['user']): string {
  const metadata = user?.user_metadata as Record<string, unknown> | undefined
  const fullName = metadata?.full_name ?? metadata?.name
  if (typeof fullName === 'string' && fullName.trim().length > 0) return fullName
  return user?.email?.split('@')[0] ?? ''
}

function entrySummary(entry: Entry): string {
  const metrics = entry.metrics
  if (typeof metrics.activity === 'string') return metrics.activity
  if (typeof metrics.book === 'string') {
    return metrics.finished === true ? `${metrics.book} (terminé)` : metrics.book
  }
  if (typeof metrics.meal === 'string') return metrics.meal
  if (entry.domain === 'HEALTH') return healthSummary(metrics) || healthDetails(metrics) || 'Entrée'
  if (typeof metrics.account === 'string' && typeof metrics.balance === 'number') {
    return `${metrics.account} : ${metrics.balance} ${metrics.currency ?? ''}`.trim()
  }
  const keys = Object.keys(metrics)
  return keys.length > 0 ? `${keys[0]}: ${String(metrics[keys[0]])}` : 'Entrée'
}

export function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const todayIso = localIsoDate()
  const today = new Date().toLocaleDateString('fr-FR', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  })

  const { data, isLoading } = useEntries({ from: startOfWeekIso(), to: todayIso, limit: 500 })
  const entries = data?.data ?? []
  const streak = useStreak().data

  const recent = entries
    .filter((e) => !e.source || !QUIET_SOURCES.includes(e.source))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5)

  return (
    <div className="space-y-4">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Bonjour {displayName(user)} 👋
        </h1>
        <p className="mt-1 text-sm text-gray-500">
          <span className="capitalize">{today}</span>
          {streak && streak.current > 1 && ` · 🔥 ${streak.current >= 366 ? '365+' : streak.current} jours de suite`}
        </p>
      </div>

      <ChoreReminder />

      <HaradaCard />

      <details className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
        <summary className="cursor-pointer text-sm font-semibold text-gray-700">Activité récente</summary>
        <div className="mt-3">
          {isLoading && (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-10 animate-pulse rounded bg-gray-100" />
              ))}
            </div>
          )}

          {!isLoading && recent.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-8 text-center text-gray-400">
              <span className="text-4xl">📋</span>
              <p className="text-sm">Aucune entrée pour le moment</p>
              <p className="text-xs">Sélectionne un domaine pour commencer le suivi</p>
            </div>
          )}

          {!isLoading && recent.length > 0 && (
            <ul className="divide-y divide-gray-100">
              {recent.map((entry) => (
                <li key={entry.id} className="flex items-center gap-3 py-2 text-sm">
                  <span>{DOMAIN_ICONS[entry.domain]}</span>
                  <span className="flex-1 truncate text-gray-700">{entrySummary(entry)}</span>
                  <span className="shrink-0 text-xs text-gray-400">
                    {formatDay(entry.date)}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </details>
    </div>
  )
}
