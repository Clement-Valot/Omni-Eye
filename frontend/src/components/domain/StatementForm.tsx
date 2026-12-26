// frontend/src/components/domain/StatementForm.tsx
//
// Relevé du mois : une date et la valeur de chaque placement.
import { useState, type FormEvent } from 'react'
import { useSaveStatements } from '@/hooks/useInvestments'
import type { Investment, InvestmentId, InvestmentStatement, SaveStatementsInput } from '@/types'
import { localIsoDate } from '@/utils/date'
import { formatCurrency } from '@/utils/format'
import { parseDecimal } from '@/utils/imports/portfolio'

type Field = 'valeur' | 'verse' | 'revenus'
type Draft = Record<Field, string>

const EMPTY: Draft = { valeur: '', verse: '', revenus: '' }
const LABELS: Record<Field, string> = {
  valeur: 'Valeur actuelle (€)',
  verse: "Total versé depuis l'ouverture (€)",
  revenus: 'Dividendes reçus depuis le dernier relevé (€)',
}
const toText = (value: number | null): string => (value === null ? '' : String(value).replace('.', ','))

interface StatementFormProps {
  investments: Investment[] // un seul quand un relevé est corrigé
  edited?: InvestmentStatement
  onSaved: () => void
}

export function StatementForm({ investments, edited, onSaved }: StatementFormProps) {
  const [date, setDate] = useState(edited?.date ?? localIsoDate())
  const [drafts, setDrafts] = useState<Partial<Record<InvestmentId, Draft>>>(() =>
    edited
      ? { [investments[0].id]: { valeur: toText(edited.valeur), verse: toText(edited.verse), revenus: edited.revenus > 0 ? toText(edited.revenus) : '' } }
      : {},
  )
  const [error, setError] = useState<string | null>(null)
  const save = useSaveStatements()

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    const releves: SaveStatementsInput['releves'] = {}
    for (const { id, nom } of investments) {
      const draft = drafts[id] ?? EMPTY
      if (Object.values(draft).every((text) => !text.trim())) continue
      const read = (field: Field): number | undefined => (draft[field].trim() ? parseDecimal(draft[field]) : undefined)
      const [valeur, verse, revenus] = [read('valeur'), read('verse'), read('revenus')]
      if (valeur === undefined || [valeur, verse, revenus].some((value) => value !== undefined && !(value >= 0))) {
        setError(`${nom} : saisis la valeur actuelle, en chiffres.`)
        return
      }
      releves[id] = { valeur, ...(verse !== undefined && { verse }), ...(revenus !== undefined && { revenus }) }
    }
    if (Object.keys(releves).length === 0) {
      setError('Saisis au moins une valeur.')
      return
    }
    setError(null)
    save.mutate({ date, releves }, { onSuccess: onSaved, onError: () => setError('Enregistrement impossible. Réessaie.') })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <label className="block text-xs text-gray-600">
        Date du relevé
        <input
          type="date"
          required
          min="2000-01-01"
          max={localIsoDate()}
          disabled={edited !== undefined}
          value={date}
          onChange={(event) => setDate(event.target.value)}
          className="form-field mt-1 block w-full sm:w-48"
        />
      </label>
      {investments.map(({ id, nom, support, releves }) => {
        const last = releves[releves.length - 1]
        const fields: Field[] = id === 'scpi' ? ['valeur', 'verse', 'revenus'] : ['valeur', 'verse']
        return (
          <fieldset key={id}>
            <legend className="text-sm font-semibold text-gray-900">
              {nom} <span className="font-normal text-gray-500">{support}</span>
            </legend>
            <div className="mt-2 grid gap-3 sm:grid-cols-2">
              {fields.map((field) => (
                <label key={field} className="text-xs text-gray-600">
                  {LABELS[field]}
                  <input
                    type="text"
                    inputMode="decimal"
                    value={drafts[id]?.[field] ?? ''}
                    onChange={(event) => setDrafts((current) => ({ ...current, [id]: { ...EMPTY, ...current[id], [field]: event.target.value } }))}
                    className="form-field mt-1 w-full"
                  />
                  {!edited && last && field !== 'revenus' && last[field] !== null && (
                    <span className="mt-1 block text-gray-500">Dernier relevé : {formatCurrency(last[field], 'EUR')}</span>
                  )}
                </label>
              ))}
            </div>
          </fieldset>
        )
      })}
      <p className="text-xs text-gray-500">
        Seule la valeur est obligatoire. Le total versé évite de compter un versement comme un gain : laisse-le vide s'il n'a pas changé. Un relevé déjà saisi à
        la même date est remplacé.
      </p>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="flex justify-end">
        <button type="submit" disabled={save.isPending} className="btn-primary px-4 py-2">
          {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </form>
  )
}
