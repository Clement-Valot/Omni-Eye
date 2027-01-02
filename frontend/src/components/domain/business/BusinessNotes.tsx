// frontend/src/components/domain/business/BusinessNotes.tsx
//
// Idées et projets, ou fiches de l'organisation, rangés par groupe.
import { useState, type FormEvent } from 'react'
import { Modal } from '@/components/ui/Modal'
import { useBusinessNotes, useRemoveBusinessNote, useSaveBusinessNote } from '@/hooks/useBusiness'
import { BUSINESS_SECTIONS, type BusinessNote, type BusinessSection } from '@/types/business'
import { formatDay } from '@/utils/date'
import { hostOf, toLink } from '@/utils/todos'

function NoteForm({ section, note, onClose }: { section: BusinessSection; note?: BusinessNote; onClose: () => void }) {
  const { groups, groupLabel } = BUSINESS_SECTIONS[section]
  const save = useSaveBusinessNote()
  const remove = useRemoveBusinessNote()
  const [titre, setTitre] = useState(note?.titre ?? '')
  const [groupe, setGroupe] = useState(note?.groupe ?? Object.keys(groups)[0])
  const [texte, setTexte] = useState(note?.texte ?? '')
  const [lien, setLien] = useState(note?.lien ?? '')
  const [date, setDate] = useState(note?.date ?? '')
  const error = save.error ?? remove.error

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    save.mutate({ id: note?.id, note: { rubrique: section, groupe, titre: titre.trim(), texte: texte.trim() || null, lien: toLink(lien), date: date || null } }, { onSuccess: onClose })
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
      <label className="text-xs text-gray-600 sm:col-span-2">
        Titre
        <input autoFocus={!note} required maxLength={200} pattern=".*\S.*" value={titre} onChange={(event) => setTitre(event.target.value)} className="form-field mt-1 w-full" />
      </label>
      <label className="text-xs text-gray-600">
        {groupLabel}
        <select value={groupe} onChange={(event) => setGroupe(event.target.value)} className="form-field mt-1 block w-full">
          {Object.entries(groups).map(([id, label]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label className="text-xs text-gray-600">
        Échéance (facultatif)
        <input type="date" value={date} onChange={(event) => setDate(event.target.value)} className="form-field mt-1 block w-full" />
      </label>
      <label className="text-xs text-gray-600 sm:col-span-2">
        Notes (facultatif)
        <textarea rows={7} maxLength={10_000} value={texte} onChange={(event) => setTexte(event.target.value)} className="form-field mt-1 w-full" />
      </label>
      <label className="text-xs text-gray-600 sm:col-span-2">
        Lien (facultatif)
        <input inputMode="url" maxLength={1990} value={lien} onChange={(event) => setLien(event.target.value)} className="form-field mt-1 w-full" />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-600 sm:col-span-2">
          {error.message}
        </p>
      )}
      <div className="flex items-center justify-end gap-2 sm:col-span-2">
        {note && (
          <button
            type="button"
            disabled={remove.isPending}
            onClick={() => window.confirm(`Supprimer « ${note.titre} » ?`) && remove.mutate(note.id, { onSuccess: onClose })}
            className="mr-auto min-h-10 text-sm font-medium text-red-600 underline disabled:opacity-60"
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

export function BusinessNotes({ section }: { section: BusinessSection }) {
  const { add, empty, groups } = BUSINESS_SECTIONS[section]
  const { data, isLoading, isError } = useBusinessNotes()
  const [open, setOpen] = useState<BusinessNote | 'new' | null>(null)
  const close = () => setOpen(null)
  const notes = data?.filter(({ rubrique }) => rubrique === section) ?? []

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex justify-end">
        <button type="button" onClick={() => setOpen('new')} className="btn-primary px-4 py-2">
          {add}
        </button>
      </div>
      {isLoading && <div className="mt-3 h-40 animate-pulse rounded-lg bg-gray-100" />}
      {isError && <p className="mt-3 text-sm text-red-600">Impossible de charger tes fiches.</p>}
      {data && notes.length === 0 && <p className="mt-3 text-sm text-gray-600">{empty}</p>}
      {Object.entries(groups).map(([id, label]) => {
        const items = notes.filter(({ groupe }) => groupe === id)
        if (items.length === 0) return null
        return (
          <section key={id} aria-label={label} className="mt-4">
            <h2 className="rounded-lg bg-accent/25 px-3 py-1.5 text-sm font-semibold text-gray-900">
              {label} ({items.length})
            </h2>
            <ul className="divide-y divide-gray-100">
              {items.map((note) => (
                <li key={note.id} className="px-3 py-3 text-sm">
                  <div className="flex flex-wrap items-baseline gap-x-3">
                    <button type="button" onClick={() => setOpen(note)} title="Modifier" className="min-w-0 break-words text-left font-medium text-gray-900 hover:underline">
                      {note.titre}
                    </button>
                    {note.date && <span className="text-xs text-gray-600">Échéance le {formatDay(note.date, { day: 'numeric', month: 'long', year: 'numeric' })}</span>}
                    {note.lien && (
                      <a href={note.lien} target="_blank" rel="noreferrer" className="text-xs font-medium text-brand-700 underline">
                        {hostOf(note.lien)}
                      </a>
                    )}
                  </div>
                  {note.texte && <p className="mt-1 whitespace-pre-line break-words text-gray-700">{note.texte}</p>}
                </li>
              ))}
            </ul>
          </section>
        )
      })}
      <Modal open={open !== null} onClose={close} title={open === 'new' ? add : 'Modifier la fiche'}>
        {open !== null && <NoteForm section={section} note={open === 'new' ? undefined : open} onClose={close} />}
      </Modal>
    </section>
  )
}
