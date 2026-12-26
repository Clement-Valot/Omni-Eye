// frontend/src/components/domain/FurnishingsCard.tsx
//
// Ameublement : ce qui reste à acheter en cases à cocher, puis les achats faits,
// en camembert par catégorie, en courbe dans le temps et en liste modifiable.
import { useState } from 'react'
import { CategoryPie, SliceKey } from '@/components/charts/CategoryPie'
import { furnishingColor } from '@/components/charts/categoryColors'
import { PurchaseTrends } from '@/components/charts/PurchaseTrends'
import { EditIcon, RemoveIcon } from '@/components/ui/icons'
import { Modal } from '@/components/ui/Modal'
import { useFurnishings, useRemoveFurnishing, useSaveFurnishing } from '@/hooks/useFurnishings'
import type { Furnishing } from '@/types'
import { formatDay, localIsoDate } from '@/utils/date'
import { estimateLabel, purchaseCount, purchasesByType, remainingToBuy, toInput, totalPaid } from '@/utils/furnishings'
import { formatCurrency } from '@/utils/format'
import { hostOf } from '@/utils/todos'
import { FurnishingForm } from './FurnishingForm'

const ADD_BUTTON = 'shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50'

const formatEuros = (value: number): string => formatCurrency(value, 'EUR')

