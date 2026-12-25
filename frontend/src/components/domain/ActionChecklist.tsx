// frontend/src/components/domain/ActionChecklist.tsx
//
// Action d'un agent à cocher étape par étape, puis à archiver avec un commentaire.
import { useState } from 'react'
import { useFinishAction } from '@/hooks/useAgents'
import type { AgentId } from '@/services/agents'
import { useSessionDraftStore } from '@/store/sessionDraftStore'
import type { AgentAction } from '@/types'
import { actionKey } from '@/utils/agentActions'
import { localIsoDate } from '@/utils/date'
import { setKeys } from '@/utils/programme'

interface ActionChecklistProps {
  agent: AgentId
  agentName: string
  action: AgentAction
  commentPlaceholder: string
}

export function ActionChecklist({ agent, agentName, action, commentPlaceholder }: ActionChecklistProps) {
  const id = `${agent}|${actionKey(action)}`
  const draft = useSessionDraftStore((state) => state.drafts[id])
  const update = useSessionDraftStore((state) => state.update)
  const discard = useSessionDraftStore((state) => state.discard)
  const finish = useFinishAction(agent)
  // Un commentaire déjà commencé reste visible au retour sur la page.
  const [hadComment] = useState(() => Boolean(draft?.comment))

  const [keys] = setKeys([{ nom: '', series: action.etapes }])
  const checked = new Set(draft?.checked)
  const done = keys.filter((key) => checked.has(key)).length
  const comment = draft?.comment ?? ''
  const isSaving = finish.isPending || finish.isSuccess

  const toggle = (key: string) =>
    update(id, { checked: checked.has(key) ? [...checked].filter((k) => k !== key) : [...checked, key] })

  const submit = () => {
    if (done === 0 && !window.confirm("Aucune étape n'est cochée. Archiver quand même cette action ?")) return
    finish.mutate(
      {
        titre: action.titre,
        echeance: action.echeance,
        etapes: action.etapes.map((texte, index) => ({ texte, fait: checked.has(keys[index]) })),
        commentaire: comment.trim() || undefined,
        date: localIsoDate(),
      },
      { onSuccess: () => discard(id) },
    )
  }

  return (
    <div className="space-y-3">
      <fieldset className="min-w-0">
        <legend className="sr-only">Étapes : {action.titre}</legend>
        {action.etapes.map((texte, index) => {
          const isChecked = checked.has(keys[index])
          return (
            <label key={index} className="flex min-h-10 cursor-pointer items-center gap-3 py-1 text-sm sm:min-h-8">
              <input
                type="checkbox"
                checked={isChecked}
                onChange={() => toggle(keys[index])}
                className="h-5 w-5 shrink-0 accent-brand-600"
              />
              <span className={`min-w-0 break-words ${isChecked ? 'text-gray-400 line-through' : 'text-gray-700'}`}>
                {texte}
              </span>
            </label>
          )
        })}
      </fieldset>

      {action.commentaire && (
        <details className="text-sm text-gray-600">
          <summary className="cursor-pointer font-medium text-gray-700">Commentaire de {agentName}</summary>
          <p className="mt-2 whitespace-pre-line break-words">{action.commentaire}</p>
        </details>
      )}

      <details className="text-sm" open={hadComment}>
        <summary className="cursor-pointer font-medium text-gray-700">Mon commentaire</summary>
        <textarea
          aria-label={`Mon commentaire sur ${action.titre}`}
          value={comment}
          onChange={(e) => update(id, { comment: e.target.value })}
          rows={2}
          maxLength={2000}
          placeholder={commentPlaceholder}
          className="mt-2 block w-full form-field"
        />
        <p className="mt-1 text-xs text-gray-500">{agentName} le lira pour préparer la suite.</p>
      </details>

      {finish.error && (
        <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">
          {finish.error.message}
        </div>
      )}

      <div className="flex items-center justify-end gap-3">
        <span className="text-sm text-gray-500">
          {done}/{keys.length}
        </span>
        <button type="button" onClick={submit} disabled={isSaving} className="btn-primary px-4 py-2.5">
          {isSaving ? 'Enregistrement…' : "Terminer l'action"}
        </button>
      </div>
    </div>
  )
}
