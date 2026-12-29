// frontend/src/components/domain/nutrition/WikiFoodSection.tsx
import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Modal } from '@/components/ui/Modal'
import { FOOD_TYPES, type FoodInput, type FoodType, type MacroKey, type Nutrition } from '@/types/nutrition'
import { formatCurrency, formatNumber } from '@/utils/format'
import { MACROS, plain } from '@/utils/nutrition'
import { FoodForm } from './FoodForm'
import { ScanPanel } from './ScanPanel'

type Open = { mode: 'edit'; id: string } | { mode: 'new'; initial?: Partial<FoodInput> } | { mode: 'scan' } | null
type SortKey = 'nom' | MacroKey

export function WikiFoodSection({ data }: { data: Nutrition }) {
  const [, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const [type, setType] = useState<FoodType | ''>('')
  const [macro, setMacro] = useState<MacroKey>('proteines')
  const [bound, setBound] = useState<'min' | 'max'>('min')
  const [threshold, setThreshold] = useState('')
  const [sort, setSort] = useState<SortKey>('nom')
  const [selected, setSelected] = useState<string[]>([])
  const [open, setOpen] = useState<Open>(null)
  const close = (): void => setOpen(null)

  const limit = threshold.trim() === '' ? null : Number(threshold)
  const shown = data.aliments
    .filter(
      (food) =>
        plain(food.nom).includes(plain(search)) &&
        (type === '' || food.type === type) &&
        (limit === null || (bound === 'min' ? food[macro] >= limit : food[macro] <= limit)),
    )
    .sort((a, b) => (sort === 'nom' ? a.nom.localeCompare(b.nom, 'fr') : b[sort] - a[sort]))
  const matching = data.recettes.filter((recipe) => !recipe.archivee && selected.every((id) => recipe.ingredients.some(({ aliment }) => aliment === id)))
  const toggle = (id: string): void => setSelected(selected.includes(id) ? selected.filter((other) => other !== id) : [...selected, id])
  const edited = open?.mode === 'edit' ? data.aliments.find(({ id }) => id === open.id) : undefined

  // Deux colonnes tiennent sur un téléphone : calories, et la valeur triée ou filtrée.
  const second = sort !== 'nom' && sort !== 'kcal' ? sort : macro === 'kcal' ? 'proteines' : macro
  const onPhone = (key: MacroKey): boolean => key === 'kcal' || key === second

  const header = (key: SortKey, label: string, className: string) => (
    <th key={key} scope="col" aria-sort={sort === key ? (key === 'nom' ? 'ascending' : 'descending') : undefined} className={`py-1 font-medium ${className}`}>
      <button type="button" onClick={() => setSort(key)} className={`min-h-8 hover:underline ${sort === key ? 'font-semibold text-gray-900' : ''}`}>
        {label}
      </button>
    </th>
  )

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex flex-wrap items-center gap-2">
        <input
          type="search"
          aria-label="Chercher un aliment"
          placeholder="Chercher un aliment…"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
          className="form-field min-w-0 flex-1 basis-40 sm:max-w-56"
        />
        <select aria-label="Type d'aliment" value={type} onChange={(event) => setType(event.target.value as FoodType | '')} className="form-field">
          <option value="">Tous les types</option>
          {FOOD_TYPES.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
        <div role="group" aria-label="Filtre par valeur nutritive" className="flex w-full items-center gap-1 sm:w-auto">
          <select aria-label="Valeur nutritive" value={macro} onChange={(event) => setMacro(event.target.value as MacroKey)} className="form-field min-w-0 flex-1 px-2">
            {MACROS.map(({ key, label }) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
          <select aria-label="Sens du filtre" value={bound} onChange={(event) => setBound(event.target.value as 'min' | 'max')} className="form-field min-w-0 flex-1 px-2">
            <option value="min">au moins</option>
            <option value="max">au plus</option>
          </select>
          <input type="number" min={0} step="any" aria-label="Seuil pour 100 g" placeholder="20" value={threshold} onChange={(event) => setThreshold(event.target.value)} className="form-field w-16 px-2" />
        </div>
        <div className="flex gap-2 sm:ml-auto">
          <button type="button" onClick={() => setOpen({ mode: 'scan' })} className="rounded-lg px-4 py-2 text-sm font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50">
            Scanner
          </button>
          <button type="button" onClick={() => setOpen({ mode: 'new' })} className="btn-primary px-4 py-2">
            Ajouter
          </button>
        </div>
      </div>

      {selected.length > 0 && (
        <div role="status" className="sticky top-16 z-10 lg:top-2 mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 rounded-lg bg-surface px-3 py-2 text-sm text-gray-900 shadow-md ring-1 ring-accent">
          <span>
            {selected.map((id) => data.aliments.find((food) => food.id === id)?.nom).join(' + ')} :{' '}
            {matching.length === 0 ? 'aucune recette' : `${matching.length} ${matching.length > 1 ? 'recettes' : 'recette'}`}
          </span>
          {matching.length > 0 && (
            <button type="button" onClick={() => setParams({ aliments: selected.join(',') })} className="min-h-8 font-medium text-brand-700 underline">
              Voir
            </button>
          )}
          <button type="button" onClick={() => setSelected([])} className="ml-auto min-h-8 text-gray-600 underline">
            Tout décocher
          </button>
        </div>
      )}

      <p className="mt-4 text-xs text-gray-500">Valeurs moyennes pour 100 g. Coche des aliments pour trouver les recettes qui les contiennent.</p>
      <table className="mt-1 w-full text-sm">
        <thead className="text-xs text-gray-500">
          <tr className="border-b">
            <th scope="col" className="w-9">
              <span className="sr-only">Choisir</span>
            </th>
            {header('nom', 'Aliment', 'text-left')}
            {MACROS.map(({ key, short }) => header(key, short, `text-right ${onPhone(key) ? '' : 'hidden sm:table-cell'}`))}
            <th scope="col" className="hidden text-right font-medium sm:table-cell">
              €/kg
            </th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100">
          {shown.map((food) => (
            <tr key={food.id} className={selected.includes(food.id) ? 'bg-accent/20' : 'hover:bg-gray-50'}>
              <td className="pl-1">
                <input type="checkbox" aria-label={`Choisir ${food.nom}`} checked={selected.includes(food.id)} onChange={() => toggle(food.id)} className="block h-5 w-5 accent-brand-600" />
              </td>
              <td>
                <button type="button" title="Modifier" onClick={() => setOpen({ mode: 'edit', id: food.id })} className="min-h-11 py-1 text-left">
                  <span className="font-medium text-gray-900">{food.nom}</span>
                  <span className="block text-xs text-gray-500">
                    {food.type}
                    {food.conseille === false && ' · à limiter'}
                  </span>
                </button>
              </td>
              {MACROS.map(({ key }) => (
                <td key={key} className={`text-right tabular-nums text-gray-700 ${onPhone(key) ? '' : 'hidden sm:table-cell'}`}>
                  {formatNumber(food[key])}
                </td>
              ))}
              <td className="hidden text-right tabular-nums text-gray-700 sm:table-cell">{food.prixKg === null ? '?' : formatCurrency(food.prixKg, 'EUR')}</td>
            </tr>
          ))}
        </tbody>
      </table>
      {shown.length === 0 && <p className="mt-4 text-center text-sm text-gray-600">Aucun aliment ne correspond.</p>}

      <Modal open={open !== null} onClose={close} title={open?.mode === 'scan' ? 'Scanner un produit' : edited ? "Modifier l'aliment" : 'Nouvel aliment'}>
        {open?.mode === 'scan' ? (
          <ScanPanel foods={data.aliments} onAdd={(initial) => setOpen({ mode: 'new', initial })} />
        ) : (
          <FoodForm food={edited} initial={open?.mode === 'new' ? open.initial : undefined} onSaved={close} onClose={close} />
        )}
      </Modal>
    </section>
  )
}
