// frontend/src/components/domain/HealthEntryForm.tsx
import { FormEvent, useState } from 'react'
import { useSaveEntry } from '@/hooks/useEntries'
import type { Entry } from '@/types'
import { metricInput, metricNumber } from '@/utils/metrics'
import { localIsoDate } from '@/utils/date'

export interface HealthMetrics {
  [key: string]: unknown
  // Tout est facultatif sur une journée importée.
  sleepHours?: number
  weightKg?: number
  bodyFatPct?: number
  steps?: number
  restingHr?: number
  energyLevel?: number // 1 (très faible) à 5 (excellent)
}

export function HealthEntryForm({
  onSuccess,
  entry,
}: {
  onSuccess?: () => void
  // Entrée à modifier ; absente = création.
  entry?: Entry
}) {
  const saveEntry = useSaveEntry(entry)
  const m = entry?.metrics

  const [date, setDate] = useState(entry?.date.slice(0, 10) ?? localIsoDate())
  const [sleepHours, setSleepHours] = useState(metricInput(m, 'sleepHours'))
  const [energyLevel, setEnergyLevel] = useState(metricNumber(m, 'energyLevel', 3))
  const [notes, setNotes] = useState(entry?.notes ?? '')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    const hours = sleepHours === '' ? undefined : Number(sleepHours)
    if (hours !== undefined && (!Number.isFinite(hours) || hours < 0 || hours > 24)) {
      setError('Les heures de sommeil doivent être un nombre entre 0 et 24')
      return
    }

    const metrics: HealthMetrics = { ...(hours !== undefined && { sleepHours: hours }), energyLevel }

    try {
      await saveEntry.save({
        domain: 'HEALTH',
        date,
        metrics,
        notes: notes.trim() || undefined,
      })
      setSleepHours('')
      setEnergyLevel(3)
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

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="health-date" className="block text-sm font-medium text-gray-700">
            Date
          </label>
          <input
            id="health-date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 block w-full form-field"
          />
        </div>

        <div>
          <label htmlFor="health-sleep" className="block text-sm font-medium text-gray-700">
            Sommeil (h)
          </label>
          <input
            id="health-sleep"
            type="number"
            min={0}
            max={24}
            step={0.1}
            // Une journée importée peut n'avoir que des pas ou une pesée.
            required={!entry?.source}
            value={sleepHours}
            onChange={(e) => setSleepHours(e.target.value)}
            placeholder="7.5"
            className="mt-1 block w-full form-field"
          />
        </div>
      </div>

      <div>
        <label htmlFor="health-energy" className="block text-sm font-medium text-gray-700">
          Énergie / humeur — {energyLevel}/5
        </label>
        <input
          id="health-energy"
          type="range"
          min={1}
          max={5}
          step={1}
          value={energyLevel}
          onChange={(e) => setEnergyLevel(Number(e.target.value))}
          className="mt-2 block w-full accent-brand-600"
        />
        <div className="mt-1 flex justify-between text-xs text-gray-400">
          <span>Très faible</span>
          <span>Excellente</span>
        </div>
      </div>

      <div>
        <label htmlFor="health-notes" className="block text-sm font-medium text-gray-700">
          Notes (optionnel)
        </label>
        <textarea
          id="health-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="mt-1 block w-full form-field"
        />
      </div>

      {error && <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <button
        type="submit"
        disabled={saveEntry.isPending}
        className="w-full rounded-lg btn-primary px-4 py-2.5"
      >
        {saveEntry.isPending
          ? 'Enregistrement…'
          : saveEntry.isEditing
            ? 'Enregistrer les modifications'
            : 'Enregistrer'}
      </button>
    </form>
  )
}
