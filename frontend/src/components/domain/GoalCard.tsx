// frontend/src/components/domain/GoalCard.tsx
import { FormEvent, useState } from 'react'
import { useDeleteGoal, useUpdateGoal } from '@/hooks/useGoals'
import { daysUntil, formatDay } from '@/utils/date'
import { DOMAIN_ICONS, DOMAIN_LABELS, type Goal } from '@/types'

const numberFormat = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 2 })

export function goalProgress(goal: Goal): number | null {
  if (goal.targetValue === null) return null
  return Math.min(100, Math.max(0, ((goal.currentValue ?? 0) / goal.targetValue) * 100))
}

function DeadlineBadge({ goal }: { goal: Goal }) {
  if (!goal.deadline || goal.isCompleted) return null
  const days = daysUntil(goal.deadline)
  const date = formatDay(goal.deadline, { day: 'numeric', month: 'short' })
  const [label, tone] =
    days < 0
      ? [`En retard · ${date}`, 'bg-red-100 text-red-700']
      : days <= 7
        ? [days === 0 ? "Aujourd'hui" : `J-${days}`, 'bg-amber-100 text-amber-700']
        : [date, 'bg-gray-100 text-gray-600']
  return <span className={`inline-block shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-xs font-medium ${tone}`}>{label}</span>
}

// Compact : version lecture seule pour le dashboard (pas de saisie).
export function GoalCard({
  goal,
  compact = false,
  onEdit,
}: {
  goal: Goal
  compact?: boolean
  // Sans callback, pas de bouton Modifier (dashboard).
  onEdit?: (goal: Goal) => void
}) {
  const updateGoal = useUpdateGoal()
  const deleteGoal = useDeleteGoal()
  const [value, setValue] = useState('')
  const [error, setError] = useState<string | null>(null)

  const progress = goalProgress(goal)
  const unit = goal.unit ? ` ${goal.unit}` : ''

  const save = async (input: Parameters<typeof updateGoal.mutateAsync>[0]['input']) => {
    setError(null)
    try {
      await updateGoal.mutateAsync({ id: goal.id, input })
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Mise à jour impossible')
    }
  }

  const handleProgress = (e: FormEvent) => {
    e.preventDefault()
    const next = Number(value)
    if (value.trim() === '' || !Number.isFinite(next) || next < 0) {
      setError('Saisis une valeur positive')
      return
    }
    setValue('')
    void save({ currentValue: next })
  }

  return (
    <div className={`rounded-lg ring-1 ring-gray-100 ${compact ? 'p-3' : 'p-4'} ${goal.isCompleted ? 'opacity-70' : ''}`}>
      <div className="flex items-start gap-3">
        {!compact && (
          <input
            type="checkbox"
            checked={goal.isCompleted}
            onChange={(e) => void save({ isCompleted: e.target.checked })}
            aria-label={goal.isCompleted ? 'Marquer comme non atteint' : 'Marquer comme atteint'}
            className="mt-0.5 h-5 w-5 shrink-0 cursor-pointer accent-brand-600"
          />
        )}
        <div className="min-w-0 flex-1">
          <p className={`break-words text-sm font-medium text-gray-900 ${goal.isCompleted ? 'line-through' : ''}`}>
            <span className="mr-1.5" title={DOMAIN_LABELS[goal.domain]}>
              {DOMAIN_ICONS[goal.domain]}
            </span>
            {goal.title}
          </p>
          {/* Mobile : badge sous le titre, pour ne pas écraser le titre en colonne étroite */}
          <div className={`mt-1 ${compact ? 'hidden' : 'sm:hidden'}`}>
            <DeadlineBadge goal={goal} />
          </div>
          {!compact && goal.description && (
            <p className="mt-1 break-words text-xs text-gray-500">{goal.description}</p>
          )}
        </div>
        <div className={compact ? '' : 'hidden sm:block'}>
          <DeadlineBadge goal={goal} />
        </div>
        {!compact && onEdit && (
          <button
            type="button"
            onClick={() => onEdit(goal)}
            className="icon-btn -my-1 hover:text-brand-600"
            title="Modifier"
            aria-label="Modifier"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536M4 20h4.586a1 1 0 00.707-.293l10.414-10.414a2 2 0 000-2.828l-1.172-1.172a2 2 0 00-2.828 0L5.293 15.707A1 1 0 005 16.414V20z" />
            </svg>
          </button>
        )}
        {!compact && (
          <button
            type="button"
            onClick={() => void deleteGoal.mutateAsync(goal.id)}
            disabled={deleteGoal.isPending}
            className="icon-btn -my-1 hover:text-red-600"
            title="Supprimer"
            aria-label="Supprimer"
          >
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        )}
      </div>

      {progress !== null && (
        <div className={compact ? 'mt-2' : 'mt-3 sm:pl-8'}>
          <div className="flex items-baseline justify-between text-xs text-gray-500">
            <span>
              {numberFormat.format(goal.currentValue ?? 0)} / {numberFormat.format(goal.targetValue ?? 0)}
              {unit}
            </span>
            <span className="font-medium text-gray-700">{Math.round(progress)} %</span>
          </div>
          <div
            className="mt-1 h-2 overflow-hidden rounded-full bg-gray-100"
            role="progressbar"
            aria-valuenow={Math.round(progress)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label={`Progression : ${goal.title}`}
          >
            <div
              className={`h-full rounded-full transition-[width] ${progress >= 100 ? 'bg-emerald-500' : 'bg-brand-500'}`}
              style={{ width: `${progress}%` }}
            />
          </div>

          {!compact && !goal.isCompleted && (
            <form onSubmit={handleProgress} className="mt-3 flex gap-2">
              <input
                type="number"
                inputMode="decimal"
                min={0}
                step="any"
                value={value}
                onChange={(e) => setValue(e.target.value)}
                placeholder={goal.unit ? `Valeur (${goal.unit})` : "Valeur"}
                aria-label="Nouvelle valeur atteinte"
                className="form-field min-w-0 flex-1 py-1.5"
              />
              <button
                type="submit"
                disabled={updateGoal.isPending}
                className="shrink-0 rounded-lg px-3 text-sm font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50 disabled:opacity-60"
              >
                Mettre à jour
              </button>
            </form>
          )}
          {!compact && !goal.isCompleted && progress >= 100 && (
            <p className="mt-2 text-xs text-emerald-700">Cible atteinte : coche l'objectif pour le clore.</p>
          )}
        </div>
      )}

      {error && <p className="mt-2 text-xs text-red-600">{error}</p>}
    </div>
  )
}
