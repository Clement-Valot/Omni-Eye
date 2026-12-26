// frontend/src/components/domain/ChoreForm.tsx
import { useState, type FormEvent } from 'react'
import { useSaveChore } from '@/hooks/useChores'
import type { Chore, ChoreUnit } from '@/types'
import { UNIT_LABELS } from '@/utils/chores'
import { localIsoDate } from '@/utils/date'
import { toLink } from '@/utils/todos'

interface ChoreFormProps {
  chore?: Chore // absente : nouvelle tâche
  onClose: () => void
}

export function ChoreForm({ chore, onClose }: ChoreFormProps) {
  const save = useSaveChore()
  const [nom, setNom] = useState(chore?.nom ?? '')
  const [nombre, setNombre] = useState(String(chore?.nombre ?? 1))
  const [unite, setUnite] = useState<ChoreUnit>(chore?.unite ?? 'semaine')
  const [conseil, setConseil] = useState(chore?.conseil ?? '')
  const [lien, setLien] = useState(chore?.lien ?? '')
  const [derniere, setDerniere] = useState(chore?.derniere ?? '')

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    save.mutate(
      { id: chore?.id, chore: {
          nom: nom.trim(),
          nombre: unite === 'besoin' ? 1 : Number(nombre),
          unite,
          derniere: derniere || null,
          conseil: conseil.trim() || null,
          lien: toLink(lien),
        } },
      { onSuccess: onClose },
    )
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 rounded-lg bg-gray-50 p-3 sm:grid-cols-2">
      <label className="text-xs text-gray-600 sm:col-span-2">
        Tâche
        <input
          autoFocus
          required
          maxLength={120}
          pattern=".*\S.*"
          value={nom}
          onChange={(event) => setNom(event.target.value)}
          placeholder="Nettoyer les vitres"
          className="form-field mt-1 w-full"
        />
      </label>
      <fieldset>
        <legend className="text-xs text-gray-600">Fréquence : tous les</legend>
        <div className="mt-1 flex gap-2">
          {unite !== 'besoin' && (
            <input
              type="number"
              required
              min={1}
              max={365}
              step={1}
              value={nombre}
              onChange={(event) => setNombre(event.target.value)}
              aria-label="Nombre"
              className="form-field w-20"
            />
          )}
          <select value={unite} onChange={(event) => setUnite(event.target.value as ChoreUnit)} aria-label="Unité" className="form-field min-w-0 flex-1">
            {(Object.keys(UNIT_LABELS) as ChoreUnit[]).map((key) => (
              <option key={key} value={key}>
                {UNIT_LABELS[key][1]}
              </option>
            ))}
          </select>
        </div>
      </fieldset>
      <label className="text-xs text-gray-600">
        Dernière fois (vide : jamais faite)
        <input
          type="date"
          min="2000-01-01"
          max={localIsoDate()}
          value={derniere}
          onChange={(event) => setDerniere(event.target.value)}
          className="form-field mt-1 block w-full"
        />
      </label>
      <label className="text-xs text-gray-600 sm:col-span-2">
        Conseil (facultatif)
        <textarea rows={2} maxLength={1000} value={conseil} onChange={(event) => setConseil(event.target.value)} className="form-field mt-1 w-full" />
      </label>
      <label className="text-xs text-gray-600 sm:col-span-2">
        Tutoriel (facultatif)
        <input inputMode="url" maxLength={1990} value={lien} onChange={(event) => setLien(event.target.value)} placeholder="Lien" className="form-field mt-1 w-full" />
      </label>
      {save.isError && (
        <p role="alert" className="text-sm text-red-600 sm:col-span-2">
          {save.error.message}
        </p>
      )}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900">
          Annuler
        </button>
        <button type="submit" disabled={save.isPending} className="btn-primary px-4 py-2">
          {save.isPending ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </form>
  )
}
