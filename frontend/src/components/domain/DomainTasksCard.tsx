// frontend/src/components/domain/DomainTasksCard.tsx
//
// Actions de la grille Harada rattachées à ce domaine, à cocher. Absente tant
// qu'il n'y en a pas.
import { useState, type FormEvent } from 'react'
import { useDomainTasks, useRemoveDomainTask, useSetDomainTaskDone, useUpdateDomainTask } from '@/hooks/useDomainTasks'
import type { Domain } from '@/types'
import type { DomainTask } from '@/types/harada'
import { dueLabel, frequencyLabel } from '@/utils/chores'
import { formatDay, localIsoDate } from '@/utils/date'
import { FrequencyField } from './FrequencyField'

const detailOf = ({ frequence, prochaine, derniere }: DomainTask): string => {
  if (!frequence) return derniere ? `Faite le ${formatDay(derniere, { day: 'numeric', month: 'long' })}` : 'Une seule fois'
  return `${dueLabel({ prochaine, unite: frequence.unite })} · ${frequencyLabel(frequence).toLowerCase()}`
}

function EditForm({ task, onClose }: { task: DomainTask; onClose: () => void }) {
  const update = useUpdateDomainTask()
  const [nom, setNom] = useState(task.nom)
  const [frequence, setFrequence] = useState(task.frequence)

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    update.mutate({ id: task.id, task: { nom: nom.trim(), domaine: task.domaine, frequence } }, { onSuccess: onClose })
  }

  return (
    <form onSubmit={handleSubmit} className="grid gap-3 rounded-lg bg-gray-50 p-3 sm:grid-cols-2">
      <label className="text-xs text-gray-600 sm:col-span-2">
        Action
        <input autoFocus required maxLength={200} pattern=".*\S.*" value={nom} onChange={(event) => setNom(event.target.value)} className="form-field mt-1 w-full" />
      </label>
      {frequence && <FrequencyField value={frequence} onChange={setFrequence} />}
      {update.isError && (
        <p role="alert" className="text-sm text-red-600 sm:col-span-2">
          {update.error.message}
        </p>
      )}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900">
          Annuler
        </button>
        <button type="submit" disabled={update.isPending} className="btn-primary px-4 py-2">
          Enregistrer
        </button>
      </div>
    </form>
  )
}

export function DomainTasksCard({ domain }: { domain: Domain }) {
  const { data } = useDomainTasks()
  const setDone = useSetDomainTaskDone()
  const remove = useRemoveDomainTask()
  const [last, setLast] = useState<DomainTask | null>(null)
  const [editing, setEditing] = useState<string | null>(null)
  const tasks = data?.filter(({ domaine }) => domaine === domain) ?? []
  const due = tasks.filter(({ aFaire }) => aFaire)
  if (tasks.length === 0) return null

  const check = (task: DomainTask) => setDone.mutate({ id: task.id, derniere: localIsoDate() }, { onSuccess: () => setLast(task) })

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <h2 className="text-sm font-medium text-gray-500">Actions de ma grille à faire</h2>
      {due.length === 0 && <p className="mt-2 text-sm text-gray-700">Tout est fait.</p>}
      <ul className="mt-1 grid gap-x-8 sm:grid-cols-2">
        {due.map((task) => (
          <li key={task.id}>
            <label className="flex min-h-11 cursor-pointer items-center gap-3 py-1.5 text-sm">
              <input
                type="checkbox"
                checked={setDone.isPending && setDone.variables.id === task.id}
                disabled={setDone.isPending}
                onChange={() => check(task)}
                className="h-5 w-5 shrink-0 accent-brand-600"
              />
              <span className="min-w-0">
                <span className="block break-words font-medium text-gray-900">{task.nom}</span>
                <span className="block text-xs text-gray-600">{detailOf(task)}</span>
              </span>
            </label>
          </li>
        ))}
      </ul>
      {(setDone.isError || remove.isError) && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          Enregistrement impossible. Réessaie.
        </p>
      )}
      {last && (
        <p role="status" className="mt-2 text-sm text-gray-600">
          « {last.nom} » est faite.{' '}
          <button
            type="button"
            disabled={setDone.isPending}
            onClick={() => setDone.mutate({ id: last.id, derniere: last.derniere }, { onSuccess: () => setLast(null) })}
            className="font-medium text-brand-700 underline"
          >
            Annuler
          </button>
        </p>
      )}
      <details className="mt-2 text-sm">
        <summary className="cursor-pointer font-medium text-gray-700">Toutes les actions ({tasks.length})</summary>
        <ul className="divide-y divide-gray-100">
          {tasks.map((task) =>
            editing === task.id ? (
              <li key={task.id} className="py-3">
                <EditForm task={task} onClose={() => setEditing(null)} />
              </li>
            ) : (
              <li key={task.id} className="flex flex-wrap items-center gap-x-4 gap-y-1 py-2">
                <span className="min-w-0 flex-1 basis-48 break-words text-gray-900">
                  {task.nom} <span className="block text-xs text-gray-600">{detailOf(task)}</span>
                </span>
                <span className="flex gap-3 text-xs font-medium">
                  <button type="button" onClick={() => setEditing(task.id)} aria-label={`Modifier ${task.nom}`} className="min-h-10 text-brand-700 underline">
                    Modifier
                  </button>
                  <button
                    type="button"
                    disabled={remove.isPending}
                    onClick={() => window.confirm(`Supprimer « ${task.nom} » ? Elle ne comptera plus dans ta grille.`) && remove.mutate(task.id)}
                    aria-label={`Supprimer ${task.nom}`}
                    className="min-h-10 text-red-600 underline disabled:opacity-60"
                  >
                    Supprimer
                  </button>
                </span>
              </li>
            ),
          )}
        </ul>
      </details>
    </section>
  )
}
