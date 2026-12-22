// frontend/src/pages/GoalsPage.tsx
import { useState } from 'react'
import { GoalForm } from '@/components/domain/GoalForm'
import { Modal } from '@/components/ui/Modal'
import { PageHeader } from '@/components/ui/PageHeader'
import { GoalCard } from '@/components/domain/GoalCard'
import { useGoals } from '@/hooks/useGoals'
import type { Goal } from '@/types'

export function GoalsPage() {
  const { data, isLoading, isError } = useGoals()
  const [showCompleted, setShowCompleted] = useState(false)
  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Goal | null>(null)

  const goals = data?.data ?? []
  const active = goals.filter((g) => !g.isCompleted)
  const completed = goals.filter((g) => g.isCompleted)

  return (
    <div className="space-y-6">
      <PageHeader
        accent="GOALS"
        title="🎯 Objectifs"
        subtitle="Ta feuille de route, tous domaines confondus"
        actionLabel="Nouvel objectif"
        onAction={() => setFormOpen(true)}
      />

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

        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {active.map((goal) => (
            <GoalCard key={goal.id} goal={goal} onEdit={setEditing} />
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
              <div className="mt-3 grid grid-cols-1 gap-3 lg:grid-cols-2">
                {completed.map((goal) => (
                  <GoalCard key={goal.id} goal={goal} onEdit={setEditing} />
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      <Modal open={formOpen} onClose={() => setFormOpen(false)} title="Nouvel objectif">
        <GoalForm onSuccess={() => setFormOpen(false)} />
      </Modal>

      <Modal open={editing !== null} onClose={() => setEditing(null)} title="Modifier l'objectif">
        {editing && <GoalForm key={editing.id} goal={editing} onSuccess={() => setEditing(null)} />}
      </Modal>
    </div>
  )
}
