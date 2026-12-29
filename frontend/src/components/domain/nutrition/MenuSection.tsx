// frontend/src/components/domain/nutrition/MenuSection.tsx
import { useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import type { Meal, Moment, Nutrition, Recipe } from '@/types/nutrition'
import { addDays, formatDay, localIsoDate } from '@/utils/date'
import { mealIntake, mealName, momentLabel, MOMENTS, mondayOf, weekDays, weekLabel } from '@/utils/nutrition'
import { MealForm } from './MealForm'
import { NeedsPanel } from './NeedsPanel'
import { RecipeImage } from './RecipeImage'

const HISTORY_STEP = 14
const ARROW = 'flex h-10 w-10 items-center justify-center rounded-lg text-lg text-gray-700 ring-1 ring-gray-200 hover:bg-gray-100'

export function MenuSection({ data }: { data: Nutrition }) {
  const today = localIsoDate()
  const [monday, setMonday] = useState(() => mondayOf(today))
  const [open, setOpen] = useState<{ date: string; moment: Moment } | null>(null)
  const [historySize, setHistorySize] = useState(HISTORY_STEP)

  const recipes = new Map<string, Recipe>(data.recettes.map((recipe) => [recipe.id, recipe]))
  const meals = new Map<string, Meal>(data.repas.map((meal) => [meal.id, meal]))
  const days = weekDays(monday)
  const weekMeals = data.repas.filter(({ date }) => days.includes(date))
  const eaten = data.repas.filter(({ date }) => date < today).reverse()
  // Petit-déjeuner et collation : seulement les semaines où il y en a.
  const moments = MOMENTS.filter(({ key }) => key === 'midi' || key === 'soir' || weekMeals.some(({ moment }) => moment === key))
  const batches = [...new Set(weekMeals.flatMap(({ date, recette, moment }) => (moment === 'midi' && date < addDays(monday, 5) && recette && recipes.get(recette)?.batch ? [recipes.get(recette)!.nom] : [])))]
  const kcal = (meal: Meal): string => {
    const value = mealIntake(meal, recipes)?.kcal
    return value === undefined ? 'Non estimé' : `${Math.round(value)} kcal`
  }

  return (
    <div className="space-y-4">
      <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" aria-label="Semaine précédente" onClick={() => setMonday(addDays(monday, -7))} className={ARROW}>
            ‹
          </button>
          <button type="button" aria-label="Semaine suivante" onClick={() => setMonday(addDays(monday, 7))} className={ARROW}>
            ›
          </button>
          <h2 className="font-semibold text-gray-900">{weekLabel(monday, today)}</h2>
          <div className="ml-auto flex flex-wrap items-center gap-x-4 text-sm font-medium text-brand-700">
            <a href="https://claude.ai/projects" target="_blank" rel="noreferrer" className="inline-flex min-h-10 items-center underline">
              Parler à Bastiéuntigre
            </a>
            <button
              type="button"
              onClick={() => setOpen({ date: days.includes(today) ? today : monday, moment: 'petit-dejeuner' })}
              className="min-h-10 underline"
            >
              Petit-déjeuner ou collation
            </button>
          </div>
        </div>
        {batches.length > 0 && addDays(monday, -1) >= today && (
          <p className="mt-3 text-sm text-gray-700">
            À préparer le dimanche {formatDay(addDays(monday, -1), { day: 'numeric', month: 'long' })} au soir : {batches.join(' ; ')}.
          </p>
        )}
        <ol className="mt-4 grid gap-3 lg:grid-cols-7 lg:gap-2">
          {days.map((date) => (
            <li key={date} className={`rounded-lg p-2 ${date === today ? 'bg-accent/30 ring-1 ring-accent' : 'bg-gray-50'}`}>
              <h3 className="text-sm font-semibold capitalize text-gray-900">
                {formatDay(date, { weekday: 'short', day: 'numeric' })}
                {date === today && <span className="font-normal normal-case text-gray-600 lg:sr-only"> · aujourd'hui</span>}
              </h3>
              <div className="mt-2 grid grid-cols-2 gap-2 lg:grid-cols-1">
                {moments.map(({ key, label }) => {
                  const meal = meals.get(`${date}_${key}`)
                  const recipe = meal?.recette ? recipes.get(meal.recette) : undefined
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setOpen({ date, moment: key })}
                      className={`flex min-h-20 flex-col overflow-hidden rounded-lg text-left text-xs focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 lg:min-h-44 ${
                        meal ? 'bg-surface shadow-sm ring-1 ring-gray-200 hover:shadow-md' : 'items-center justify-center text-gray-500 ring-1 ring-gray-200 hover:bg-surface'
                      }`}
                    >
                      {meal ? (
                        <>
                          {recipe && <RecipeImage recipe={recipe} foods={data.aliments} className="h-16 w-full shrink-0" />}
                          <span className="flex flex-1 flex-col gap-0.5 p-2">
                            <span className="text-gray-500">{label}</span>
                            <span className="line-clamp-3 font-medium text-gray-900">{mealName(meal, recipes)}</span>
                            <span className="mt-auto text-gray-500">{kcal(meal)}</span>
                          </span>
                        </>
                      ) : (
                        `${label} : ajouter`
                      )}
                    </button>
                  )
                })}
              </div>
            </li>
          ))}
        </ol>
      </section>

      <NeedsPanel data={data} meals={weekMeals} recipes={recipes} />

      <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
        <h2 className="font-semibold text-gray-900">Historique des plats</h2>
        {eaten.length === 0 ? (
          <p className="mt-2 text-sm text-gray-600">Chaque repas du menu s'inscrit ici une fois son jour passé.</p>
        ) : (
          <ul className="mt-2 divide-y divide-gray-100 text-sm">
            {eaten.slice(0, historySize).map((meal) => (
              <li key={meal.id}>
                <button type="button" title="Modifier" onClick={() => setOpen(meal)} className="flex min-h-10 w-full flex-wrap items-center gap-x-3 py-1.5 text-left hover:bg-gray-50">
                  <span className="w-44 shrink-0 text-gray-600">
                    {formatDay(meal.date, { day: 'numeric', month: 'short', year: 'numeric' })}, {momentLabel(meal.moment).toLowerCase()}
                  </span>
                  <span className="min-w-0 flex-1 font-medium text-gray-900">{mealName(meal, recipes)}</span>
                  <span className="shrink-0 tabular-nums text-gray-600">{kcal(meal)}</span>
                </button>
              </li>
            ))}
          </ul>
        )}
        {eaten.length > historySize && (
          <button type="button" onClick={() => setHistorySize(historySize + 4 * HISTORY_STEP)} className="mt-2 min-h-10 text-sm font-medium text-brand-700 underline">
            Afficher plus ({eaten.length - historySize})
          </button>
        )}
      </section>

      <Modal open={open !== null} onClose={() => setOpen(null)} title={open && meals.has(`${open.date}_${open.moment}`) ? 'Changer ce repas' : 'Ajouter un repas'}>
        {open && (
          <>
            {!meals.has(`${open.date}_${open.moment}`) && (
              <div className="mb-4 grid grid-cols-2 gap-3 text-xs text-gray-600">
                <label>
                  Jour
                  <input type="date" required value={open.date} onChange={(event) => event.target.value && setOpen({ ...open, date: event.target.value })} className="form-field mt-1 w-full" />
                </label>
                <label>
                  Repas
                  <select value={open.moment} onChange={(event) => setOpen({ ...open, moment: event.target.value as Moment })} className="form-field mt-1 w-full">
                    {MOMENTS.map(({ key, label }) => (
                      <option key={key} value={key}>
                        {label}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
            )}
            <MealForm
              key={meals.has(`${open.date}_${open.moment}`) ? `${open.date}_${open.moment}` : 'nouveau'}
              date={open.date}
              moment={open.moment}
              meal={meals.get(`${open.date}_${open.moment}`)}
              recipes={data.recettes}
              onClose={() => setOpen(null)}
            />
          </>
        )}
      </Modal>
    </div>
  )
}
