// frontend/src/components/domain/nutrition/MealForm.tsx
//
// Change ce qui est mangé à un repas : une recette, ou un plat hors catalogue.
import { useState, type FormEvent } from 'react'
import { useRemoveMeal, useSaveMeal } from '@/hooks/useNutrition'
import type { FreeMeal, Meal, Moment, Recipe } from '@/types/nutrition'
import { formatDay, localIsoDate } from '@/utils/date'
import { mealName, momentLabel, plain } from '@/utils/nutrition'

interface MealFormProps {
  date: string
  moment: Moment
  meal?: Meal
  recipes: Recipe[]
  onClose: () => void
}

const VALUES: { key: Exclude<keyof FreeMeal, 'nom'>; label: string }[] = [
  { key: 'kcal', label: 'Calories (kcal)' },
  { key: 'proteines', label: 'Protéines (g)' },
  { key: 'glucides', label: 'Glucides (g)' },
  { key: 'lipides', label: 'Lipides (g)' },
]
const SUGGESTIONS = ['Restaurant', 'Fast-food', 'Pizza', 'Chez des amis', 'Rien mangé']

export function MealForm({ date, moment, meal, recipes, onClose }: MealFormProps) {
  const save = useSaveMeal()
  const remove = useRemoveMeal()
  const [free, setFree] = useState(meal?.libre != null)
  const [search, setSearch] = useState('')
  const [recipe, setRecipe] = useState(meal?.recette ?? null)
  const [nom, setNom] = useState(meal?.libre?.nom ?? '')
  const [values, setValues] = useState(() => Object.fromEntries(VALUES.map(({ key }) => [key, String(meal?.libre?.[key] ?? '')])) as Record<(typeof VALUES)[number]['key'], string>)
  const [personnes, setPersonnes] = useState(String(meal?.personnes ?? 1))
  const error = save.error ?? remove.error
  const results = recipes.filter((candidate) => (!candidate.archivee || candidate.id === recipe) && plain(candidate.nom).includes(plain(search)))
  const planned = meal && date >= localIsoDate()

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    const nothing = nom.trim() === 'Rien mangé'
    const number = (value: string): number | null => (value.trim() === '' ? (nothing ? 0 : null) : Number(value))
    save.mutate(
      {
        date,
        moment,
        meal: free
          ? {
              recette: null,
              libre: { nom: nom.trim(), kcal: number(values.kcal), proteines: number(values.proteines), glucides: number(values.glucides), lipides: number(values.lipides) },
              personnes: 1,
            }
          : { recette: recipe, libre: null, personnes: Number(personnes) },
      },
      { onSuccess: onClose },
    )
  }

  const choice = (value: boolean, label: string) => (
    <button
      type="button"
      role="radio"
      aria-checked={free === value}
      onClick={() => setFree(value)}
      className={`min-h-10 flex-1 rounded-md px-3 text-sm font-medium ${free === value ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'}`}
    >
      {label}
    </button>
  )

  return (
    <form onSubmit={handleSubmit} className="space-y-4 text-sm text-gray-700">
      <p>
        <span className="inline-block first-letter:uppercase">{formatDay(date, { weekday: 'long', day: 'numeric', month: 'long' })}</span>, {momentLabel(moment).toLowerCase()}
        {meal && ` : ${mealName(meal, new Map(recipes.map((item) => [item.id, item])))}`}
      </p>
      <div role="radiogroup" aria-label="Type de plat" className="flex rounded-lg bg-gray-100 p-1">
        {choice(false, 'Une recette')}
        {choice(true, 'Autre chose')}
      </div>
      {free ? (
        <div className="grid grid-cols-2 gap-3 text-xs text-gray-600">
          <label className="col-span-2">
            Ce que tu as mangé
            <input required maxLength={120} pattern=".*\S.*" list="repas-libres" value={nom} onChange={(event) => setNom(event.target.value)} className="form-field mt-1 w-full" />
            <datalist id="repas-libres">
              {SUGGESTIONS.map((label) => (
                <option key={label} value={label} />
              ))}
            </datalist>
          </label>
          <p className="col-span-2">Estimation facultative. Sans calories, ce repas ne compte pas dans tes apports.</p>
          {VALUES.map(({ key, label }) => (
            <label key={key}>
              {label}
              <input
                type="number"
                min={0}
                max={key === 'kcal' ? 10000 : 1000}
                step="any"
                value={values[key]}
                onChange={(event) => setValues({ ...values, [key]: event.target.value })}
                className="form-field mt-1 w-full"
              />
            </label>
          ))}
        </div>
      ) : (
        <>
          <input type="search" aria-label="Chercher une recette" placeholder="Chercher une recette…" value={search} onChange={(event) => setSearch(event.target.value)} className="form-field w-full" />
          <div role="radiogroup" aria-label="Recette" className="scrollbar-thin max-h-64 overflow-y-auto rounded-lg ring-1 ring-gray-200">
            {results.map(({ id, nom: name, apports, batch }) => (
              <label key={id} className={`flex min-h-10 cursor-pointer items-center gap-3 px-3 py-1.5 ${recipe === id ? 'bg-accent/30' : 'hover:bg-gray-100'}`}>
                <input type="radio" name="recette" checked={recipe === id} onChange={() => setRecipe(id)} className="h-4 w-4 accent-brand-600" />
                <span className="min-w-0 flex-1">{name}</span>
                <span className="shrink-0 text-xs text-gray-500">
                  {batch && 'Batch · '}
                  {Math.round(apports.kcal)} kcal
                </span>
              </label>
            ))}
            {results.length === 0 && <p className="p-3 text-gray-600">Aucune recette.</p>}
          </div>
          <label className="flex items-center gap-3">
            Personnes à table
            <input required type="number" min={1} max={20} value={personnes} onChange={(event) => setPersonnes(event.target.value)} className="form-field w-20 py-1.5" />
          </label>
        </>
      )}
      {error && (
        <p role="alert" className="text-red-600">
          {error.message}
        </p>
      )}
      <div className="flex flex-wrap items-center justify-end gap-2">
        {meal && (
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => remove.mutate({ date, moment }, { onSuccess: onClose })}
            className="mr-auto min-h-8 font-medium text-red-600 underline disabled:opacity-60"
          >
            {planned ? 'Retirer du menu' : "Retirer de l'historique"}
          </button>
        )}
        <button type="button" onClick={onClose} className="px-3 py-2 text-gray-600 hover:text-gray-900">
          Annuler
        </button>
        <button type="submit" disabled={save.isPending || (!free && recipe === null)} className="btn-primary px-4 py-2">
          Enregistrer
        </button>
      </div>
    </form>
  )
}
