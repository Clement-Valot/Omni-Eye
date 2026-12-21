// frontend/src/components/domain/NutritionEntryForm.tsx
import { FormEvent, useState } from 'react'
import { useSaveEntry } from '@/hooks/useEntries'
import type { Entry } from '@/types'
import { metricInput, metricString } from '@/utils/metrics'
import { localIsoDate } from '@/utils/date'

export interface NutritionMetrics {
  [key: string]: unknown
  meal: string
  calories?: number
  waterGlasses?: number
}

export function NutritionEntryForm({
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
  const [meal, setMeal] = useState(metricString(m, 'meal'))
  const [calories, setCalories] = useState(metricInput(m, 'calories'))
  const [waterGlasses, setWaterGlasses] = useState(metricInput(m, 'waterGlasses'))
  const [notes, setNotes] = useState(entry?.notes ?? '')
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
      await saveEntry.save({
        domain: 'NUTRITION',
        date,
        metrics,
        notes: notes.trim() || undefined,
      })
      setMeal('')
      setCalories('')
      setWaterGlasses('')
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
        <label htmlFor="nutrition-date" className="block text-sm font-medium text-gray-700">
          Date
        </label>
        <input
          id="nutrition-date"
          type="date"
          required
          value={date}
          onChange={(e) => setDate(e.target.value)}
          className="mt-1 block w-full form-field"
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
          className="mt-1 block w-full form-field"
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
            className="mt-1 block w-full form-field"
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
            className="mt-1 block w-full form-field"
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
