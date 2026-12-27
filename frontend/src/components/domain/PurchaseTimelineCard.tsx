// frontend/src/components/domain/PurchaseTimelineCard.tsx
//
// Achat immobilier en frise : les six étapes du processus, et sous chacune les
// événements réels. Verticale sur téléphone. Le détail d'une étape s'ouvre au clic.
import { useState } from 'react'
import { EditIcon } from '@/components/ui/icons'
import { Modal } from '@/components/ui/Modal'
import { Pictogram } from '@/components/ui/Pictogram'
import { useSheet } from '@/hooks/useSheet'
import type { SheetItem } from '@/types'
import { formatDay } from '@/utils/date'
import { eventsOf, periodLabel, PURCHASE_STEPS, type PurchaseStep } from '@/utils/purchase'
import { SheetItemForm } from './SheetItemForm'

const dayLabel = ({ date }: SheetItem): string => (date ? formatDay(date, { day: 'numeric', month: 'short', year: 'numeric' }) : 'Sans date')

function StepDetail({ step, events }: { step: PurchaseStep; events: SheetItem[] }) {
  const [editing, setEditing] = useState<string | null>(null) // id, ou 'new'
  const close = () => setEditing(null)

  return (
    <div className="space-y-5 text-sm">
      <section>
        <h3 className="font-semibold text-gray-900">Le processus</h3>
        <p className="text-xs text-gray-500">{step.duree}</p>
        <ul className="mt-2 space-y-2">
          {step.actions.map(({ titre, texte }) => (
            <li key={titre}>
              <span className="font-medium text-gray-900">{titre}</span>
              <span className="block text-gray-600">{texte}</span>
            </li>
          ))}
        </ul>
      </section>
      <section>
        <h3 className="flex items-center justify-between gap-2 font-semibold text-gray-900">
          Mon achat
          <button type="button" onClick={() => setEditing('new')} className="min-h-8 px-2 text-sm font-medium text-brand-700 hover:underline">
            Ajouter
          </button>
        </h3>
        {editing === 'new' && (
          <div className="my-2 rounded-lg bg-gray-50 p-3">
            <SheetItemForm section={step.section} onClose={close} />
          </div>
        )}
        <ul className="mt-2 space-y-3">
          {events.map((event) =>
            editing === event.id ? (
              <li key={event.id} className="rounded-lg bg-gray-50 p-3">
                <SheetItemForm item={event} section={step.section} onClose={close} />
              </li>
            ) : (
              <li key={event.id} className="flex items-start gap-3">
                <span className="purchase-event mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full">
                  <Pictogram name={event.picto ?? 'demarche'} className="h-4 w-4" />
                </span>
                <span className="min-w-0 flex-1 break-words">
                  <span className="block text-xs text-gray-500">{dayLabel(event)}</span>
                  <span className="font-medium text-gray-900">{event.libelle}</span>
                  {event.detail && <span className="block text-gray-600">{event.detail}</span>}
                </span>
                <button type="button" onClick={() => setEditing(event.id)} aria-label={`Modifier ${event.libelle}`} className="icon-btn shrink-0">
                  <EditIcon />
                </button>
              </li>
            ),
          )}
        </ul>
        {events.length === 0 && <p className="mt-2 text-gray-600">Aucun événement.</p>}
      </section>
    </div>
  )
}

export function PurchaseTimelineCard() {
  const { data, isLoading, isError } = useSheet()
  const [open, setOpen] = useState<PurchaseStep | null>(null)
  const items = data ?? []
  const total = periodLabel(items.filter(({ rubrique }) => rubrique.startsWith('etape')))

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <h2 className="text-sm font-medium text-gray-500">Achat de l'appartement</h2>
      {total && <p className="mt-1 text-2xl font-bold text-gray-900">{total}</p>}
      {isLoading && <div className="mt-4 h-40 animate-pulse rounded-lg bg-gray-100" />}
      {isError && <p className="mt-3 text-sm text-red-600">Impossible de charger la frise.</p>}
      {data && (
        <ol className="purchase-timeline mt-5 lg:grid lg:grid-cols-6">
          {PURCHASE_STEPS.map((step, index) => {
            const events = eventsOf(items, step.section)
            return (
              <li key={step.section} className="purchase-step relative flex gap-4 pb-6 lg:block lg:pb-0 lg:pr-3">
                <button
                  type="button"
                  onClick={() => setOpen(step)}
                  aria-label={`Détail de l'étape ${index + 1} : ${step.titre}`}
                  className="purchase-disc relative flex h-14 w-14 shrink-0 items-center justify-center rounded-full transition-transform hover:scale-105"
                >
                  <Pictogram name={step.picto} className="h-7 w-7" />
                </button>
                <div className="min-w-0 lg:mt-3">
                  <button type="button" onClick={() => setOpen(step)} className="flex items-start text-left text-sm font-semibold text-gray-900 hover:underline lg:min-h-10">
                    {index + 1}. {step.titre}
                  </button>
                  <p className="text-xs text-gray-500 lg:min-h-8">{periodLabel(events) ?? step.duree}</p>
                  <ul className="mt-2 space-y-2">
                    {events.map((event) => (
                      <li key={event.id} className="flex items-start gap-2 text-xs">
                        <span className="purchase-event flex h-6 w-6 shrink-0 items-center justify-center rounded-full">
                          <Pictogram name={event.picto ?? 'demarche'} className="h-3.5 w-3.5" />
                        </span>
                        <span className="min-w-0 break-words">
                          <span className="block text-gray-500">{dayLabel(event)}</span>
                          <span className="text-gray-900">{event.libelle}</span>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              </li>
            )
          })}
        </ol>
      )}
      <Modal open={open !== null} onClose={() => setOpen(null)} title={open?.titre ?? ''}>
        {open && <StepDetail step={open} events={eventsOf(items, open.section)} />}
      </Modal>
    </section>
  )
}
