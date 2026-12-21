// frontend/src/components/domain/ActivityEntryForm.tsx
import { FormEvent, useState } from 'react'
import { useSaveEntry } from '@/hooks/useEntries'
import type { Entry } from '@/types'
import { metricInput, metricNumber, metricString } from '@/utils/metrics'
import { localIsoDate } from '@/utils/date'
import type { ActivityDomainConfig, ActivityMetrics } from './activityDomains'

export function ActivityEntryForm({
  config,
  onSuccess,
  entry,
}: {
  config: ActivityDomainConfig
  onSuccess?: () => void
  // Entrée à modifier ; absente = création.
  entry?: Entry
}) {
  const saveEntry = useSaveEntry(entry)
  const m = entry?.metrics
  const id = (field: string) => `${config.domain.toLowerCase()}-${field}`

  const [date, setDate] = useState(entry?.date.slice(0, 10) ?? localIsoDate())
  const [activity, setActivity] = useState(metricString(m, 'activity'))
  const [category, setCategory] = useState(metricString(m, 'category', config.defaultCategory))
  const [durationMin, setDurationMin] = useState(metricInput(m, 'durationMin'))
  const [rating, setRating] = useState(metricNumber(m, 'rating', 4))
  const [cost, setCost] = useState(metricInput(m, 'cost').replace('.', ','))
  const [notes, setNotes] = useState(entry?.notes ?? '')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!activity.trim()) {
      setError(`Renseigne le champ « ${config.activityLabel} »`)
      return
    }
    const duration = durationMin.trim() === '' ? undefined : Number(durationMin)
    if (duration !== undefined && (!Number.isFinite(duration) || duration <= 0)) {
      setError('La durée doit être un nombre de minutes positif')
      return
    }
    const amount = cost.trim() === '' ? undefined : Number(cost.replace(',', '.'))
    if (amount !== undefined && (!Number.isFinite(amount) || amount < 0)) {
      setError('Le coût doit être un montant positif')
      return
    }

    const metrics: ActivityMetrics = {
      activity: activity.trim(),
      category,
      ...(duration !== undefined && { durationMin: duration }),
      ...(config.extra === 'rating' && { rating }),
      ...(config.extra === 'cost' && amount !== undefined && { cost: amount }),
    }

    try {
      await saveEntry.save({
        domain: config.domain,
        date,
        metrics,
        notes: notes.trim() || undefined,
      })
      setActivity('')
      setDurationMin('')
      setRating(4)
      setCost('')
      setNotes('')
      onSuccess?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création')
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4"
    >
      <div>
        <label htmlFor={id('activity')} className="block text-sm font-medium text-gray-700">
          {config.activityLabel}
        </label>
        <input
          id={id('activity')}
          type="text"
          required
          value={activity}
          onChange={(e) => setActivity(e.target.value)}
          placeholder={config.activityPlaceholder}
          className="mt-1 block w-full form-field"
        />
      </div>

      <div>
        <label htmlFor={id('category')} className="block text-sm font-medium text-gray-700">
          Catégorie
        </label>
        <select
          id={id('category')}
          value={category}
          onChange={(e) => setCategory(e.target.value)}
          className="mt-1 block w-full form-field"
        >
          {Object.entries(config.categories).map(([value, label]) => (
            <option key={value} value={value}>
              {label}
            </option>
          ))}
        </select>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor={id('date')} className="block text-sm font-medium text-gray-700">
            Date
          </label>
          <input
            id={id('date')}
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 block w-full form-field"
          />
        </div>
        <div>
          <label htmlFor={id('duration')} className="block text-sm font-medium text-gray-700">
            Durée (min)
          </label>
          <input
            id={id('duration')}
            type="number"
            min={1}
            value={durationMin}
            onChange={(e) => setDurationMin(e.target.value)}
            placeholder="Optionnel"
            className="mt-1 block w-full form-field"
          />
        </div>
      </div>

      {config.extra === 'rating' && (
        <div>
          <label htmlFor={id('rating')} className="block text-sm font-medium text-gray-700">
            Plaisir — {rating}/5
          </label>
          <input
            id={id('rating')}
            type="range"
            min={1}
            max={5}
            step={1}
            value={rating}
            onChange={(e) => setRating(Number(e.target.value))}
            className="mt-2 block w-full accent-brand-600"
          />
          <div className="mt-1 flex justify-between text-xs text-gray-400">
            <span>Bof</span>
            <span>Génial</span>
          </div>
        </div>
      )}

      {config.extra === 'cost' && (
        <div>
          <label htmlFor={id('cost')} className="block text-sm font-medium text-gray-700">
            Coût (€, optionnel)
          </label>
          <input
            id={id('cost')}
            type="text"
            inputMode="decimal"
            value={cost}
            onChange={(e) => setCost(e.target.value)}
            placeholder="0"
            className="mt-1 block w-full form-field"
          />
        </div>
      )}

      <div>
        <label htmlFor={id('notes')} className="block text-sm font-medium text-gray-700">
          Notes (optionnel)
        </label>
        <textarea
          id={id('notes')}
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="mt-1 block w-full form-field"
        />
      </div>

      {error && <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <button type="submit" disabled={saveEntry.isPending} className="w-full btn-primary px-4 py-2.5">
        {saveEntry.isPending
          ? 'Enregistrement…'
          : saveEntry.isEditing
            ? 'Enregistrer les modifications'
            : config.submitLabel}
      </button>
    </form>
  )
}
