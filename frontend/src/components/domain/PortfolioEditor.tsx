// frontend/src/components/domain/PortfolioEditor.tsx
//
// Contenu de la fenêtre « Mes actions » : saisie à la main ou depuis un tableau Excel.
import { useRef, useState, type ChangeEvent, type FormEvent } from 'react'
import { useSavePortfolio } from '@/hooks/usePortfolio'
import type { PortfolioLine, Position } from '@/types'
import { localIsoDate } from '@/utils/date'
import { ImportError } from '@/utils/imports/files'
import { guessSymbol, parseDecimal, readPortfolio } from '@/utils/imports/portfolio'

interface Row {
  id: number
  placement: string
  valeur: string
  symbole: string
  nombre: string
  prixAchat: string
  dateAchat: string // vide : inconnue
}

const FIELDS: Array<{ key: Exclude<keyof Row, 'id'>; label: string; numeric?: boolean; isDate?: boolean; maxLength?: number }> = [
  { key: 'placement', label: 'Placement', maxLength: 60 },
  { key: 'valeur', label: 'Entreprise ou fonds', maxLength: 80 },
  { key: 'symbole', label: 'Symbole Yahoo', maxLength: 15 },
  { key: 'nombre', label: "Nombre d'actions", numeric: true, maxLength: 20 },
  { key: 'prixAchat', label: "Prix d'achat (€)", numeric: true, maxLength: 20 },
  { key: 'dateAchat', label: "Date d'achat (facultatif)", isDate: true },
]

export function PortfolioEditor({ lines, onSaved }: { lines: PortfolioLine[]; onSaved: () => void }) {
  const nextId = useRef(0)
  const toRow = ({ placement, valeur, symbole, nombre, prixAchat, dateAchat }: Position): Row => ({
    id: nextId.current++,
    placement,
    valeur,
    symbole,
    nombre: String(nombre).replace('.', ','),
    prixAchat: String(prixAchat).replace('.', ','),
    dateAchat: dateAchat ?? '',
  })
  const [rows, setRows] = useState<Row[]>(() => lines.map(toRow))
  const [error, setError] = useState<string | null>(null)
  const save = useSavePortfolio()

  const change = (id: number, values: Partial<Row>): void =>
    setRows((current) => current.map((row) => (row.id === id ? { ...row, ...values } : row)))

  async function handleFile(event: ChangeEvent<HTMLInputElement>): Promise<void> {
    const input = event.target
    const file = input.files?.[0]
    if (!file) return
    setError(null)
    try {
      setRows((await readPortfolio(file)).map(toRow))
    } catch (err) {
      setError(err instanceof ImportError ? err.message : 'Ce fichier est illisible.')
    } finally {
      input.value = '' // le même fichier peut être redéposé après correction
    }
  }

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    const positions = rows.map(({ placement, valeur, symbole, nombre, prixAchat, dateAchat }) => ({
      placement: placement.trim(),
      valeur: valeur.trim(),
      symbole: symbole.trim().toUpperCase(),
      nombre: parseDecimal(nombre),
      prixAchat: parseDecimal(prixAchat),
      ...(dateAchat && { dateAchat }),
    }))
    const wrong = positions.find(({ nombre, prixAchat }) => !(nombre > 0) || !(prixAchat > 0))
    if (wrong) {
      setError(`${wrong.valeur} : le nombre d'actions et le prix d'achat doivent être supérieurs à zéro.`)
      return
    }
    setError(null)
    save.mutate(positions, { onSuccess: onSaved, onError: () => setError('Enregistrement impossible. Vérifie les symboles et réessaie.') })
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <label className="cursor-pointer rounded-lg px-3 py-2 text-sm font-medium text-brand-700 ring-1 ring-brand-200 focus-within:ring-2 focus-within:ring-brand-500 hover:bg-brand-50">
          Importer un tableau Excel
          <input type="file" accept=".xlsx" onChange={(event) => void handleFile(event)} className="sr-only" />
        </label>
        <p className="text-sm text-gray-600">Le fichier est lu dans ton navigateur et remplace la liste ci-dessous.</p>
      </div>

      {rows.length > 0 && (
        <ul className="divide-y divide-gray-100">
          {rows.map((row) => (
            <li key={row.id} className="flex items-end gap-2 py-3">
              <div className="grid min-w-0 flex-1 grid-cols-2 gap-2 md:grid-cols-6">
                {FIELDS.map(({ key, label, numeric, isDate, maxLength }) => (
                  <label key={key} className="min-w-0 text-xs text-gray-600">
                    {label}
                    <input
                      required={!isDate}
                      type={isDate ? 'date' : 'text'}
                      max={isDate ? localIsoDate() : undefined}
                      value={row[key]}
                      maxLength={maxLength}
                      inputMode={numeric ? 'decimal' : undefined}
                      onChange={(event) => change(row.id, { [key]: event.target.value })}
                      onBlur={key === 'valeur' ? () => !row.symbole && change(row.id, { symbole: guessSymbol(row.valeur) }) : undefined}
                      className="form-field mt-1 w-full"
                    />
                  </label>
                ))}
              </div>
              <button
                type="button"
                aria-label={`Retirer ${row.valeur || 'cette ligne'}`}
                onClick={() => setRows((current) => current.filter(({ id }) => id !== row.id))}
                className="icon-btn"
              >
                <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </li>
          ))}
        </ul>
      )}

      <p className="text-xs text-gray-500">
        Le symbole est celui de la page de la valeur sur Yahoo Finance : MC.PA pour LVMH à Paris, NVDA pour Nvidia. La date d'achat sert à calculer ton rendement
        annuel réel ; pour plusieurs achats de la même action, fais une ligne par achat.
      </p>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error}
        </p>
      )}
      <div className="flex flex-wrap justify-between gap-3">
        <button
          type="button"
          disabled={rows.length >= 30}
          onClick={() =>
            setRows((current) => [
              ...current,
              { id: nextId.current++, placement: current[current.length - 1]?.placement ?? '', valeur: '', symbole: '', nombre: '', prixAchat: '', dateAchat: '' },
            ])
          }
          className="rounded-lg px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-100 disabled:opacity-60"
        >
          Ajouter une ligne
        </button>
        <button type="submit" disabled={save.isPending} className="btn-primary px-4 py-2">
          {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </form>
  )
}
