// frontend/src/components/domain/NutritionEntryForm.tsx
import { FormEvent, useState } from 'react'
import { useCreateEntry } from '@/hooks/useEntries'

export interface NutritionMetrics {
  [key: string]: unknown
  meal: string
  calories?: number
  waterGlasses?: number
}

function todayIsoDate(): string {
  return new Date().toISOString().slice(0, 10)
}

export function NutritionEntryForm() {
  const createEntry = useCreateEntry()

  const [date, setDate] = useState(todayIsoDate())
  const [meal, setMeal] = useState('')
  const [calories, setCalories] = useState('')
  const [waterGlasses, setWaterGlasses] = useState('')
  const [notes, setNotes] = useState('')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    if (!meal.trim()) {
      setError('Décris ce que tu as mangé ou bu')
      return
    }

    const metrics: NutritionMetrics = { meal: meal.trim() }
    if (calories.trim() !== '') {
      const cal = Number(calories)
      if (!Number.isFinite(cal) || cal < 0) {
        setError('Les calories doivent être un nombre positif')
        return
      }
      metrics.calories = cal
    }
    if (waterGlasses.trim() !== '') {
      const glasses = Number(waterGlasses)
      if (!Number.isFinite(glasses) || glasses < 0) {
        setError("Le nombre de verres d'eau doit être un nombre positif")
        return
      }
      metrics.waterGlasses = glasses
    }

    try {
      await createEntry.mutateAsync({
        domain: 'NUTRITION',
        date,
        metrics,
        notes: notes.trim() || undefined,
      })
      setMeal('')
      setCalories('')
      setWaterGlasses('')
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
        Nouvelle prise alimentaire
      </h2>

      <div>
        <label htmlFor="nutrition-date" className="block text-sm font-medium text-gray-700">
          Date
        </label>
        <input
          id="nutrition-date"
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </div>

      <div>
        <label htmlFor="nutrition-meal" className="block text-sm font-medium text-gray-700">
          Repas / prise
        </label>
        <input
          id="nutrition-meal"
          type="text"
          required
          value={meal}
          onChange={(e) => setMeal(e.target.value)}
          placeholder="Déjeuner, collation, verre d'eau…"
          className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="nutrition-calories" className="block text-sm font-medium text-gray-700">
            Calories (optionnel)
          </label>
          <input
            id="nutrition-calories"
            type="number"
            min={0}
            value={calories}
            onChange={(e) => setCalories(e.target.value)}
            placeholder="650"
            className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
        </div>

        <div>
          <label htmlFor="nutrition-water" className="block text-sm font-medium text-gray-700">
            Verres d'eau (optionnel)
          </label>
          <input
            id="nutrition-water"
            type="number"
            min={0}
            value={waterGlasses}
            onChange={(e) => setWaterGlasses(e.target.value)}
            placeholder="2"
            className="mt-1 block w-full rounded-lg border border-gray-300 px-3 py-2 text-sm shadow-sm placeholder:text-gray-400 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
          />
        </div>
      </div>

      <div>
        <label htmlFor="nutrition-notes" className="block text-sm font-medium text-gray-700">
          Notes (optionnel)
        </label>
        <textarea
          id="nutrition-notes"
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
