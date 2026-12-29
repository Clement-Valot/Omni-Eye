// frontend/src/components/domain/nutrition/FoodForm.tsx
import { useState, type FormEvent } from 'react'
import { useRemoveFood, useSaveFood } from '@/hooks/useNutrition'
import { FOOD_TYPES, type Food, type FoodInput, type FoodType, type MacroKey, type MicroKey } from '@/types/nutrition'
import { MACROS, MICROS } from '@/utils/nutrition'

interface FoodFormProps {
  food?: Food // absent : nouvel aliment
  initial?: Partial<FoodInput> // valeurs déjà connues d'un nouvel aliment
  onSaved: (id: string) => void
  onClose: () => void
}

const MONTHS = ['Janv.', 'Févr.', 'Mars', 'Avr.', 'Mai', 'Juin', 'Juil.', 'Août', 'Sept.', 'Oct.', 'Nov.', 'Déc.']
const toText = (value: number | null | undefined): string => (value == null ? '' : String(value))
const toNumber = (value: string): number | null => (value.trim() === '' ? null : Number(value))

export function FoodForm({ food, initial, onSaved, onClose }: FoodFormProps) {
  const known = food ?? initial
  const save = useSaveFood()
  const remove = useRemoveFood()
  const [nom, setNom] = useState(known?.nom ?? '')
  const [type, setType] = useState<FoodType | ''>(known?.type ?? '')
  const [macros, setMacros] = useState(() => Object.fromEntries(MACROS.map(({ key }) => [key, toText(known?.[key])])) as Record<MacroKey, string>)
  const [micros, setMicros] = useState(() => Object.fromEntries(MICROS.map(({ key }) => [key, toText(known?.micros?.[key])])) as Record<MicroKey, string>)
  const [prixKg, setPrixKg] = useState(toText(known?.prixKg))
  const [piece, setPiece] = useState(toText(known?.piece))
  const [saison, setSaison] = useState(known?.saison ?? [])
  const [conseille, setConseille] = useState(known?.conseille ?? null)
  const error = save.error ?? remove.error

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    if (type === '') return
    save.mutate(
      {
        id: food?.id,
        food: {
          nom: nom.trim(),
          type,
          ...(Object.fromEntries(MACROS.map(({ key }) => [key, toNumber(macros[key]) ?? 0])) as Record<MacroKey, number>),
          micros: Object.fromEntries(MICROS.flatMap(({ key }) => (micros[key].trim() === '' ? [] : [[key, Number(micros[key])]]))),
          prixKg: toNumber(prixKg),
          piece: toNumber(piece),
          saison,
          conseille,
          codeBarres: known?.codeBarres ?? null,
        },
      },
      { onSuccess: onSaved },
    )
  }

  const numeric = { type: 'number', min: 0, step: 'any', inputMode: 'decimal', className: 'form-field mt-1 w-full' } as const
  return (
    <form onSubmit={handleSubmit} className="grid grid-cols-2 gap-3 text-xs text-gray-600 sm:grid-cols-3">
      <label className="col-span-2">
        Aliment
        <input required maxLength={80} pattern=".*\S.*" value={nom} onChange={(event) => setNom(event.target.value)} className="form-field mt-1 w-full" />
      </label>
      <label className="col-span-2 sm:col-span-1">
        Type
        <select required value={type} onChange={(event) => setType(event.target.value as FoodType)} className="form-field mt-1 w-full">
          <option value="" disabled>
            Choisir
          </option>
          {FOOD_TYPES.map((value) => (
            <option key={value}>{value}</option>
          ))}
        </select>
      </label>
      <p className="col-span-full font-medium text-gray-700">Pour 100 g</p>
      {MACROS.map(({ key, label, unit }) => (
        <label key={key}>
          {label} ({unit})
          <input {...numeric} required={key !== 'fibres'} max={1000} value={macros[key]} onChange={(event) => setMacros({ ...macros, [key]: event.target.value })} />
        </label>
      ))}
      <details className="col-span-full">
        <summary className="cursor-pointer font-medium text-gray-700">Vitamines et minéraux (facultatif)</summary>
        <div className="mt-2 grid grid-cols-2 gap-3 sm:grid-cols-3">
          {MICROS.map(({ key, label, unit }) => (
            <label key={key}>
              {label} ({unit})
              <input {...numeric} value={micros[key]} onChange={(event) => setMicros({ ...micros, [key]: event.target.value })} />
            </label>
          ))}
        </div>
      </details>
      <label>
        Prix au kilo (€)
        <input {...numeric} max={1000} value={prixKg} onChange={(event) => setPrixKg(event.target.value)} />
      </label>
      <label>
        Poids d'une pièce (g)
        <input {...numeric} min={1} max={5000} value={piece} onChange={(event) => setPiece(event.target.value)} />
      </label>
      <label className="col-span-2 sm:col-span-1">
        Mon avis
        <select
          value={String(conseille)}
          onChange={(event) => setConseille(event.target.value === 'null' ? null : event.target.value === 'true')}
          className="form-field mt-1 w-full"
        >
          <option value="null">Sans avis</option>
          <option value="true">À privilégier</option>
          <option value="false">À limiter</option>
        </select>
      </label>
      <fieldset className="col-span-full">
        <legend>Saison (rien de coché : toute l'année)</legend>
        <div className="mt-1 flex flex-wrap gap-1">
          {MONTHS.map((label, index) => {
            const month = index + 1
            const checked = saison.includes(month)
            return (
              <label
                key={label}
                className={`cursor-pointer rounded-md px-2 py-1.5 ring-1 focus-within:ring-2 focus-within:ring-brand-500 ${checked ? 'bg-accent/40 text-gray-900 ring-accent' : 'ring-gray-200'}`}
              >
                <input
                  type="checkbox"
                  className="sr-only"
                  checked={checked}
                  onChange={() => setSaison(checked ? saison.filter((other) => other !== month) : [...saison, month].sort((a, b) => a - b))}
                />
                {label}
              </label>
            )
          })}
        </div>
      </fieldset>
      {error && (
        <p role="alert" className="col-span-full text-sm text-red-600">
          {error.message}
        </p>
      )}
      <div className="col-span-full flex flex-wrap items-center justify-end gap-2">
        {food && (
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => window.confirm(`Supprimer « ${food.nom} » ?`) && remove.mutate(food.id, { onSuccess: onClose })}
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
