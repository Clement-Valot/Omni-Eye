// frontend/src/components/domain/ChoresCard.tsx
//
// Tâches ménagères dues, à cocher. Cochée, une tâche disparaît jusqu'à sa
// prochaine échéance.
import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useChores, useCompleteChore, useSaveChore } from '@/hooks/useChores'
import type { Chore } from '@/types'
import { dueLabel, frequencyLabel } from '@/utils/chores'
import { Comments } from './Comments'
import { ChoreTip } from './ChoreTip'
import { PushToggle } from './PushToggle'

export function ChoresCard({ onManage }: { onManage: () => void }) {
  const { data, isLoading, isError } = useChores()
  const complete = useCompleteChore()
  const restore = useSaveChore()
  const [last, setLast] = useState<Chore | null>(null)
  const due = data?.filter(({ aFaire }) => aFaire) ?? []
  const next = data?.find(({ aFaire, prochaine }) => !aFaire && prochaine !== null)

  const check = (chore: Chore) => complete.mutate(chore.id, { onSuccess: () => setLast(chore) })
  const undo = ({ id, nom, nombre, unite, derniere, conseil, lien }: Chore) =>
    restore.mutate({ id, chore: { nom, nombre, unite, derniere, conseil, lien } }, { onSuccess: () => setLast(null) })

  return (
    <section className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-sm font-medium text-gray-500">Tâches ménagères à faire</h2>
        <button type="button" onClick={onManage} className="btn-primary shrink-0 px-3 py-1.5">
          Tâches ménagères
        </button>
      </div>
      {isLoading && <div className="mt-3 h-24 animate-pulse rounded-lg bg-gray-100" />}
      {isError && <p className="mt-3 text-sm text-red-600">Impossible de charger tes tâches.</p>}
      {data?.length === 0 && (
        <p className="mt-3 text-sm text-gray-600">
          Aucune tâche enregistrée.{' '}
          <button type="button" onClick={onManage} className="font-medium text-brand-700 underline">
            Ajouter une tâche
          </button>
        </p>
      )}
      {data && data.length > 0 && due.length === 0 && (
        <p className="mt-3 text-sm text-gray-700">
          Tout est fait.{next && ` Prochaine : ${next.nom}, ${dueLabel(next).toLowerCase()}.`}
        </p>
      )}
      {due.length > 0 && (
        <ul className="mt-2 grid gap-x-8 sm:grid-cols-2">
          {due.map((chore) => {
            const isChecking = complete.isPending && complete.variables === chore.id
            return (
              <li key={chore.id}>
                <div className="flex items-center gap-1">
                  <label className="flex min-h-11 min-w-0 flex-1 cursor-pointer items-center gap-3 py-1.5 text-sm">
                    <input
                      type="checkbox"
                      checked={isChecking}
                      disabled={complete.isPending}
                      onChange={() => check(chore)}
                      className="h-5 w-5 shrink-0 accent-brand-600"
                    />
                    <span className="min-w-0">
                      <span className="block break-words font-medium text-gray-900">{chore.nom}</span>
                      <span className="block text-xs text-gray-600">
                        {dueLabel(chore)} · {frequencyLabel(chore).toLowerCase()}
                      </span>
                    </span>
                  </label>
                  <Comments cible={`menage|${chore.id}`} nom={chore.nom} />
                </div>
                <ChoreTip chore={chore} />
              </li>
            )
          })}
        </ul>
      )}
      {(complete.isError || restore.isError) && (
        <p role="alert" className="mt-2 text-sm text-red-600">
          Enregistrement impossible. Réessaie.
        </p>
      )}
      {last && (
        <p role="status" className="mt-2 text-sm text-gray-600">
          « {last.nom} » est faite.{' '}
          <button type="button" disabled={restore.isPending} onClick={() => undo(last)} className="font-medium text-brand-700 underline">
            Annuler
          </button>
        </p>
      )}
      <PushToggle />
    </section>
  )
}

// Rappel sur le tableau de bord, première page ouverte.
export function ChoreReminder() {
  const { data } = useChores()
  const due = data?.filter(({ aFaire }) => aFaire) ?? []
  if (due.length === 0) return null
  const names = due.slice(0, 3).map(({ nom }) => nom)
  return (
    <Link
      to="/apartment"
      data-accent="APARTMENT"
      className="block rounded-lg bg-accent/30 px-4 py-3 text-sm text-gray-900 ring-1 ring-accent/50 hover:bg-accent/40"
    >
      <span className="font-semibold">🏠 Ménage à faire :</span> {names.join(', ')}
      {due.length > names.length && ` et ${due.length - names.length} de plus`}
    </Link>
  )
}
