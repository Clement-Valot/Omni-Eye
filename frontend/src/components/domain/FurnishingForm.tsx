// frontend/src/components/domain/FurnishingForm.tsx
import { useState, type FormEvent, type ReactNode } from 'react'
import { useRemoveFurnishing, useSaveFurnishing } from '@/hooks/useFurnishings'
import type { Furnishing } from '@/types'
import { localIsoDate } from '@/utils/date'
import { PRIORITIES } from '@/utils/furnishings'
import { toLink } from '@/utils/todos'

interface FurnishingFormProps {
  item?: Furnishing // absent : nouvel article
  bought?: boolean // nouvel article déjà acheté
  types: string[]
  onClose: () => void
}

const NEW_TYPE = ' ' // jamais un nom de catégorie : ils sont enregistrés sans espaces autour

const toPrice = (value: string): number | null => (value.trim() === '' ? null : Number(value))
const toText = (value: number | null | undefined): string => (value === null || value === undefined ? '' : String(value))

export function FurnishingForm({ item, bought = false, types, onClose }: FurnishingFormProps) {
  const save = useSaveFurnishing()
  const remove = useRemoveFurnishing()
  const [achete, setAchete] = useState(item?.achete ?? bought)
  const [nom, setNom] = useState(item?.nom ?? '')
  const [type, setType] = useState(item?.type ?? '')
  const [newType, setNewType] = useState('')
  const [priorite, setPriorite] = useState(toText(item?.priorite))
  const [detail, setDetail] = useState(item?.detail ?? '')
  const [prixMin, setPrixMin] = useState(toText(item?.prixMin))
  const [prixMax, setPrixMax] = useState(toText(item?.prixMax))
  const [prix, setPrix] = useState(toText(item?.prix))
  const [date, setDate] = useState(item ? (item.date ?? '') : bought ? localIsoDate() : '')
  const [lien, setLien] = useState(item?.lien ?? '')
  const error = save.error ?? remove.error

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    save.mutate(
      {
        id: item?.id,
        item: {
          nom: nom.trim(),
          type: (type === NEW_TYPE ? newType : type).trim(),
          priorite: priorite ? Number(priorite) : null,
          detail: detail.trim() || null,
          prixMin: toPrice(prixMin),
          prixMax: toPrice(prixMax),
          prix: achete ? toPrice(prix) : null,
          date: achete ? date || null : null,
          lien: toLink(lien),
          achete,
        },
      },
      { onSuccess: onClose },
    )
  }

  const field = (label: string, input: ReactNode, className = '') => (
    <label className={`text-xs text-gray-600 ${className}`}>
      {label}
      {input}
    </label>
  )
  const price = (value: string, onChange: (value: string) => void, min = 0) => (
    <input
      type="number"
      inputMode="decimal"
      min={min}
      max={1_000_000}
      step={0.01}
      value={value}
      onChange={(event) => onChange(event.target.value)}
      className="form-field mt-1 w-full"
    />
  )

  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-3">
      {field(
        'Article',
        <input autoFocus required maxLength={120} pattern=".*\S.*" value={nom} onChange={(event) => setNom(event.target.value)} className="form-field mt-1 w-full" />,
        'col-span-2',
      )}
      {field(
        'Catégorie',
        <select required value={type} onChange={(event) => setType(event.target.value)} className="form-field mt-1 w-full">
          <option value="" disabled>
            Choisir
          </option>
          {types.map((name) => (
            <option key={name}>{name}</option>
          ))}
          <option value={NEW_TYPE}>Nouvelle catégorie…</option>
        </select>,
      )}
      {field(
        'Priorité',
        <select value={priorite} onChange={(event) => setPriorite(event.target.value)} className="form-field mt-1 w-full">
          <option value="">Aucune</option>
          {PRIORITIES.map((label, index) => (
            <option key={label} value={index + 1}>
              {label}
            </option>
          ))}
        </select>,
      )}
      {type === NEW_TYPE &&
        field(
          'Nom de la catégorie',
          <input autoFocus required maxLength={60} pattern=".*\S.*" value={newType} onChange={(event) => setNewType(event.target.value)} className="form-field mt-1 w-full" />,
          'col-span-2',
        )}
      <label className="col-span-2 flex items-center gap-3 text-sm text-gray-800">
        <input type="checkbox" checked={achete} onChange={(event) => setAchete(event.target.checked)} className="h-5 w-5 accent-brand-600" />
        Déjà acheté
      </label>
      {achete ? (
        <>
          {field('Prix payé (€)', price(prix, setPrix))}
          {field("Date d'achat", <input type="date" min="2000-01-01" max={localIsoDate()} value={date} onChange={(event) => setDate(event.target.value)} className="form-field mt-1 w-full" />)}
        </>
      ) : (
        <>
          {field('Prix estimé, de (€)', price(prixMin, setPrixMin))}
          {field('à (€)', price(prixMax, setPrixMax, Number(prixMin)))}
        </>
      )}
      {field(
        'Description ou magasin (facultatif)',
        <textarea rows={2} maxLength={500} value={detail} onChange={(event) => setDetail(event.target.value)} className="form-field mt-1 w-full" />,
        'col-span-2',
      )}
      {field(
        'Lien (facultatif)',
        <input inputMode="url" maxLength={1990} value={lien} onChange={(event) => setLien(event.target.value)} className="form-field mt-1 w-full" />,
        'col-span-2',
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
            onClick={() => window.confirm(`Supprimer « ${item.nom} » ?`) && remove.mutate(item.id, { onSuccess: onClose })}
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
