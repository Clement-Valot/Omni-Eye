// frontend/src/components/domain/Comments.tsx
//
// Bouton et fenêtre des commentaires d'une tâche. Sur une routine, chaque ligne
// est aussi une réalisation, commentée ou non.
import { useState, type FormEvent } from 'react'
import { Modal } from '@/components/ui/Modal'
import { useCreateJournalEntry, useJournal, useRemoveJournalEntry, useUpdateJournalEntry } from '@/hooks/useJournal'
import type { JournalEntry, JournalTarget } from '@/types/harada'
import { formatDay, localIsoDate } from '@/utils/date'

function EntryForm({ cible, entry, onClose }: { cible: JournalTarget; entry?: JournalEntry; onClose?: () => void }) {
  const isRoutine = cible.startsWith('routine|')
  const create = useCreateJournalEntry()
  const update = useUpdateJournalEntry()
  const [date, setDate] = useState(entry?.date ?? localIsoDate())
  const [texte, setTexte] = useState(entry?.texte ?? '')
  const error = create.error ?? update.error

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    const input = { date, texte: texte.trim() || null }
    if (entry) update.mutate({ id: entry.id, entry: input }, { onSuccess: onClose })
    else create.mutate({ cible, ...input }, { onSuccess: () => setTexte('') })
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 rounded-lg bg-gray-50 p-3">
      <label className="text-xs text-gray-600">
        {isRoutine ? 'Fait le' : 'Date'}
        <input type="date" required min="2000-01-01" max={localIsoDate()} value={date} onChange={(event) => setDate(event.target.value)} className="form-field mt-1 block" />
      </label>
      <label className="text-xs text-gray-600">
        Commentaire{isRoutine && ' (facultatif)'}
        <textarea
          autoFocus={entry !== undefined}
          required={!isRoutine}
          rows={4}
          maxLength={5000}
          value={texte}
          onChange={(event) => setTexte(event.target.value)}
          placeholder="Ce que tu en retiens, des détails utiles…"
          className="form-field mt-1 w-full"
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error.message}
        </p>
      )}
      <div className="flex justify-end gap-2">
        {onClose && (
          <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900">
            Annuler
          </button>
        )}
        <button type="submit" disabled={create.isPending || update.isPending || (!isRoutine && texte.trim() === '')} className="btn-primary px-4 py-2">
          {entry ? 'Enregistrer' : isRoutine ? 'Ajouter une réalisation' : 'Ajouter'}
        </button>
      </div>
    </form>
  )
}

function Journal({ cible, entries, initialId }: { cible: JournalTarget; entries: JournalEntry[]; initialId?: string }) {
  const remove = useRemoveJournalEntry()
  const [editing, setEditing] = useState(initialId)
  const isRoutine = cible.startsWith('routine|')
  return (
    <div className="space-y-4">
      {editing === undefined && <EntryForm cible={cible} />}
      {remove.isError && (
        <p role="alert" className="text-sm text-red-600">
          Suppression impossible. Réessaie.
        </p>
      )}
      <ul className="divide-y divide-gray-100 text-sm">
        {entries.map((entry) =>
          editing === entry.id ? (
            <li key={entry.id} className="py-3">
              <EntryForm cible={cible} entry={entry} onClose={() => setEditing(undefined)} />
            </li>
          ) : (
            <li key={entry.id} className="py-3">
              <div className="flex flex-wrap items-center gap-x-4">
                <span className="mr-auto font-medium text-gray-900">{formatDay(entry.date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span>
                <button type="button" onClick={() => setEditing(entry.id)} className="min-h-10 text-xs font-medium text-brand-700 underline">
                  {entry.texte ? 'Modifier' : 'Commenter'}
                </button>
                <button
                  type="button"
                  disabled={remove.isPending}
                  onClick={() => window.confirm(isRoutine ? 'Supprimer cette réalisation ?' : 'Supprimer ce commentaire ?') && remove.mutate(entry.id)}
                  className="min-h-10 text-xs font-medium text-red-600 underline disabled:opacity-60"
                >
                  Supprimer
                </button>
              </div>
              {entry.texte && <p className="whitespace-pre-line break-words text-gray-700">{entry.texte}</p>}
            </li>
          ),
        )}
      </ul>
    </div>
  )
}

interface CommentsProps {
  cible: JournalTarget
  nom: string
  entryId?: string // ligne à modifier dès l'ouverture
  label?: string // lien en toutes lettres, au lieu de l'icône
}

export function Comments({ cible, nom, entryId, label }: CommentsProps) {
  const { data } = useJournal()
  const [open, setOpen] = useState(false)
  const entries = data?.filter((entry) => entry.cible === cible) ?? []
  const count = entries.filter(({ texte }) => texte !== null).length

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        disabled={!data}
        aria-label={label ? undefined : `Commentaires de « ${nom} »${count > 0 ? ` (${count})` : ''}`}
        title={label ? undefined : 'Commentaires'}
        className={label ? 'font-medium text-brand-700 underline' : 'inline-flex h-10 min-w-10 shrink-0 items-center justify-center gap-1 rounded-lg px-1.5 text-xs font-medium text-gray-600 hover:bg-gray-100'}
      >
        {label ?? (
          <>
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a8 8 0 0 1-8 8H4l2-3.2A8 8 0 1 1 21 12z" />
            </svg>
            {count > 0 && count}
          </>
        )}
      </button>
      <Modal open={open} onClose={() => setOpen(false)} title={nom}>
        <Journal cible={cible} entries={entries} initialId={entryId} />
      </Modal>
    </>
  )
}
