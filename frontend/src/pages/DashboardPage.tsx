// frontend/src/pages/DashboardPage.tsx
import { useAuthStore } from '@/store/authStore'
import { Link } from 'react-router-dom'
import { useEntries } from '@/hooks/useEntries'
import { useGoals } from '@/hooks/useGoals'
import { useStreak } from '@/hooks/useStreak'
import { ChoreReminder } from '@/components/domain/ChoresCard'
import { AgendaCard } from '@/components/domain/AgendaCard'
import { GoalCard } from '@/components/domain/GoalCard'
import { TrendCard } from '@/components/charts/TrendCard'
import { toSeries } from '@/components/charts/series'
import { useTrends } from '@/hooks/useTrends'
import { formatNumber } from '@/utils/format'
import { healthDetails, healthSummary } from '@/utils/health'
import { trendWindow } from '@/utils/trendRange'
import { formatDay, localIsoDate } from '@/utils/date'
import { DOMAIN_ICONS, DOMAIN_LABELS, DOMAIN_PATHS, NAV_DOMAINS, QUIET_SOURCES, type Domain, type Entry } from '@/types'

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

  // Fenêtre large (semaine en cours) : suffisant pour dériver les deux stats
  // ci-dessous côté client, tant que le volume d'entrées reste faible.
  const { data, isLoading } = useEntries({ from: startOfWeekIso(), to: todayIso, limit: 500 })
  const entries = data?.data ?? []

  const todayCount = entries.filter((e) => e.date.slice(0, 10) === todayIso).length
  const weekCount = entries.length
  const weekByDomain = entries.reduce<Partial<Record<Domain, number>>>((acc, e) => {
    acc[e.domain] = (acc[e.domain] ?? 0) + 1
    return acc
  }, {})
  const goalsQuery = useGoals({ status: 'active' })
  const activeGoals = goalsQuery.data?.data ?? []
  const streakQuery = useStreak()
  const streak = streakQuery.data

  // Toutes les entrées, tous domaines : la régularité, pas le volume d'un domaine.
  const activitySpan = trendWindow('12w')
  const activity = useTrends(activitySpan)

  const recent = entries
    .filter((e) => !e.source || !QUIET_SOURCES.includes(e.source))
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    .slice(0, 5)

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Bonjour {displayName(user)} 👋
        </h1>
        <p className="mt-1 text-sm text-gray-500 capitalize">{today}</p>
      </div>

      <ChoreReminder />

      {/* Stats rapides */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Entrées aujourd'hui
          </p>
          {isLoading ? (
            <div className="mt-2 h-6 w-12 animate-pulse rounded bg-gray-100" />
          ) : (
            <p className="mt-2 text-2xl font-bold text-gray-900">{todayCount}</p>
          )}
        </div>

        <div className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Cette semaine
          </p>
          {isLoading ? (
            <div className="mt-2 h-6 w-12 animate-pulse rounded bg-gray-100" />
          ) : (
            <p className="mt-2 text-2xl font-bold text-gray-900">{weekCount}</p>
          )}
        </div>

        <Link
          to="/goals"
          className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100 transition-shadow hover:shadow-md hover:ring-brand-200"
        >
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Objectifs actifs
          </p>
          {goalsQuery.isLoading ? (
            <div className="mt-2 h-6 w-12 animate-pulse rounded bg-gray-100" />
          ) : (
            <p className="mt-2 text-2xl font-bold text-gray-900">
              {goalsQuery.isError ? '—' : activeGoals.length}
            </p>
          )}
        </Link>

        <div className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Streak</p>
          {streakQuery.isLoading ? (
            <div className="mt-2 h-6 w-12 animate-pulse rounded bg-gray-100" />
          ) : !streak ? (
            <p className="mt-2 text-2xl font-bold text-gray-300">—</p>
          ) : (
            <>
              <p className="mt-2 text-2xl font-bold text-gray-900">
                {streak.current >= 366 ? '365+' : streak.current}
                <span className="ml-1 text-sm font-medium text-gray-500">
                  {streak.current > 1 ? 'jours' : 'jour'}
                </span>
                {streak.current > 0 && <span className="ml-1">🔥</span>}
              </p>
              {streak.current > 0 && !streak.activeToday && (
                <p className="mt-1 text-xs text-amber-700">Saisis une entrée aujourd'hui pour la prolonger</p>
              )}
            </>
          )}
        </div>
      </div>

      <AgendaCard />

      {/* Régularité : entrées par semaine, tous domaines */}
      <TrendCard
        title="Entrées par semaine"
        summary={activity.data ? formatNumber(activity.data.points.reduce((n, p) => n + p.count, 0)) : undefined}
        summaryCaption="sur 12 semaines"
        isLoading={activity.isLoading}
        isError={activity.isError}
        data={toSeries(activity.data?.points ?? [], { kind: 'count' })}
        kind="bar"
        bucket={activitySpan.bucket}
        seriesLabel="Entrées"
        formatValue={formatNumber}
      />

      {/* Objectifs en cours : les 3 plus urgents (tri API : échéance la plus proche) */}
      {activeGoals.length > 0 && (
        <div>
          <div className="mb-4 flex items-baseline justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500">
              Objectifs en cours
            </h2>
            <Link to="/goals" className="text-sm font-medium text-brand-600 hover:text-brand-700">
              Tout voir
            </Link>
          </div>
          <div className="grid grid-cols-1 gap-3 rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100 md:grid-cols-3">
            {activeGoals.slice(0, 3).map((goal) => (
              <GoalCard key={goal.id} goal={goal} compact />
            ))}
          </div>
        </div>
      )}

      {/* Grille des domaines */}
      <div>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-500">
          Domaines
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {NAV_DOMAINS.map((domain) => {
            // La carte Développement agrège aussi la lecture (page commune).
            const count =
              (weekByDomain[domain] ?? 0) +
              (domain === 'PERSONAL_DEVELOPMENT' ? (weekByDomain.READING ?? 0) : 0)
            return (
              <Link
                key={domain}
                to={DOMAIN_PATHS[domain]}
                data-accent={domain}
                className="flex flex-col gap-3 rounded-xl bg-accent/30 p-5 shadow-sm ring-1 ring-accent/50 transition-all hover:shadow-md hover:ring-accent"
              >
                <span className="text-3xl">{DOMAIN_ICONS[domain]}</span>
                <div>
                  <p className="text-sm font-semibold text-gray-800">
                    {DOMAIN_LABELS[domain]}
                  </p>
                  <p className="mt-1 text-xs text-gray-600">
                    {isLoading
                      ? '…'
                      : count > 0
                        ? `${count} entrée${count > 1 ? 's' : ''} cette semaine`
                        : 'Rien cette semaine'}
                  </p>
                </div>
              </Link>
            )
          })}
        </div>
      </div>

      {/* Activité récente */}
      <div>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-500">
          Activité récente
        </h2>
        <div className="rounded-xl bg-surface p-6 shadow-sm ring-1 ring-gray-100">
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
      </div>
    </div>
  )
}
