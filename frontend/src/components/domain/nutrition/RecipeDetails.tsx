// frontend/src/components/domain/nutrition/RecipeDetails.tsx
import { useState } from 'react'
import { useArchiveRecipe } from '@/hooks/useNutrition'
import type { Food, Recipe } from '@/types/nutrition'
import { formatCurrency, formatDuration, formatNumber } from '@/utils/format'
import { formatQuantity, MACROS } from '@/utils/nutrition'
import { RecipeImage } from './RecipeImage'

interface RecipeDetailsProps {
  recipe: Recipe
  foods: Food[]
  onEdit: () => void
  onClose: () => void
}

const MAX_SERVINGS = 20
const STEP_BUTTON = 'flex h-10 w-10 items-center justify-center rounded-lg text-lg font-semibold text-gray-800 ring-1 ring-gray-300 hover:bg-gray-100 disabled:opacity-40'

export function RecipeDetails({ recipe, foods, onEdit, onClose }: RecipeDetailsProps) {
  const archive = useArchiveRecipe()
  const [servings, setServings] = useState(recipe.personnes)
  const byId = new Map(foods.map((food) => [food.id, food]))
  const { cout } = recipe

  return (
    <div className="space-y-5 text-sm text-gray-700">
      <div className="grid gap-5 md:grid-cols-2">
        <RecipeImage recipe={recipe} foods={foods} className="aspect-[4/3] rounded-xl" />
        <div className="space-y-4">
          <p>{recipe.description}</p>
          <p className="text-gray-600">
            {formatDuration(recipe.tempsMin)}
            {recipe.batch && ' · Batch cooking du dimanche soir'}
            {' · '}
            {recipe.cuisinee === 0 ? 'Jamais cuisinée' : `Cuisinée ${recipe.cuisinee} fois`}
          </p>
          <section aria-label="Apports pour une personne">
            <h3 className="font-semibold text-gray-900">Pour une personne</h3>
            <dl className="mt-2 grid grid-cols-5 gap-2 text-center">
              {MACROS.map(({ key, short, unit }) => (
                <div key={key} className="flex flex-col-reverse rounded-lg bg-accent/25 py-2">
                  <dt className="text-xs text-gray-600">{short}</dt>
                  <dd className="font-semibold tabular-nums text-gray-900">
                    {Math.round(recipe.apports[key])}
                    {unit === 'g' && ' g'}
                  </dd>
                </div>
              ))}
            </dl>
          </section>
          <section aria-label="Coût estimé">
            <h3 className="font-semibold text-gray-900">Coût estimé</h3>
            {cout === null ? (
              <p className="mt-1">Inconnu : il manque le prix d'un ingrédient dans WikiFood.</p>
            ) : (
              <p className="mt-1">
                <strong className="text-gray-900">{formatCurrency(cout, 'EUR')}</strong> par personne,{' '}
                <strong className="text-gray-900">{formatCurrency(cout * servings, 'EUR')}</strong> pour {servings}
              </p>
            )}
          </section>
        </div>
      </div>
      <div className="grid gap-5 md:grid-cols-2">
        <section aria-label="Ingrédients">
          <div className="flex items-center justify-between gap-3">
            <h3 className="font-semibold text-gray-900">Ingrédients</h3>
            <div className="flex items-center gap-2">
              <button type="button" aria-label="Une personne de moins" disabled={servings === 1} onClick={() => setServings(servings - 1)} className={STEP_BUTTON}>
                −
              </button>
              <span aria-live="polite" className="min-w-24 text-center tabular-nums">
                {servings} {servings > 1 ? 'personnes' : 'personne'}
              </span>
              <button type="button" aria-label="Une personne de plus" disabled={servings === MAX_SERVINGS} onClick={() => setServings(servings + 1)} className={STEP_BUTTON}>
                +
              </button>
            </div>
          </div>
          <ul className="mt-2 divide-y divide-gray-100">
            {recipe.ingredients.map(({ aliment, grammes }) => {
              const food = byId.get(aliment)
              const quantity = (grammes * servings) / recipe.personnes
              return (
                <li key={aliment} className="flex justify-between gap-3 py-1.5">
                  <span>{food?.nom ?? 'Aliment supprimé'}</span>
                  <span className="shrink-0 tabular-nums text-gray-900">
                    {food && formatQuantity(quantity, food)}
                    {food?.piece && <span className="text-gray-500"> ({formatNumber(Math.round(quantity))} g)</span>}
                  </span>
                </li>
              )
            })}
          </ul>
        </section>
        {recipe.etapes.length > 0 && (
          <section aria-label="Préparation">
            <h3 className="font-semibold text-gray-900">Préparation</h3>
            <ol className="mt-2 list-decimal space-y-2 pl-5">
              {recipe.etapes.map((step) => (
                <li key={step}>{step}</li>
              ))}
            </ol>
          </section>
        )}
      </div>
      {archive.error && (
        <p role="alert" className="text-red-600">
          {archive.error.message}
        </p>
      )}
      <div className="flex justify-between gap-2">
        <button
          type="button"
          disabled={archive.isPending}
          onClick={() => window.confirm(`Retirer « ${recipe.nom} » du catalogue ? Ton historique la garde.`) && archive.mutate(recipe.id, { onSuccess: onClose })}
          className="min-h-10 font-medium text-red-600 underline disabled:opacity-60"
        >
          Retirer du catalogue
        </button>
        <button type="button" onClick={onEdit} className="btn-primary px-4 py-2">
          Modifier
        </button>
      </div>
    </div>
  )
}
