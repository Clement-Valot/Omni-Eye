// frontend/src/components/domain/SheetItemForm.tsx
import { useState, type FormEvent, type ReactNode } from 'react'
import { useRemoveSheetItem, useSaveSheetItem } from '@/hooks/useSheet'
import type { EventPicto, SheetItem, SheetSection } from '@/types'
import { EVENT_PICTOS } from '@/utils/purchase'

interface SheetItemFormProps {
  item?: SheetItem // absent : nouvel élément
  section: SheetSection
  onClose: () => void
}

const orNull = (value: string): string | null => value.trim() || null

export function SheetItemForm({ item, section, onClose }: SheetItemFormProps) {
  const save = useSaveSheetItem()
  const remove = useRemoveSheetItem()
  const [libelle, setLibelle] = useState(item?.libelle ?? '')
  const [valeur, setValeur] = useState(item?.valeur ?? '')
  const [detail, setDetail] = useState(item?.detail ?? '')
  const [telephone, setTelephone] = useState(item?.telephone ?? '')
  const [email, setEmail] = useState(item?.email ?? '')
  const [date, setDate] = useState(item?.date ?? '')
  const [picto, setPicto] = useState<EventPicto>(item?.picto ?? 'demarche')
  const error = save.error ?? remove.error
  const isContact = section === 'contacts'
  const isEvent = section.startsWith('etape')

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    save.mutate(
      {
        id: item?.id,
        item: {
          rubrique: section,
          libelle: libelle.trim(),
          valeur: orNull(valeur),
          detail: orNull(detail),
          telephone: orNull(telephone),
          email: orNull(email),
          date: orNull(date),
          picto: isEvent ? picto : null,
        },
      },
      { onSuccess: onClose },
    )
  }

  const field = (label: string, input: ReactNode, className = 'col-span-2') => (
    <label className={`text-xs text-gray-600 ${className}`}>
      {label}
      {input}
    </label>
  )

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-3">
      {field(
        isContact ? 'Rôle' : isEvent ? 'Événement' : 'Information',
        <input autoFocus={!item} required maxLength={120} pattern=".*\S.*" value={libelle} onChange={(event) => setLibelle(event.target.value)} className="form-field mt-1 w-full" />,
      )}
      {isEvent ? (
        <>
          {field('Date (facultative)', <input type="date" min="2000-01-01" value={date} onChange={(event) => setDate(event.target.value)} className="form-field mt-1 w-full" />, '')}
          {field(
            'Pictogramme',
            <select value={picto} onChange={(event) => setPicto(event.target.value as EventPicto)} className="form-field mt-1 w-full">
              {Object.entries(EVENT_PICTOS).map(([name, label]) => (
                <option key={name} value={name}>
                  {label}
                </option>
              ))}
            </select>,
            '',
          )}
        </>
      ) : (
        field(
          isContact ? 'Nom' : 'Valeur (vide : à compléter)',
          <input autoFocus={!!item} maxLength={500} value={valeur} onChange={(event) => setValeur(event.target.value)} className="form-field mt-1 w-full" />,
        )
      )}
      {isContact && (
        <>
          {field('Téléphone', <input type="tel" maxLength={30} value={telephone} onChange={(event) => setTelephone(event.target.value)} className="form-field mt-1 w-full" />, '')}
          {field('E-mail', <input type="email" maxLength={200} value={email} onChange={(event) => setEmail(event.target.value)} className="form-field mt-1 w-full" />, '')}
        </>
      )}
      {field(
        'Précision (facultative)',
        <textarea rows={3} maxLength={1000} value={detail} onChange={(event) => setDetail(event.target.value)} className="form-field mt-1 w-full" />,
      )}
      {error && (
        <p role="alert" className="col-span-2 text-sm text-red-600">
          {error.message}
        </p>
      )}
      <div className="col-span-2 flex flex-wrap items-center justify-end gap-2">
        {item && (
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => window.confirm(`Supprimer « ${item.libelle} » ?`) && remove.mutate(item.id, { onSuccess: onClose })}
            className="mr-auto min-h-8 text-sm font-medium text-red-600 underline disabled:opacity-60"
          >
            Supprimer
          </button>
        )}
        <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900">
          Annuler
        </button>
        <button type="submit" disabled={save.isPending} className="btn-primary px-4 py-2">
          Enregistrer
        </button>
      </div>
    </form>
  )
}
