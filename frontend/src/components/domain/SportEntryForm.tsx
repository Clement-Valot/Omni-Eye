// frontend/src/components/domain/SportEntryForm.tsx
import { FormEvent, useState } from 'react'
import { useSaveEntry } from '@/hooks/useEntries'
import type { Entry } from '@/types'
import { metricInput, metricString } from '@/utils/metrics'
import { localIsoDate } from '@/utils/date'

export type SportIntensity = 'low' | 'medium' | 'high'

export interface SportMetrics {
  [key: string]: unknown
  activity: string
  durationMin: number
  intensity: SportIntensity
  // Posés par la synchro Garmin, non saisissables.
  distanceKm?: number
  calories?: number
  averageHr?: number
}

const INTENSITY_LABELS: Record<SportIntensity, string> = {
  low: 'Faible',
  medium: 'Modérée',
  high: 'Élevée',
}

export function SportEntryForm({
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
  const [activity, setActivity] = useState(metricString(m, 'activity'))
  const [durationMin, setDurationMin] = useState(metricInput(m, 'durationMin'))
  const [intensity, setIntensity] = useState<SportIntensity>(
    metricString(m, 'intensity', 'medium') as SportIntensity,
  )
  const [notes, setNotes] = useState(entry?.notes ?? '')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    const duration = Number(durationMin)
    if (!activity.trim()) {
      setError('Indique une activité')
      return
    }
    if (!Number.isFinite(duration) || duration <= 0) {
      setError('La durée doit être un nombre de minutes positif')
      return
    }

    const metrics: SportMetrics = {
      ...m, // séries cochées d'une séance de Turabdos, non saisissables ici
      activity: activity.trim(),
      durationMin: duration,
      intensity,
    }

    try {
      await saveEntry.save({
        domain: 'SPORT',
        date,
        metrics,
        notes: notes.trim() || undefined,
      })
      setActivity('')
      setDurationMin('')
      setIntensity('medium')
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
          <label htmlFor="sport-date" className="block text-sm font-medium text-gray-700">
            Date
          </label>
          <input
            id="sport-date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 block w-full form-field"
          />
        </div>

        <div>
          <label htmlFor="sport-duration" className="block text-sm font-medium text-gray-700">
            Durée (min)
          </label>
          <input
            id="sport-duration"
            type="number"
            min={1}
            required
            value={durationMin}
            onChange={(e) => setDurationMin(e.target.value)}
            placeholder="45"
            className="mt-1 block w-full form-field"
          />
        </div>
      </div>

      <div>
        <label htmlFor="sport-activity" className="block text-sm font-medium text-gray-700">
          Activité
        </label>
        <input
          id="sport-activity"
          type="text"
          required
          value={activity}
          onChange={(e) => setActivity(e.target.value)}
          placeholder="Course à pied, muscu, natation…"
          className="mt-1 block w-full form-field"
        />
      </div>

      <div>
        <label htmlFor="sport-intensity" className="block text-sm font-medium text-gray-700">
          Intensité
        </label>
        <select
          id="sport-intensity"
          value={intensity}
          onChange={(e) => setIntensity(e.target.value as SportIntensity)}
          className="mt-1 block w-full form-field"
        >
          {(Object.keys(INTENSITY_LABELS) as SportIntensity[]).map((value) => (
            <option key={value} value={value}>
              {INTENSITY_LABELS[value]}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="sport-notes" className="block text-sm font-medium text-gray-700">
          Commentaire (optionnel)
        </label>
        <textarea
          id="sport-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={4}
          maxLength={2000}
          placeholder="Ressenti, douleurs, séries réduites, exercices adaptés…"
          className="mt-1 block w-full form-field"
        />
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <button
        type="submit"
        disabled={saveEntry.isPending}
        className="w-full rounded-lg btn-primary px-4 py-2.5"
      >
        {saveEntry.isPending
          ? 'Enregistrement…'
          : saveEntry.isEditing
            ? 'Enregistrer les modifications'
            : 'Enregistrer la séance'}
      </button>
    </form>
  )
}
