// frontend/src/pages/GoalsPage.tsx
import { useState } from 'react'
import { GoalForm } from '@/components/domain/GoalForm'
import { GoalCard } from '@/components/domain/GoalCard'
import { useGoals } from '@/hooks/useGoals'

export function GoalsPage() {
  const { data, isLoading, isError } = useGoals()
  const [showCompleted, setShowCompleted] = useState(false)

  const goals = data?.data ?? []
  const active = goals.filter((g) => !g.isCompleted)
  const completed = goals.filter((g) => g.isCompleted)

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-gray-900">🎯 Objectifs</h1>
        <p className="mt-1 text-sm text-gray-500">Ta feuille de route, tous domaines confondus</p>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,360px)_minmax(0,1fr)]">
        <GoalForm />

        <div className="space-y-4 rounded-xl bg-surface p-5 shadow-sm ring-1 ring-gray-100">
          <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500">
            En cours {!isLoading && `(${active.length})`}
          </h2>

          {isLoading && (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-20 animate-pulse rounded-lg bg-gray-100" />
              ))}
            </div>
          )}

          {isError && (
            <p className="text-sm text-red-600">Impossible de charger les objectifs. Réessaie plus tard.</p>
          )}

          {!isLoading && !isError && active.length === 0 && (
            <div className="flex flex-col items-center gap-2 py-8 text-center text-gray-400">
              <span className="text-4xl">🎯</span>
              <p className="text-sm">Aucun objectif en cours</p>
              <p className="text-xs">Fixe-toi une première cible avec le formulaire</p>
            </div>
          )}

          <div className="space-y-3">
            {active.map((goal) => (
              <GoalCard key={goal.id} goal={goal} />
            ))}
          </div>

          {completed.length > 0 && (
            <div className="border-t pt-4">
              <button
                type="button"
                onClick={() => setShowCompleted((v) => !v)}
                aria-expanded={showCompleted}
                className="text-sm font-medium text-gray-500 hover:text-gray-700"
              >
                {showCompleted ? '▾' : '▸'} Atteints ({completed.length})
              </button>
              {showCompleted && (
                <div className="mt-3 space-y-3">
                  {completed.map((goal) => (
                    <GoalCard key={goal.id} goal={goal} />
                  ))}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
