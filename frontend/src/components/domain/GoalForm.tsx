// frontend/src/components/domain/GoalForm.tsx
import { FormEvent, useState } from 'react'
import { useCreateGoal, useUpdateGoal } from '@/hooks/useGoals'
import { DOMAINS, DOMAIN_ICONS, DOMAIN_LABELS, type Domain, type Goal } from '@/types'

export function GoalForm({
  onSuccess,
  goal,
}: {
  onSuccess?: () => void
  // Objectif à modifier ; absent = création.
  goal?: Goal
}) {
  const createGoal = useCreateGoal()
  const updateGoal = useUpdateGoal()
  const isPending = createGoal.isPending || updateGoal.isPending

  const [domain, setDomain] = useState<Domain>(goal?.domain ?? 'SPORT')
  const [title, setTitle] = useState(goal?.title ?? '')
  const [targetValue, setTargetValue] = useState(
    goal?.targetValue != null ? String(goal.targetValue) : '',
  )
  const [unit, setUnit] = useState(goal?.unit ?? '')
  const [deadline, setDeadline] = useState(goal?.deadline?.slice(0, 10) ?? '')
  const [description, setDescription] = useState(goal?.description ?? '')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!title.trim()) {
      setError('Donne un intitulé à ton objectif')
      return
    }
    const target = targetValue.trim() === '' ? null : Number(targetValue)
    if (target !== null && (!Number.isFinite(target) || target <= 0)) {
      setError('La cible doit être un nombre positif (ou vide pour un objectif oui/non)')
      return
    }

    const input = {
      domain,
      title: title.trim(),
      targetValue: target,
      unit: target !== null ? unit.trim() || null : null,
      deadline: deadline || null,
      description: description.trim() || null,
    }

    try {
      if (goal) {
        // La progression est conservée ; elle repart de 0 si l'objectif
        // devient chiffré, et disparaît s'il devient binaire.
        await updateGoal.mutateAsync({
          id: goal.id,
          input: { ...input, currentValue: target === null ? null : (goal.currentValue ?? 0) },
        })
        onSuccess?.()
        return
      }
      await createGoal.mutateAsync(input)
      setTitle('')
      setTargetValue('')
      setUnit('')
      setDeadline('')
      setDescription('')
      onSuccess?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : "Erreur lors de l'enregistrement")
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4"
    >

      <div>
        <label htmlFor="goal-title" className="block text-sm font-medium text-gray-700">
          Intitulé
        </label>
        <input
          id="goal-title"
          type="text"
          required
          maxLength={120}
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Courir 100 km ce trimestre"
          className="mt-1 block w-full form-field"
        />
      </div>

      <div>
        <label htmlFor="goal-domain" className="block text-sm font-medium text-gray-700">
          Domaine
        </label>
        <select
          id="goal-domain"
          value={domain}
          onChange={(e) => setDomain(e.target.value as Domain)}
          className="mt-1 block w-full form-field"
        >
          {DOMAINS.map((d) => (
            <option key={d} value={d}>
              {DOMAIN_ICONS[d]} {DOMAIN_LABELS[d]}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="goal-target" className="block text-sm font-medium text-gray-700">
            Cible
          </label>
          <input
            id="goal-target"
            type="number"
            inputMode="decimal"
            min={0}
            step="any"
            value={targetValue}
            onChange={(e) => setTargetValue(e.target.value)}
            placeholder="100"
            className="mt-1 block w-full form-field"
          />
        </div>
        <div>
          <label htmlFor="goal-unit" className="block text-sm font-medium text-gray-700">
            Unité
          </label>
          <input
            id="goal-unit"
            type="text"
            maxLength={20}
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            disabled={targetValue.trim() === ''}
            placeholder="km"
            className="mt-1 block w-full form-field disabled:opacity-50"
          />
        </div>
      </div>
      <p className="-mt-2 text-xs text-gray-400">
        Laisse la cible vide pour un objectif à cocher (oui / non).
      </p>

      <div>
        <label htmlFor="goal-deadline" className="block text-sm font-medium text-gray-700">
          Échéance (optionnel)
        </label>
        <input
          id="goal-deadline"
          type="date"
          value={deadline}
          onChange={(e) => setDeadline(e.target.value)}
          className="mt-1 block w-full form-field"
        />
      </div>

      <div>
        <label htmlFor="goal-description" className="block text-sm font-medium text-gray-700">
          Pourquoi / comment (optionnel)
        </label>
        <textarea
          id="goal-description"
          rows={2}
          maxLength={1000}
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          className="mt-1 block w-full form-field"
        />
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <button type="submit" disabled={isPending} className="btn-primary w-full px-4 py-2.5">
        {isPending ? 'Enregistrement…' : goal ? 'Enregistrer les modifications' : "Créer l'objectif"}
      </button>
    </form>
  )
}
