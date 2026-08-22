// frontend/src/components/domain/SportEntryForm.tsx
import { FormEvent, useState } from 'react'
import { useCreateEntry } from '@/hooks/useEntries'

export type SportIntensity = 'low' | 'medium' | 'high'

export interface SportMetrics {
  [key: string]: unknown
  activity: string
  durationMin: number
  intensity: SportIntensity
}

const INTENSITY_LABELS: Record<SportIntensity, string> = {
  low: 'Faible',
  medium: 'Modérée',
  high: 'Élevée',
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10)
}

export function SportEntryForm() {
  const createEntry = useCreateEntry()

  const [date, setDate] = useState(todayIsoDate())
  const [activity, setActivity] = useState('')
  const [durationMin, setDurationMin] = useState('')
  const [intensity, setIntensity] = useState<SportIntensity>('medium')
  const [notes, setNotes] = useState('')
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
      activity: activity.trim(),
      durationMin: duration,
      intensity,
    }

    try {
      await createEntry.mutateAsync({
        domain: 'SPORT',
        date,
        metrics,
        notes: notes.trim() || undefined,
      })
      setActivity('')
      setDurationMin('')
      setIntensity('medium')
      setNotes('')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création')
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4 rounded-xl bg-white p-5 shadow-sm ring-1 ring-gray-100"
    >
      <h2 className="text-sm font-semibold uppercase tracking-wider text-gray-500">
        Nouvelle séance
      </h2>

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
            className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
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
            className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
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
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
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
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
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
          Notes (optionnel)
        </label>
        <textarea
          id="sport-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </div>

      {error && (
        <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <button
        type="submit"
        disabled={createEntry.isPending}
        className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:opacity-60"
      >
        {createEntry.isPending ? 'Enregistrement…' : 'Enregistrer la séance'}
      </button>
    </form>
  )
}
