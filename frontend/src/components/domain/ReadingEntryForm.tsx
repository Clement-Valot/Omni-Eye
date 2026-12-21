// frontend/src/components/domain/ReadingEntryForm.tsx
import { FormEvent, useState } from 'react'
import { useSaveEntry } from '@/hooks/useEntries'
import type { Entry } from '@/types'
import { metricBoolean, metricInput, metricString } from '@/utils/metrics'
import { localIsoDate } from '@/utils/date'

// Une entrée = une session de lecture. `finished` marque la session où le
// livre a été terminé : c'est ce qui permet de compter les livres lus.
export interface ReadingMetrics {
  [key: string]: unknown
  book: string
  author?: string
  pages?: number
  durationMin?: number
  finished: boolean
}

function optionalPositive(raw: string): number | undefined | null {
  if (raw.trim() === '') return undefined
  const n = Number(raw)
  return Number.isFinite(n) && n > 0 ? n : null
}

export function ReadingEntryForm({
  onSuccess,
  entry,
}: {
  onSuccess?: () => void
  // Entrée à modifier ; absente = création.
  entry?: Entry
}) {
  const saveEntry = useSaveEntry(entry)
  const m = entry?.metrics

  const [date, setDate] = useState(entry?.date.slice(0, 10) ?? localIsoDate())
  const [book, setBook] = useState(metricString(m, 'book'))
  const [author, setAuthor] = useState(metricString(m, 'author'))
  const [pages, setPages] = useState(metricInput(m, 'pages'))
  const [durationMin, setDurationMin] = useState(metricInput(m, 'durationMin'))
  const [finished, setFinished] = useState(metricBoolean(m, 'finished'))
  const [notes, setNotes] = useState(entry?.notes ?? '')
  const [error, setError] = useState<string | null>(null)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)

    const pageCount = optionalPositive(pages)
    const duration = optionalPositive(durationMin)
    if (!book.trim()) {
      setError('Indique le livre')
      return
    }
    if (pageCount === null || duration === null) {
      setError('Pages et durée doivent être des nombres positifs')
      return
    }
    if (pageCount === undefined && duration === undefined && !finished) {
      setError('Renseigne au moins les pages lues, la durée, ou coche « Terminé »')
      return
    }

    const metrics: ReadingMetrics = {
      book: book.trim(),
      ...(author.trim() && { author: author.trim() }),
      ...(pageCount !== undefined && { pages: pageCount }),
      ...(duration !== undefined && { durationMin: duration }),
      finished,
    }

    try {
      await saveEntry.save({ domain: 'READING', date, metrics, notes: notes.trim() || undefined })
      setPages('')
      setDurationMin('')
      setFinished(false)
      setNotes('')
      onSuccess?.()
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors de la création')
    }
  }

  return (
    <form
      onSubmit={(e) => void handleSubmit(e)}
      className="space-y-4"
    >

      <div>
        <label htmlFor="reading-book" className="block text-sm font-medium text-gray-700">
          Livre
        </label>
        <input
          id="reading-book"
          type="text"
          required
          value={book}
          onChange={(e) => setBook(e.target.value)}
          placeholder="Titre du livre"
          className="mt-1 block w-full form-field"
        />
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="reading-author" className="block text-sm font-medium text-gray-700">
            Auteur
          </label>
          <input
            id="reading-author"
            type="text"
            value={author}
            onChange={(e) => setAuthor(e.target.value)}
            placeholder="Optionnel"
            className="mt-1 block w-full form-field"
          />
        </div>
        <div>
          <label htmlFor="reading-date" className="block text-sm font-medium text-gray-700">
            Date
          </label>
          <input
            id="reading-date"
            type="date"
            required
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="mt-1 block w-full form-field"
          />
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4">
        <div>
          <label htmlFor="reading-pages" className="block text-sm font-medium text-gray-700">
            Pages lues
          </label>
          <input
            id="reading-pages"
            type="number"
            min={1}
            value={pages}
            onChange={(e) => setPages(e.target.value)}
            placeholder="30"
            className="mt-1 block w-full form-field"
          />
        </div>
        <div>
          <label htmlFor="reading-duration" className="block text-sm font-medium text-gray-700">
            Durée (min)
          </label>
          <input
            id="reading-duration"
            type="number"
            min={1}
            value={durationMin}
            onChange={(e) => setDurationMin(e.target.value)}
            placeholder="45"
            className="mt-1 block w-full form-field"
          />
        </div>
      </div>

      <label className="flex items-center gap-2 text-sm text-gray-700">
        <input
          type="checkbox"
          checked={finished}
          onChange={(e) => setFinished(e.target.checked)}
          className="h-4 w-4 accent-brand-600"
        />
        Livre terminé
      </label>

      <div>
        <label htmlFor="reading-notes" className="block text-sm font-medium text-gray-700">
          Notes (optionnel)
        </label>
        <textarea
          id="reading-notes"
          value={notes}
          onChange={(e) => setNotes(e.target.value)}
          rows={2}
          className="mt-1 block w-full form-field"
        />
      </div>

      {error && <div className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

      <button type="submit" disabled={saveEntry.isPending} className="w-full btn-primary px-4 py-2.5">
        {saveEntry.isPending
          ? 'Enregistrement…'
          : saveEntry.isEditing
            ? 'Enregistrer les modifications'
            : 'Enregistrer la session'}
      </button>
    </form>
  )
}
