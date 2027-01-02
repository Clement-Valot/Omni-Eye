// frontend/src/components/domain/ChoreManager.tsx
//
// Contenu de la fenêtre « Tâches ménagères » : toutes les tâches, dues ou non.
import { useState } from 'react'
import { useChores, useRemoveChore } from '@/hooks/useChores'
import { dueLabel, frequencyLabel } from '@/utils/chores'
import { formatDay } from '@/utils/date'
import { Comments } from './Comments'
import { ChoreForm } from './ChoreForm'

const NEW = 'new'

export function ChoreManager() {
  const { data, isLoading, isError } = useChores()
  const remove = useRemoveChore()
  const [editing, setEditing] = useState<string | null>(null)
  const close = () => setEditing(null)

  if (isLoading) return <div className="h-48 animate-pulse rounded-lg bg-gray-100" />
  if (isError || !data) return <p className="text-sm text-red-600">Impossible de charger tes tâches.</p>

  return (
    <div className="space-y-4">
      {editing === NEW ? (
        <ChoreForm onClose={close} />
      ) : (
        <button type="button" onClick={() => setEditing(NEW)} className="btn-primary px-4 py-2">
          Ajouter une tâche
        </button>
      )}
      {remove.isError && (
        <p role="alert" className="text-sm text-red-600">
          Suppression impossible. Réessaie.
        </p>
      )}
      {data.length === 0 && editing !== NEW && <p className="text-sm text-gray-600">Aucune tâche pour l'instant.</p>}
      <ul className="divide-y divide-gray-100">
        {data.map((chore) =>
          editing === chore.id ? (
            <li key={chore.id} className="py-3">
              <ChoreForm chore={chore} onClose={close} />
            </li>
          ) : (
            <li key={chore.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-3 text-sm">
              <div className="min-w-0 flex-1 basis-48">
                <p className="break-words font-medium text-gray-900">{chore.nom}</p>
                <p className="text-xs text-gray-600">
                  {frequencyLabel(chore)}
                  {chore.derniere && ` · faite le ${formatDay(chore.derniere, { day: 'numeric', month: 'long', year: 'numeric' })}`}
                </p>
              </div>
              <span className={`text-xs ${chore.aFaire ? 'font-semibold text-gray-900' : 'text-gray-600'}`}>{dueLabel(chore)}</span>
              <span className="flex items-center gap-3 text-xs font-medium">
                <Comments cible={`menage|${chore.id}`} nom={chore.nom} />
                <button type="button" onClick={() => setEditing(chore.id)} aria-label={`Modifier ${chore.nom}`} className="min-h-8 text-brand-700 underline">
                  Modifier
                </button>
                <button
                  type="button"
                  disabled={remove.isPending}
                  onClick={() => window.confirm(`Supprimer « ${chore.nom} » ?`) && remove.mutate(chore.id)}
                  aria-label={`Supprimer ${chore.nom}`}
                  className="min-h-8 text-red-600 underline disabled:opacity-60"
                >
                  Supprimer
                </button>
              </span>
            </li>
          ),
        )}
      </ul>
    </div>
  )
}