export function FurnishingsCard() {
  const { data, isLoading, isError } = useFurnishings()
  const save = useSaveFurnishing()
  const remove = useRemoveFurnishing()
  const [editing, setEditing] = useState<string | 'new' | 'bought' | null>(null)
  const [openType, setOpenType] = useState<string | null>(null)
  const [justBought, setJustBought] = useState<Furnishing | null>(null)

  const remaining = remainingToBuy(data ?? [])
  const groups = purchasesByType(data ?? [])
  const bought = groups.flatMap(({ items }) => items)
  const types = [...new Set((data ?? []).map(({ type }) => type))].sort((a, b) => a.localeCompare(b, 'fr'))

  const buy = (item: Furnishing) =>
    save.mutate({ id: item.id, item: { ...toInput(item), achete: true, date: localIsoDate() } }, { onSuccess: () => setJustBought(item) })
  const undo = (item: Furnishing) => save.mutate({ id: item.id, item: toInput(item) }, { onSuccess: () => setJustBought(null) })

  const name = (item: Furnishing) => (
    <>
      <button type="button" onClick={() => setEditing(item.id)} title="Modifier" className="break-words text-left text-gray-800 hover:underline">
        {item.nom}
      </button>
      {item.lien && (
        <a href={item.lien} target="_blank" rel="noreferrer" className="ml-2 text-xs font-medium text-brand-700 underline">
          {hostOf(item.lien)}
        </a>
      )}
    </>
  )

  const slices = groups
    .filter(({ total }) => total > 0)
    .map(({ type, items, total }) => ({ name: type, value: total, color: furnishingColor(type, types), cles: [], count: purchaseCount(items.length) }))

  const purchases = (items: Furnishing[]) => (
    <ul className="divide-y divide-gray-100 text-sm">
      {items.map((item) => (
        <li key={item.id} className="flex items-start gap-2 py-1.5">
          <span className="min-w-0 flex-1">
            {name(item)}
            <span className="block break-words text-xs text-gray-500">
              {[item.date && formatDay(item.date, { day: 'numeric', month: 'short', year: 'numeric' }), item.detail].filter(Boolean).join(' · ')}
            </span>
          </span>
          <span className="shrink-0 tabular-nums text-gray-800">{item.prix === null ? 'Prix inconnu' : formatEuros(item.prix)}</span>
          <button type="button" onClick={() => setEditing(item.id)} aria-label={`Modifier ${item.nom}`} title="Modifier" className="icon-btn -my-1 shrink-0 hover:text-brand-600">
            <EditIcon />
          </button>
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => window.confirm(`Supprimer « ${item.nom} » ?`) && remove.mutate(item.id)}
            aria-label={`Supprimer ${item.nom}`}
            title="Supprimer"
            className="icon-btn -my-1 shrink-0 hover:text-red-600"
          >
            <RemoveIcon />
          </button>
        </li>
      ))}
    </ul>
  )

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <h2 className="text-sm font-medium text-gray-500">Ameublement</h2>
      {bought.length > 0 && (
        <p className="mt-1 text-2xl font-bold text-gray-900">
          {formatEuros(totalPaid(bought))}
          <span className="ml-2 text-sm font-normal text-gray-600">pour {purchaseCount(bought.length)}</span>
        </p>
      )}
      {isLoading && <div className="mt-4 h-40 animate-pulse rounded-lg bg-gray-100" />}
      {isError && <p className="mt-3 text-sm text-red-600">Impossible de charger les achats.</p>}
      {(save.isError || remove.isError) && (
        <p role="alert" className="mt-3 text-sm text-red-600">
          Enregistrement impossible. Réessaie.
        </p>
      )}
      {justBought && (
        <p role="status" className="mt-3 flex flex-wrap items-center gap-x-3 rounded-lg bg-gray-50 px-3 py-2 text-sm text-gray-700">
          « {justBought.nom} » est acheté.
          <button type="button" onClick={() => setEditing(justBought.id)} className="min-h-8 font-medium text-brand-700 underline">
            Saisir le prix
          </button>
          <button type="button" disabled={save.isPending} onClick={() => undo(justBought)} className="min-h-8 font-medium text-brand-700 underline">
            Annuler
          </button>
        </p>
      )}
      {data && (
        <>
          <div className="mt-4 flex items-center justify-between gap-3">
            <h3 className="text-sm font-semibold text-gray-900">Reste à acheter ({remaining.length})</h3>
            <button type="button" onClick={() => setEditing('new')} className={ADD_BUTTON}>
              Ajouter à la liste
            </button>
          </div>
          <ul className="mt-1 gap-8 sm:columns-2 xl:columns-3">
            {remaining.map((item) => (
              <li key={item.id} className="flex break-inside-avoid items-start gap-3 py-1 text-sm">
                <input
                  type="checkbox"
                  checked={save.isPending && save.variables.id === item.id}
                  disabled={save.isPending}
                  onChange={() => buy(item)}
                  aria-label={item.nom}
                  className="mt-0.5 h-5 w-5 shrink-0 accent-brand-600"
                />
                <span className="min-w-0">
                  {name(item)}
                  <span className="block text-xs text-gray-500">
                    {[estimateLabel(item, formatEuros), item.detail].filter(Boolean).join(' · ')}
                  </span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
      {data && (
        <>
          <div className="mt-6 flex items-center justify-between gap-3 border-t border-gray-100 pt-4">
            <h3 className="text-sm font-semibold text-gray-900">Achetés ({bought.length})</h3>
            <button type="button" onClick={() => setEditing('bought')} className={ADD_BUTTON}>
              Ajouter un achat
            </button>
          </div>
          {bought.length > 0 && (
            <div className="mt-4 grid grid-cols-1 gap-x-8 gap-y-6 lg:grid-cols-3">
              <div className="min-w-0">
                <h4 className="flex items-center text-sm font-medium text-gray-700 lg:min-h-10">Dépensé par catégorie</h4>
                <div className="mx-auto mt-4 max-w-sm">
                  <CategoryPie slices={slices} currency="EUR" selected={openType} onSelect={setOpenType} hint="Touche une part pour voir ses achats." />
                </div>
              </div>
              <PurchaseTrends items={bought} renderItems={purchases} />
            </div>
          )}
          <div className="mt-2 divide-y divide-gray-100">
            {groups.map(({ type, items, total }) => (
              <div key={type} className="py-1 text-sm">
                <button
                  type="button"
                  aria-expanded={openType === type}
                  onClick={() => setOpenType(openType === type ? null : type)}
                  className="flex min-h-10 w-full items-center gap-2 text-left text-gray-800"
                >
                  <SliceKey color={furnishingColor(type, types)} />
                  <span className="flex-1">
                    {type} <span className="text-xs text-gray-500">{purchaseCount(items.length)}</span>
                  </span>
                  <span className="font-medium tabular-nums">{formatEuros(total)}</span>
                  <span aria-hidden className={`text-gray-400 transition-transform ${openType === type ? 'rotate-90' : ''}`}>
                    ›
                  </span>
                </button>
                {openType === type && <div className="pl-5">{purchases(items)}</div>}
              </div>
            ))}
          </div>
        </>
      )}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Ajouter un article' : editing === 'bought' ? 'Ajouter un achat' : "Modifier l'article"}>
        {editing !== null && (
          <FurnishingForm key={editing} item={data?.find(({ id }) => id === editing)} bought={editing === 'bought'} types={types} onClose={() => setEditing(null)} />
        )}
      </Modal>
    </section>
  )
}
