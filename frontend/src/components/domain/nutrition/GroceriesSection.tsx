// frontend/src/components/domain/nutrition/GroceriesSection.tsx
import { useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import { RemoveIcon } from '@/components/ui/icons'
import { useSaveGrocery } from '@/hooks/useNutrition'
import type { Food, GroceryInput, Nutrition } from '@/types/nutrition'
import { addDays, localIsoDate } from '@/utils/date'
import { formatCurrency } from '@/utils/format'
import { byAisle, formatPurchase, groceryLines, linePrice, mondayOf, weekLabel, type GroceryLine } from '@/utils/nutrition'
import { FoodForm } from './FoodForm'
import { FoodPicker } from './FoodPicker'

const WEEKS = 3
const total = (lines: GroceryLine[]): number => lines.reduce((sum, line) => sum + (linePrice(line) ?? 0), 0)

export function GroceriesSection({ data }: { data: Nutrition }) {
  const today = localIsoDate()
  const save = useSaveGrocery()
  // Le week-end, on fait les courses de la semaine suivante.
  const [monday, setMonday] = useState(() => mondayOf(addDays(today, 2)))
  const [added, setAdded] = useState<{ id: string; quantity: string } | null>(null)
  const [creating, setCreating] = useState<string | null>(null)

  const lines = groceryLines(data, monday, today)
  const remaining = lines.filter(({ pris }) => !pris)
  const taken = lines.filter(({ pris }) => pris)
  const unpriced = lines.filter((line) => linePrice(line) === null).length
  const update = (aliment: string, change: Partial<GroceryInput>): void => {
    const { manuel = false, ajoute = 0, coche = null } = lines.find(({ food }) => food.id === aliment)?.item ?? {}
    save.mutate({ semaine: monday, aliment, item: { manuel, ajoute, coche, ...change } })
  }
  const addedFood = data.aliments.find(({ id }) => id === added?.id)

  function confirmAdded(food: Food, quantity: string): void {
    const amount = Number(quantity) || 0
    const line = lines.find((other) => other.food.id === food.id)
    update(food.id, { manuel: true, ajoute: (line?.item?.manuel ? line.item.ajoute : 0) + amount * (food.piece ?? 1), coche: null })
    setAdded(null)
  }

  const row = (line: GroceryLine) => {
    const { food, grammes, pris, item } = line
    const price = linePrice(line)
    return (
      <li key={food.id} className="flex items-center gap-1">
        <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" checked={pris} onChange={() => update(food.id, { coche: pris ? null : grammes })} className="h-6 w-6 shrink-0 accent-brand-600" />
          <span className={`min-w-0 flex-1 ${pris ? 'text-gray-500 line-through' : 'text-gray-900'}`}>{food.nom}</span>
          <span className="shrink-0 tabular-nums text-gray-600">{formatPurchase(line)}</span>
          <span className="w-16 shrink-0 text-right tabular-nums text-gray-500">{price !== null && grammes > 0 && formatCurrency(price, 'EUR')}</span>
        </label>
        {item?.manuel ? (
          <button type="button" aria-label={`Retirer l'ajout de ${food.nom}`} onClick={() => update(food.id, { manuel: false, ajoute: 0, coche: null })} className="icon-btn">
            <RemoveIcon />
          </button>
        ) : (
          <span className="w-10 sm:w-8" />
        )}
      </li>
    )
  }

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="text-2xl font-bold tabular-nums text-gray-900">{formatCurrency(total(lines), 'EUR')}</p>
          <p className="text-sm text-gray-600">
            Panier estimé{taken.length > 0 && `, dont ${formatCurrency(total(remaining), 'EUR')} encore à prendre`}
            {unpriced > 0 && ` (${unpriced} sans prix)`}
          </p>
        </div>
        <select aria-label="Semaine du menu" value={monday} onChange={(event) => setMonday(event.target.value)} className="form-field">
          {Array.from({ length: WEEKS }, (_, index) => addDays(mondayOf(today), index * 7)).map((value) => (
            <option key={value} value={value}>
              {weekLabel(value, today)}
            </option>
          ))}
        </select>
      </div>

      <div className="mt-4 sm:max-w-md">
        <FoodPicker foods={data.aliments} onPick={(food) => setAdded({ id: food.id, quantity: food.piece ? '1' : '' })} onCreate={setCreating} />
        {added && addedFood && (
          <form
            onSubmit={(event) => {
              event.preventDefault()
              confirmAdded(addedFood, added.quantity)
            }}
            className="mt-2 flex items-end gap-2 text-xs text-gray-600"
          >
            <label className="min-w-0 flex-1">
              {addedFood.nom}, {addedFood.piece ? 'nombre de pièces' : 'grammes (facultatif)'}
              <input
                autoFocus
                type="number"
                min={0}
                max={addedFood.piece ? 100 : 20000}
                step="any"
                value={added.quantity}
                onChange={(event) => setAdded({ ...added, quantity: event.target.value })}
                className="form-field mt-1 w-full"
              />
            </label>
            <button type="submit" className="btn-primary px-4 py-2">
              Ajouter
            </button>
          </form>
        )}
      </div>
      {save.isError && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          Enregistrement impossible. Réessaie.
        </p>
      )}

      {lines.length === 0 && <p className="mt-4 text-sm text-gray-700">Rien à acheter : le menu de cette semaine est vide ou déjà passé.</p>}
      {lines.length > 0 && remaining.length === 0 && <p className="mt-4 text-sm text-gray-700">Tout est dans le panier.</p>}
      <div className="mt-5 gap-10 lg:columns-2">
        {byAisle(remaining).map(({ name, lines: aisle }) => (
          <section key={name} aria-label={name} className="mb-5 break-inside-avoid">
            <h3 className="rounded-lg bg-accent/30 px-3 py-1.5 text-sm font-semibold text-gray-900">{name}</h3>
            <ul className="mt-1">{aisle.map(row)}</ul>
          </section>
        ))}
      </div>
      {taken.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer font-medium text-gray-700">Dans le panier ({taken.length})</summary>
          <ul className="mt-1 lg:max-w-md">{taken.map(row)}</ul>
        </details>
      )}
      <p className="mt-4 text-xs text-gray-500">
        Prix moyens de WikiFood, au prorata des quantités : en caisse, un paquet entier coûte plus. Tu peux corriger un prix dans WikiFood.
      </p>
      <Modal open={creating !== null} onClose={() => setCreating(null)} title="Nouvel aliment">
        {creating !== null && (
          <FoodForm
            initial={{ nom: creating }}
            onClose={() => setCreating(null)}
            onSaved={(id) => {
              setCreating(null)
              update(id, { manuel: true, ajoute: 0, coche: null })
            }}
          />
        )}
      </Modal>
    </section>
  )
}
