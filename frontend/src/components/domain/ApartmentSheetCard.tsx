// frontend/src/components/domain/ApartmentSheetCard.tsx
//
// Fiche de l'appartement : le bien, accès, contacts. Un clic sur une ligne la modifie.
import { useState } from 'react'
import { Modal } from '@/components/ui/Modal'
import { useSheet } from '@/hooks/useSheet'
import type { SheetItem, SheetSection } from '@/types'
import { SheetItemForm } from './SheetItemForm'

const SECTIONS: { section: SheetSection; titre: string }[] = [
  { section: 'acces', titre: 'Infos pratiques et accès' },
  { section: 'contacts', titre: 'Contacts' },
  { section: 'bien', titre: 'Le bien' },
]

export function ApartmentSheetCard() {
  const { data, isLoading, isError } = useSheet()
  const [open, setOpen] = useState<{ section: SheetSection; item?: SheetItem } | null>(null)

  return (
    <section data-accent="APARTMENT" className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <h2 className="text-sm font-medium text-gray-500">Fiche de l'appartement</h2>
      {isLoading && <div className="mt-4 h-40 animate-pulse rounded-lg bg-gray-100" />}
      {isError && <p className="mt-3 text-sm text-red-600">Impossible de charger la fiche.</p>}
      {data && (
        <div className="mt-4 grid gap-x-8 gap-y-6 lg:grid-cols-3">
          {SECTIONS.map(({ section, titre }) => (
            <section key={section} aria-label={titre} className="min-w-0">
              <h3 className="flex items-center justify-between gap-2 border-b border-accent pb-1 text-sm font-semibold text-gray-900">
                {titre}
                <button type="button" onClick={() => setOpen({ section })} aria-label={`Ajouter dans ${titre}`} className="icon-btn text-lg font-normal text-brand-700">
                  +
                </button>
              </h3>
              <ul className="divide-y divide-gray-100">
                {data
                  .filter(({ rubrique }) => rubrique === section)
                  .map((item) => (
                    <li key={item.id} className="py-2 text-sm">
                      <button type="button" onClick={() => setOpen({ section, item })} title="Modifier" className="group block w-full break-words text-left">
                        <span className="block text-xs text-gray-500 group-hover:underline">{item.libelle}</span>
                        {item.valeur ? <span className="text-gray-900">{item.valeur}</span> : <span className="text-gray-500">À compléter</span>}
                        {item.detail && <span className="block text-xs text-gray-600">{item.detail}</span>}
                      </button>
                      {(item.telephone || item.email) && (
                        <p className="mt-0.5 flex flex-wrap gap-x-4 font-medium text-brand-700">
                          {item.telephone && (
                            <a href={`tel:${item.telephone.replace(/[^\d+]/g, '')}`} className="py-1 underline">
                              {item.telephone}
                            </a>
                          )}
                          {item.email && (
                            <a href={`mailto:${item.email}`} className="min-w-0 break-all py-1 underline">
                              {item.email}
                            </a>
                          )}
                        </p>
                      )}
                    </li>
                  ))}
              </ul>
            </section>
          ))}
        </div>
      )}
      <Modal open={open !== null} onClose={() => setOpen(null)} title={open?.item ? 'Modifier la fiche' : 'Ajouter à la fiche'}>
        {open && <SheetItemForm item={open.item} section={open.section} onClose={() => setOpen(null)} />}
      </Modal>
    </section>
  )
}
