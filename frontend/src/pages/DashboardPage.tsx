// frontend/src/pages/DashboardPage.tsx
import { useAuthStore } from '@/store/authStore'
import { useEntries } from '@/hooks/useEntries'
import { DOMAIN_ICONS, DOMAIN_LABELS, type Domain, type Entry } from '@/types'

const DOMAINS: Domain[] = [
  'SPORT',
  'HEALTH',
  'NUTRITION',
  'PERSONAL_DEVELOPMENT',
  'READING',
  'LEISURE',
  'FINANCE',
  'APARTMENT',
]

// Seuls les domaines livrés ont une page dédiée. Les autres restent
// volontairement non-cliquables tant qu'ils ne sont pas livrés — mieux vaut
// ça qu'un lien mort vers une 404.
const DOMAINS_WITH_PAGE: Partial<Record<Domain, string>> = {
  SPORT: '/sport',
  HEALTH: '/health',
  NUTRITION: '/nutrition',
  FINANCE: '/finance',
}

function startOfWeekIso(): string {
  const now = new Date()
  const day = now.getDay() === 0 ? 7 : now.getDay() // lundi = 1 ... dimanche = 7
  const monday = new Date(now)
  monday.setDate(now.getDate() - (day - 1))
  monday.setHours(0, 0, 0, 0)
  return monday.toISOString().slice(0, 10)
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
  if (typeof metrics.account === 'string' && typeof metrics.balance === 'number') {
    return `${metrics.account} : ${metrics.balance} ${metrics.currency ?? ''}`.trim()
  }
  const keys = Object.keys(metrics)
  return keys.length > 0 ? `${keys[0]}: ${String(metrics[keys[0]])}` : 'Entrée'
}

export function DashboardPage() {
  const user = useAuthStore((s) => s.user)
  const todayIso = new Date().toISOString().slice(0, 10)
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
  const recent = [...entries].sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 5)

  return (
    <div className="space-y-8">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold text-gray-900">
          Bonjour {displayName(user)} 👋
        </h1>
        <p className="mt-1 text-sm text-gray-500 capitalize">{today}</p>
      </div>

      {/* Stats rapides */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Entrées aujourd'hui
          </p>
          {isLoading ? (
            <div className="mt-2 h-6 w-12 animate-pulse rounded bg-gray-100" />
          ) : (
            <p className="mt-2 text-2xl font-bold text-gray-900">{todayCount}</p>
          )}
        </div>

        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Cette semaine
          </p>
          {isLoading ? (
            <div className="mt-2 h-6 w-12 animate-pulse rounded bg-gray-100" />
          ) : (
            <p className="mt-2 text-2xl font-bold text-gray-900">{weekCount}</p>
          )}
        </div>

        {/* Objectifs actifs / Streak : l'API Goals n'existe pas encore (nice-to-have,
            cf. next steps) — affiché explicitement plutôt qu'un skeleton qui ne
            se résoudrait jamais. */}
        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">
            Objectifs actifs
          </p>
          <p className="mt-2 text-2xl font-bold text-gray-300">—</p>
        </div>

        <div className="rounded-xl bg-white p-4 shadow-sm ring-1 ring-gray-100">
          <p className="text-xs font-medium uppercase tracking-wide text-gray-500">Streak</p>
          <p className="mt-2 text-2xl font-bold text-gray-300">—</p>
        </div>
      </div>

      {/* Grille des domaines */}
      <div>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-500">
          Domaines
        </h2>
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
          {DOMAINS.map((domain) => {
            const href = DOMAINS_WITH_PAGE[domain]
            const content = (
              <>
                <span className="text-3xl">{DOMAIN_ICONS[domain]}</span>
                <div>
                  <p className="text-sm font-semibold text-gray-800 group-hover:text-brand-700">
                    {DOMAIN_LABELS[domain]}
                  </p>
                  {href ? (
                    <p className="mt-1 text-xs text-gray-400">Disponible</p>
                  ) : (
                    <p className="mt-1 text-xs text-gray-300">Bientôt</p>
                  )}
                </div>
              </>
            )

            return href ? (
              <a
                key={domain}
                href={href}
                className="group flex flex-col gap-3 rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-100 transition-all hover:shadow-md hover:ring-brand-200"
              >
                {content}
              </a>
            ) : (
              <div
                key={domain}
                className="flex cursor-not-allowed flex-col gap-3 rounded-xl bg-white p-5 opacity-60 shadow-sm ring-1 ring-gray-100"
              >
                {content}
              </div>
            )
          })}
        </div>
      </div>

      {/* Activité récente */}
      <div>
        <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-500">
          Activité récente
        </h2>
        <div className="rounded-xl bg-white p-6 shadow-sm ring-1 ring-gray-100">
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
                    {new Date(entry.date).toLocaleDateString('fr-FR')}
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
