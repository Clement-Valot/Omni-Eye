// frontend/src/components/ui/AppLayout.tsx
import { useState } from 'react'
import { Outlet, NavLink } from 'react-router-dom'
import { useAuthStore } from '@/store/authStore'
import { NotificationCenter } from '@/components/domain/NotificationCenter'
import { AppVersion } from '@/components/ui/AppVersion'
import { CountBadge } from '@/components/ui/CountBadge'
import { useAppBadge } from '@/hooks/useAppBadge'
import { useNotifications } from '@/hooks/useNotifications'
import { ThemeToggle } from '@/components/ui/ThemeToggle'
import { DOMAIN_ICONS, DOMAIN_LABELS, DOMAIN_PATHS, NAV_DOMAINS } from '@/types'

function navLinkClass({ isActive }: { isActive: boolean }): string {
  return `mb-1 flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors ${
    isActive
      ? 'bg-accent/45 text-gray-900 ring-2 ring-inset ring-accent'
      : 'bg-accent/25 text-gray-700 hover:bg-accent/40'
  }`
}

export function AppLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const { user, signOut } = useAuthStore()
  useAppBadge()
  const { notifications, tasks, isLoading, isPartial } = useNotifications()

  return (
    // Scroll natif du document (pas de conteneur h-screen + overflow) : sur
    // mobile, c'est ce qui permet à la barre d'adresse de se replier et au
    // scroll inertiel / « tap pour remonter » de fonctionner.
    <div className="min-h-dvh bg-gray-50 lg:flex">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-20 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        aria-label="Navigation principale"
        className={`
          fixed inset-y-0 left-0 z-30 flex w-64 flex-col bg-surface shadow-lg
          pb-[env(safe-area-inset-bottom)] transition-transform duration-200 ease-in-out
          lg:sticky lg:top-0 lg:h-dvh lg:shrink-0 lg:translate-x-0
          ${sidebarOpen ? 'translate-x-0' : '-translate-x-full'}
        `}
      >
        {/* Logo */}
        <div className="flex min-h-16 items-center gap-2 border-b px-6 pt-[env(safe-area-inset-top)]">
          <img src="/favicon.svg" alt="" className="h-8 w-8" />
          <span className="text-xl font-bold text-gray-900">Omni Eye</span>
          <AppVersion className="ml-auto" />
        </div>

        {/* Navigation */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 scrollbar-thin">
          <NavLink to="/dashboard" onClick={() => setSidebarOpen(false)} className={navLinkClass}>
            <span>📊</span>
            Dashboard
          </NavLink>
          <NavLink to="/agenda" onClick={() => setSidebarOpen(false)} className={navLinkClass}>
            <span>📅</span>
            Agenda
          </NavLink>
          <NavLink to="/bookmarks" onClick={() => setSidebarOpen(false)} className={navLinkClass}>
            <span>🔖</span>
            Favoris
          </NavLink>
          <NavLink
            to="/goals"
            data-accent="GOALS"
            onClick={() => setSidebarOpen(false)}
            className={navLinkClass}
          >
            <span>🎯</span>
            Objectifs
          </NavLink>
          <NavLink to="/integrations" onClick={() => setSidebarOpen(false)} className={navLinkClass}>
            <span>🔌</span>
            Connexions
          </NavLink>

          <div className="my-3 px-3 text-xs font-semibold uppercase tracking-wider text-gray-400">
            Domaines
          </div>

          {NAV_DOMAINS.map((domain) => (
            <NavLink
              key={domain}
              to={DOMAIN_PATHS[domain]}
              data-accent={domain}
              onClick={() => setSidebarOpen(false)}
              className={navLinkClass}
            >
              <span>{DOMAIN_ICONS[domain]}</span>
              {DOMAIN_LABELS[domain]}
              <CountBadge count={tasks[domain] ?? 0} label={tasks[domain] === 1 ? 'tâche à faire' : 'tâches à faire'} className="ml-auto" />
            </NavLink>
          ))}
        </nav>

        {/* User footer */}
        <div className="space-y-3 border-t p-4">
          <ThemeToggle />
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-full bg-brand-100 text-sm font-medium text-brand-700">
              {user?.email?.[0]?.toUpperCase() ?? 'U'}
            </div>
            <div className="min-w-0 flex-1">
              <p className="truncate text-xs text-gray-500">{user?.email}</p>
            </div>
            <button
              onClick={() => void signOut()}
              className="icon-btn hover:text-gray-600"
              title="Se déconnecter"
              aria-label="Se déconnecter"
            >
              <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
              </svg>
            </button>
          </div>
        </div>
      </aside>

      {/* Main content */}
      <div className="min-w-0 flex-1">
        {/* Barre du haut, collante : menu (mobile) et notifications */}
        <header className="sticky top-0 z-10 flex min-h-14 items-center gap-2 border-b bg-surface/95 px-2 pt-[env(safe-area-inset-top)] backdrop-blur lg:min-h-12 lg:px-8">
          <button
            onClick={() => setSidebarOpen(true)}
            className="icon-btn text-gray-500 lg:hidden"
            aria-label="Ouvrir le menu"
            aria-expanded={sidebarOpen}
          >
            <svg className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <span className="text-lg font-semibold lg:hidden">Omni Eye</span>
          <AppVersion className="lg:hidden" />
          <div className="ml-auto">
            <NotificationCenter notifications={notifications} isLoading={isLoading} isPartial={isPartial} />
          </div>
        </header>

        {/* Page outlet */}
        <main className="mx-auto max-w-6xl p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] md:p-6 lg:p-8">
          <Outlet />
        </main>
      </div>
    </div>
  )
}
