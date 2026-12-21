// frontend/src/components/domain/GoalForm.tsx
import { FormEvent, useState } from 'react'
import { useCreateGoal } from '@/hooks/useGoals'
import { DOMAINS, DOMAIN_ICONS, DOMAIN_LABELS, type Domain } from '@/types'

export function GoalForm() {
  const createGoal = useCreateGoal()

  const [domain, setDomain] = useState<Domain>('SPORT')
  const [title, setTitle] = useState('')
  const [targetValue, setTargetValue] = useState('')
  const [unit, setUnit] = useState('')
  const [deadline, setDeadline] = useState('')
  const [description, setDescription] = useState('')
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

    try {
      await createGoal.mutateAsync({
        domain,
        title: title.trim(),
        targetValue: target,
        unit: target !== null ? unit.trim() || null : null,
        deadline: deadline || null,
        description: description.trim() || null,
      })
      setTitle('')
      setTargetValue('')
      setUnit('')
      setDeadline('')
      setDescription('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création')
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4 rounded-xl bg-surface p-5 shadow-sm ring-1 ring-gray-100"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500">
        Nouvel objectif
      </h2>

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

      <button type="submit" disabled={createGoal.isPending} className="btn-primary w-full px-4 py-2.5">
        {createGoal.isPending ? 'Enregistrement…' : "Créer l'objectif"}
      </button>
    </form>
  )
}
