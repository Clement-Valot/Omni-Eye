// frontend/src/components/domain/FurnishingsCard.tsx
//
// Meubles, équipement et décoration : ce qui reste à acheter en cases à
// cocher, les achats faits par type, dépliés au clic.
import { useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import { useFurnishings, useSaveFurnishing } from '@/hooks/useFurnishings'
import type { Furnishing } from '@/types'
import { formatDay, localIsoDate } from '@/utils/date'
import { estimateLabel, purchasesByType, remainingToBuy, toInput, totalPaid } from '@/utils/furnishings'
import { formatCurrency } from '@/utils/format'
import { hostOf } from '@/utils/todos'
import { FurnishingForm } from './FurnishingForm'

const formatEuros = (value: number): string => formatCurrency(value, 'EUR')

export function FurnishingsCard() {
  const { data, isLoading, isError } = useFurnishings()
  const save = useSaveFurnishing()
  const [editing, setEditing] = useState<string | 'new' | null>(null)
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

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-medium text-gray-500">Meubles et décoration</h2>
          {bought.length > 0 && (
            <p className="mt-1 text-2xl font-bold text-gray-900">
              {formatEuros(totalPaid(bought))}
              <span className="ml-2 text-sm font-normal text-gray-600">pour {bought.length} achats</span>
            </p>
          )}
        </div>
        {data && (
          <button
            type="button"
            onClick={() => setEditing('new')}
            className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50"
          >
            Ajouter
          </button>
        )}
      </div>
      {isLoading && <div className="mt-4 h-40 animate-pulse rounded-lg bg-gray-100" />}
      {isError && <p className="mt-3 text-sm text-red-600">Impossible de charger les achats.</p>}
      {save.isError && (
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
      {remaining.length > 0 && (
        <>
          <h3 className="mt-4 text-sm font-semibold text-gray-900">Reste à acheter ({remaining.length})</h3>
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
      {groups.length > 0 && (
        <>
          <h3 className="mt-4 text-sm font-semibold text-gray-900">Achetés</h3>
          <div className="mt-1 divide-y divide-gray-100">
            {groups.map(({ type, items, total }) => (
              <details key={type} className="py-2 text-sm">
                <summary className="cursor-pointer text-gray-800">
                  <span className="inline-flex w-[calc(100%-1.5rem)] justify-between gap-3 align-top">
                    <span>
                      {type} <span className="text-xs text-gray-500">{items.length}</span>
                    </span>
                    <span className="font-medium tabular-nums">{formatEuros(total)}</span>
                  </span>
                </summary>
                <ul className="mt-1 divide-y divide-gray-100 pl-4">
                  {items.map((item) => (
                    <li key={item.id} className="flex items-start justify-between gap-3 py-1.5">
                      <span className="min-w-0">
                        {name(item)}
                        <span className="block break-words text-xs text-gray-500">
                          {[item.date && formatDay(item.date, { day: 'numeric', month: 'short', year: 'numeric' }), item.detail].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      <span className="shrink-0 tabular-nums text-gray-800">{item.prix === null ? 'Prix inconnu' : formatEuros(item.prix)}</span>
                    </li>
                  ))}
                </ul>
              </details>
            ))}
          </div>
        </>
      )}
      {data?.length === 0 && <p className="mt-3 text-sm text-gray-700">Aucun article pour l'instant.</p>}

      <Modal open={editing !== null} onClose={() => setEditing(null)} title={editing === 'new' ? 'Ajouter un article' : "Modifier l'article"}>
        {editing !== null && (
          <FurnishingForm key={editing} item={data?.find(({ id }) => id === editing)} types={types} onClose={() => setEditing(null)} />
        )}
      </Modal>
    </section>
  )
}
