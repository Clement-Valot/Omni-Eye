// frontend/src/components/domain/nutrition/RecipesSection.tsx
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Modal } from '@/components/ui/Modal'
import type { Nutrition, Recipe } from '@/types/nutrition'
import { localIsoDate } from '@/utils/date'
import { formatDuration } from '@/utils/format'
import { isInSeason, plain } from '@/utils/nutrition'
import { RecipeDetails } from './RecipeDetails'
import { RecipeForm } from './RecipeForm'
import { RecipeImage } from './RecipeImage'

type Open = { mode: 'details' | 'edit'; id: string } | { mode: 'new' } | null

export function RecipesSection({ data }: { data: Nutrition }) {
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [filters, setFilters] = useState({ batch: false, season: false })
  const [open, setOpen] = useState<Open>(null)
  const close = (): void => setOpen(null)

  const foods = new Map(data.aliments.map((food) => [food.id, food]))
  // Aliments choisis dans WikiFood : ?aliments=id,id
  const wanted = (params.get('aliments') ?? '').split(',').filter((id) => foods.has(id))
  const month = Number(localIsoDate().slice(5, 7))
  const catalogue = data.recettes.filter(({ archivee }) => !archivee)
  const inSeason = (recipe: Recipe): boolean => recipe.ingredients.every(({ aliment }) => !foods.has(aliment) || isInSeason(foods.get(aliment)!, month))
  const shown = catalogue.filter(
    (recipe) =>
      plain(recipe.nom).includes(plain(search)) &&
      (!filters.batch || recipe.batch) &&
      (!filters.season || inSeason(recipe)) &&
      wanted.every((id) => recipe.ingredients.some(({ aliment }) => aliment === id)),
  )
  const selected = open && 'id' in open ? data.recettes.find(({ id }) => id === open.id) : undefined

  const chip = (key: keyof typeof filters, label: string) => (
    <button
      type="button"
      aria-pressed={filters[key]}
      onClick={() => setFilters({ ...filters, [key]: !filters[key] })}
      className={`min-h-10 rounded-lg px-3 text-sm font-medium ring-1 ${filters[key] ? 'bg-accent/40 text-gray-900 ring-accent' : 'bg-surface text-gray-600 ring-gray-200 hover:bg-gray-100'}`}
    >
      {label}
    </button>
  )

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          aria-label="Chercher une recette"
          placeholder="Chercher une recette…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="form-field min-w-0 flex-1 basis-48 sm:max-w-xs"
        />
        {chip('season', 'De saison')}
        {chip('batch', 'Batch cooking')}
        <button type="button" onClick={() => setOpen({ mode: 'new' })} className="btn-primary px-4 py-2 sm:ml-auto">
          Ajouter une recette
        </button>
      </div>
      {wanted.length > 0 && (
        <p className="flex flex-wrap items-center gap-x-3 text-sm text-gray-700">
          Avec {wanted.map((id) => foods.get(id)!.nom).join(', ')}
          <button type="button" onClick={() => setParams({})} className="min-h-8 font-medium text-brand-700 underline">
            Tout afficher
          </button>
        </p>
      )}
      {shown.length === 0 && (
        <p className="rounded-xl bg-surface p-6 text-center text-sm text-gray-600 ring-1 ring-gray-100">
          {catalogue.length === 0 ? "Aucune recette. Demande à ton agent nutrition d'en publier, ou ajoute la première." : 'Aucune recette ne correspond.'}
        </p>
      )}
      <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {shown.map((recipe) => (
          <li key={recipe.id}>
            <button
              type="button"
              onClick={() => setOpen({ mode: 'details', id: recipe.id })}
              className="flex h-full w-full flex-col overflow-hidden rounded-xl bg-surface text-left shadow-sm ring-1 ring-gray-100 transition-shadow hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500"
            >
              <RecipeImage recipe={recipe} foods={data.aliments} className="aspect-[4/3] w-full" />
              <span className="flex w-full flex-1 flex-col gap-1 p-3">
                <span className="line-clamp-2 text-sm font-medium text-gray-900">{recipe.nom}</span>
                <span className="mt-auto text-xs text-gray-500">
                  {formatDuration(recipe.tempsMin)} · {Math.round(recipe.apports.kcal)} kcal
                </span>
                <span className="text-xs text-gray-500">{recipe.cuisinee === 0 ? 'Jamais cuisinée' : `Cuisinée ${recipe.cuisinee} fois`}</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {/* Une seule fenêtre : en fermer une pour en ouvrir une autre fermerait les deux. */}
      <Modal
        open={open !== null}
        onClose={close}
        title={open?.mode === 'details' ? (selected?.nom ?? '') : open?.mode === 'edit' ? 'Modifier la recette' : 'Nouvelle recette'}
        wide={open?.mode === 'details'}
      >
        {open?.mode === 'details' && selected && (
          <RecipeDetails recipe={selected} foods={data.aliments} onEdit={() => setOpen({ mode: 'edit', id: selected.id })} onClose={close} />
        )}
        {(open?.mode === 'edit' || open?.mode === 'new') && <RecipeForm recipe={selected} foods={data.aliments} onClose={close} />}
      </Modal>
    </div>
  )
}
