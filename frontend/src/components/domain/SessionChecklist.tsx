// frontend/src/components/domain/SessionChecklist.tsx
//
// Séance de Turabdos à cocher série par série, puis à archiver.
import { useState } from 'react'
import { useCreateEntry } from '@/hooks/useEntries'
import { useSessionDraftStore } from '@/store/sessionDraftStore'
import type { PlannedSession } from '@/types'
import { localIsoDate } from '@/utils/date'
import { sessionKey, setKeys } from '@/utils/programme'

export function SessionChecklist({ session }: { session: PlannedSession }) {
  const id = sessionKey(session)
  const draft = useSessionDraftStore((state) => state.drafts[id])
  const update = useSessionDraftStore((state) => state.update)
  const discard = useSessionDraftStore((state) => state.discard)
  const create = useCreateEntry()
  const [error, setError] = useState<string | null>(null)

  const keys = setKeys(session.blocs)
  const checked = new Set(draft?.checked)
  const total = keys.flat().length
  const done = keys.flat().filter((key) => checked.has(key)).length
  const comment = draft?.comment ?? ''
  const durationMin = draft?.durationMin ?? String(session.dureeMin)

  const toggle = (key: string) =>
    update(id, { checked: checked.has(key) ? [...checked].filter((k) => k !== key) : [...checked, key] })

  const finish = () => {
    const duration = Number(durationMin)
    if (!Number.isInteger(duration) || duration < 1 || duration > 1440) {
      setError('La durée doit être un nombre entier de minutes')
      return
    }
    if (done === 0 && !window.confirm("Aucune série n'est cochée. Terminer quand même la séance ?")) return
    setError(null)
    create.mutate(
      {
        domain: 'SPORT',
        date: localIsoDate(),
        metrics: {
          activity: session.titre,
          durationMin: duration,
          intensity: session.intensite,
          programme: {
            date: session.date,
            titre: session.titre,
            blocs: session.blocs.map((block, b) => ({
              nom: block.nom,
              series: block.series.map((texte, s) => ({ texte, fait: checked.has(keys[b][s]) })),
            })),
          },
        },
        notes: comment.trim() || undefined,
      },
      { onSuccess: () => discard(id) },
    )
  }
  const failure = error ?? create.error?.message
  const isSaving = create.isPending || create.isSuccess

  return (
    <div className="space-y-5">
      <div className="grid gap-x-8 gap-y-5 lg:grid-cols-2">
        {session.blocs.map((block, b) => (
          <fieldset key={b} className="min-w-0">
            <legend className="text-sm font-semibold text-gray-900">{block.nom}</legend>
            {block.consigne && <p className="mt-0.5 break-words text-xs text-gray-500">{block.consigne}</p>}
            <div className="mt-1">
              {block.series.map((texte, s) => {
                const isChecked = checked.has(keys[b][s])
                return (
                  <label key={s} className="flex min-h-10 cursor-pointer items-center gap-3 py-1 text-sm sm:min-h-8">
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => toggle(keys[b][s])}
                      className="h-5 w-5 shrink-0 accent-brand-600"
                    />
                    <span
                      className={`min-w-0 whitespace-pre-line break-words ${isChecked ? 'text-gray-400 line-through' : 'text-gray-700'}`}
                    >
                      {texte}
                    </span>
                  </label>
                )
              })}
            </div>
          </fieldset>
        ))}
      </div>

      {session.commentaire && (
        <details className="text-sm text-gray-600">
          <summary className="cursor-pointer font-medium text-gray-700">Commentaire de Turabdos</summary>
          <p className="mt-2 whitespace-pre-line break-words">{session.commentaire}</p>
        </details>
      )}

      <div>
        <label htmlFor="session-comment" className="block text-sm font-medium text-gray-700">
          Mon commentaire
        </label>
        <textarea
          id="session-comment"
          value={comment}
          onChange={(e) => update(id, { comment: e.target.value })}
          rows={3}
          maxLength={2000}
          placeholder="Ressenti, douleurs, séries réduites, exercices adaptés…"
          className="mt-1 block w-full form-field"
        />
        <p className="mt-1 text-xs text-gray-500">Turabdos le lira pour préparer la suite.</p>
      </div>

      {failure && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {failure}
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <label className="flex items-center gap-2 text-sm text-gray-700">
          Durée réelle
          <input
            type="number"
            inputMode="numeric"
            min={1}
            max={1440}
            value={durationMin}
            onChange={(e) => update(id, { durationMin: e.target.value })}
            className="w-20 form-field"
          />
          min
        </label>
        <div className="flex items-center gap-3">
          <span className="text-sm text-gray-500">
            {done}/{total}
          </span>
          <button type="button" onClick={finish} disabled={isSaving} className="btn-primary px-4 py-2.5">
            {isSaving ? 'Enregistrement…' : 'Terminer la séance'}
          </button>
        </div>
      </div>
    </div>
  )
}
