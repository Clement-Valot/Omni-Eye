// frontend/src/components/domain/HealthEntryForm.tsx
import { FormEvent, useState } from 'react'
import { useCreateEntry } from '@/hooks/useEntries'

export interface HealthMetrics {
  [key: string]: unknown
  sleepHours: number
  energyLevel: number // 1 (très faible) à 5 (excellent)
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10)
}

export function HealthEntryForm() {
  const createEntry = useCreateEntry()

  const [date, setDate] = useState(todayIsoDate())
  const [sleepHours, setSleepHours] = useState('')
  const [energyLevel, setEnergyLevel] = useState(3)
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    const hours = Number(sleepHours)
    if (!Number.isFinite(hours) || hours < 0 || hours > 24) {
      setError('Les heures de sommeil doivent être un nombre entre 0 et 24')
      return
    }

    const metrics: HealthMetrics = { sleepHours: hours, energyLevel }

    try {
      await createEntry.mutateAsync({
        domain: 'HEALTH',
        date,
        metrics,
        notes: notes.trim() || undefined,
      })
      setSleepHours('')
      setEnergyLevel(3)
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
        Nouvelle entrée
      </h2>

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
            className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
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
            step={0.5}
            required
            value={sleepHours}
            onChange={(e) => setSleepHours(e.target.value)}
            placeholder="7.5"
            className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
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
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </div>

      {error && <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <button
        type="submit"
        disabled={createEntry.isPending}
        className="w-full rounded-lg bg-brand-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-brand-700 focus:outline-none focus:ring-2 focus:ring-brand-500 focus:ring-offset-2 disabled:opacity-60"
      >
        {createEntry.isPending ? 'Enregistrement…' : 'Enregistrer'}
      </button>
    </form>
  )
}
