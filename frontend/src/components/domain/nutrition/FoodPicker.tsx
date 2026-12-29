// frontend/src/components/domain/nutrition/FoodPicker.tsx
import { useState } from 'react'
import type { Food } from '@/types/nutrition'
import { plain } from '@/utils/nutrition'

interface FoodPickerProps {
  foods: Food[]
  onPick: (food: Food) => void
  onCreate: (name: string) => void // aliment absent de la base
}

const MAX_RESULTS = 6

export function FoodPicker({ foods, onPick, onCreate }: FoodPickerProps) {
  const [search, setSearch] = useState('')
  const query = plain(search)
  const starts = (food: Food): number => (plain(food.nom).startsWith(query) ? 0 : 1)
  const results = query === '' ? [] : foods.filter(({ nom }) => plain(nom).includes(query)).sort((a, b) => starts(a) - starts(b)).slice(0, MAX_RESULTS)
  const exact = results.some(({ nom }) => plain(nom) === query)

  function pick(food: Food): void {
    onPick(food)
    setSearch('')
  }

  return (
    <div>
      <input
        type="search"
        aria-label="Chercher un aliment à ajouter"
        placeholder="Ajouter un aliment…"
        maxLength={80}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        onKeyDown={(event) => {
          if (event.key !== 'Enter') return
          event.preventDefault() // n'envoie pas le formulaire autour
          if (results.length > 0) pick(results[0])
        }}
        className="form-field w-full"
      />
      {query !== '' && (
        <ul className="mt-1 overflow-hidden rounded-lg text-sm ring-1 ring-gray-200">
          {results.map((food) => (
            <li key={food.id}>
              <button type="button" onClick={() => pick(food)} className="flex min-h-10 w-full items-center justify-between gap-3 px-3 text-left text-gray-800 hover:bg-gray-100">
                {food.nom} <span className="text-xs text-gray-500">{food.type}</span>
              </button>
            </li>
          ))}
          {!exact && (
            <li>
              <button type="button" onClick={() => onCreate(search.trim())} className="min-h-10 w-full px-3 text-left font-medium text-brand-700 hover:bg-gray-100">
                Créer « {search.trim()} » dans la base
              </button>
            </li>
          )}
        </ul>
      )}
    </div>
  )
}
