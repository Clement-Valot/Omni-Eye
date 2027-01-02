// frontend/src/components/domain/harada/SubGoalsCard.tsx
//
// Sous-objectifs du pilier associé à un domaine, en haut de sa page : routines
// et tâches s'y cochent, la grille avance aussitôt.
import { useState, type FormEvent, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Comments } from '@/components/domain/Comments'
import { Modal } from '@/components/ui/Modal'
import { useRemoveDomainTask, useSetDomainTaskDone, useUpdateDomainTask } from '@/hooks/useDomainTasks'
import { useHarada, useSaveHaradaCell } from '@/hooks/useHarada'
import { useCreateJournalEntry, useRemoveJournalEntry } from '@/hooks/useJournal'
import { useSetTodoDone } from '@/hooks/useTodos'
import type { Domain } from '@/types'
import type { HaradaCell } from '@/types/harada'
import { localIsoDate } from '@/utils/date'
import { isRoutineDue, linkKey, ownTasks, pillarCells, pillarDomain, PILLARS, progressColor, routineLabel, type CellState, type LinkTarget } from '@/utils/harada'
import { HaradaEditor } from './HaradaEditor'
import { ProgressRing } from './ProgressRing'

const PERIOD_NAMES = { jour: "aujourd'hui", semaine: 'cette semaine', mois: 'ce mois', annee: 'cette année' } as const

function detailOf({ routine, done, total }: CellState): string {
  if (!routine) return total === 0 ? 'Aucune tâche liée' : `${done} sur ${total} tâche${total > 1 ? 's' : ''}`
  const { frequence, inPeriod } = routine
  if (!frequence) return 'Fréquence à préciser'
  return [
    routineLabel(frequence),
    `${done} sur ${total} cette année`,
    ...(frequence.fois > 1 && frequence.nombre === 1 ? [`${inPeriod} sur ${frequence.fois} ${PERIOD_NAMES[frequence.unite]}`] : []),
  ].join(' · ')
}

function TaskForm({ task, domain, onClose }: { task: LinkTarget; domain: Domain; onClose: () => void }) {
  const update = useUpdateDomainTask()
  const remove = useRemoveDomainTask()
  const [nom, setNom] = useState(task.nom)
  const error = update.error ?? remove.error

  function handleSubmit(event: FormEvent): void {
    event.preventDefault()
    update.mutate({ id: task.id, task: { nom: nom.trim(), domaine: domain, frequence: null } }, { onSuccess: onClose })
  }

  return (
    <form onSubmit={handleSubmit} className="flex flex-wrap items-center gap-2 rounded-lg bg-gray-50 p-2">
      <input autoFocus required maxLength={200} pattern=".*\S.*" value={nom} onChange={(event) => setNom(event.target.value)} aria-label="Tâche" className="form-field w-full" />
      <button
        type="button"
        disabled={remove.isPending}
        onClick={() => window.confirm(`Supprimer « ${task.nom} » et ses commentaires ?`) && remove.mutate(task.id, { onSuccess: onClose })}
        className="mr-auto min-h-10 text-sm font-medium text-red-600 underline"
      >
        Supprimer
      </button>
      <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900">
        Annuler
      </button>
      <button type="submit" disabled={update.isPending} className="btn-primary px-4 py-2">
        Enregistrer
      </button>
      {error && (
        <p role="alert" className="w-full text-sm text-red-600">
          {error.message}
        </p>
      )}
    </form>
  )
}

// Les tâches d'Ameublement et de Gauthiériche se terminent sur leur onglet.
function TaskRow({ task, domain }: { task: LinkTarget; domain: Domain }) {
  const setTask = useSetDomainTaskDone()
  const setTodo = useSetTodoDone()
  const [editing, setEditing] = useState(false)
  const isPending = setTask.isPending || setTodo.isPending
  const { source, id, nom, done, to } = task

  function toggle(): void {
    if (source === 'action') setTask.mutate({ id, derniere: done ? null : localIsoDate() })
    else setTodo.mutate({ id, fait: !done })
  }

  if (editing) return <TaskForm task={task} domain={domain} onClose={() => setEditing(false)} />
  return (
    <div className="flex items-center gap-1 text-sm">
      {source === 'action' || source === 'travaux' ? (
        <>
          <label className="flex min-h-10 min-w-0 flex-1 cursor-pointer items-center gap-3 py-1">
            <input type="checkbox" checked={isPending ? !done : done} disabled={isPending} onChange={toggle} className="h-5 w-5 shrink-0 accent-brand-600" />
            <span className={`min-w-0 break-words ${done ? 'text-gray-500 line-through' : 'text-gray-800'}`}>{nom}</span>
          </label>
          {(setTask.isError || setTodo.isError) && <span className="text-xs text-red-600">Non enregistré</span>}
          {source === 'action' && (
            <button type="button" onClick={() => setEditing(true)} aria-label={`Modifier ${nom}`} className="min-h-10 px-1 text-xs font-medium text-brand-700 underline">
              Modifier
            </button>
          )}
          <Comments cible={`${source}|${id}`} nom={nom} />
        </>
      ) : (
        <Link to={to} className={`min-h-10 min-w-0 flex-1 break-words py-2.5 hover:underline ${done ? 'text-gray-500 line-through' : 'text-gray-800'}`}>
          {nom}
        </Link>
      )}
    </div>
  )
}

function TaskList({ tasks, domain }: { tasks: LinkTarget[]; domain: Domain }) {
  const done = tasks.filter((task) => task.done)
  const rows = (list: LinkTarget[]): ReactNode =>
    list.map((task) => (
      <li key={linkKey(task)}>
        <TaskRow task={task} domain={domain} />
      </li>
    ))
  return (
    <>
      <ul>{rows(tasks.filter((task) => !task.done))}</ul>
      {done.length > 0 && (
        <details className="text-sm">
          <summary className="cursor-pointer py-1 text-xs font-medium text-gray-600">Terminées ({done.length})</summary>
          <ul>{rows(done)}</ul>
        </details>
      )}
    </>
  )
}

interface SubGoalProps {
  id: string
  cell: HaradaCell
  state: CellState
  tasks: LinkTarget[]
  domain: Domain
  onEdit: () => void
}

function SubGoal({ id, cell, state, tasks, domain, onEdit }: SubGoalProps) {
  const save = useSaveHaradaCell()
  const create = useCreateJournalEntry()
  const undo = useRemoveJournalEntry()
  const [last, setLast] = useState<string | null>(null) // réalisation qui vient d'être cochée
  const { routine, progress } = state
  const isPending = save.isPending || create.isPending || undo.isPending
  const checked = routine ? !isRoutineDue(state) : progress === 1
  const hasCheckbox = routine ? routine.frequence !== null : tasks.length === 0

  function check(): void {
    if (!routine) return save.mutate({ id, cell: { ...cell, fait: !cell.fait } })
    if (!checked) create.mutate({ cible: `routine|${id}`, date: localIsoDate(), texte: null }, { onSuccess: setLast })
  }

  return (
    <li className="flex gap-3 border-t border-gray-100 py-2">
      <span aria-hidden className={`harada-${cell.mode} w-3 shrink-0 rounded`} />
      <div className="min-w-0 flex-1">
        <div className="flex items-start gap-3">
          {hasCheckbox && (
            <input
              type="checkbox"
              checked={create.isPending || checked}
              // Une période remplie ne se décoche pas : la réalisation se supprime dans les commentaires.
              disabled={isPending || (routine !== null && checked)}
              onChange={check}
              aria-label={`${cell.texte} : fait`}
              className="my-2.5 h-5 w-5 shrink-0 accent-brand-600"
            />
          )}
          <button type="button" onClick={onEdit} title="Modifier" className="min-h-10 min-w-0 flex-1 py-1 text-left text-sm hover:underline">
            <span className="block break-words font-medium text-gray-900">{cell.texte}</span>
            <span className="block text-xs text-gray-600">{detailOf(state)}</span>
          </button>
          <Comments cible={`${routine ? 'routine' : 'sous-objectif'}|${id}`} nom={cell.texte} />
        </div>
        <div role="img" aria-label={`${Math.round(progress * 100)} %`} className="h-1.5 overflow-hidden rounded-full bg-gray-200">
          <div className="h-full rounded-full" style={{ width: `${progress * 100}%`, backgroundColor: progressColor(progress) }} />
        </div>
        {last && (
          <p role="status" className="mt-1 flex flex-wrap gap-x-3 text-sm text-gray-600">
            C'est noté.
            <Comments cible={`routine|${id}`} nom={cell.texte} entryId={last} label="Ajouter un commentaire" />
            <button type="button" disabled={isPending} onClick={() => undo.mutate(last, { onSuccess: () => setLast(null) })} className="font-medium text-brand-700 underline">
              Annuler
            </button>
          </p>
        )}
        {(save.isError || create.isError || undo.isError) && (
          <p role="alert" className="mt-1 text-sm text-red-600">
            Enregistrement impossible. Réessaie.
          </p>
        )}
        {!routine && tasks.length > 0 && <TaskList tasks={tasks} domain={domain} />}
      </div>
    </li>
  )
}

export function SubGoalsCard({ domain }: { domain: Domain }) {
  const { grid, states, targets, tasks, isError, isPartial } = useHarada()
  const [editing, setEditing] = useState<string | null>(null)

  if (isError) return <p className="rounded-xl bg-surface p-4 text-sm text-red-600 shadow-sm ring-1 ring-gray-100">Impossible de charger tes sous-objectifs.</p>
  if (!grid || !states) return <div className="h-24 animate-pulse rounded-xl bg-surface shadow-sm ring-1 ring-gray-100" />

  const pillars = PILLARS.map((index) => `p${index}`).filter((id) => pillarDomain(grid[id]) === domain)
  const byKey = new Map(targets.map((target) => [linkKey(target), target]))
  const linked = new Set(Object.values(grid).flatMap(({ mode, liens }) => (mode === 'unique' ? liens.map(linkKey) : [])))
  const own = new Set(ownTasks(grid, tasks).map(({ id }) => `action|${id}`))
  const others = targets.filter((target) => target.domain === domain && own.has(linkKey(target)) && !linked.has(linkKey(target)))
  if (pillars.length === 0 && others.length === 0) return null

  return (
    <section aria-label="Sous-objectifs" data-accent={domain} className="rounded-xl bg-surface p-4 shadow-sm ring-1 ring-gray-100">
      {isPartial && <p className="mb-2 text-sm text-red-600">Une partie des tâches n'a pas pu être chargée : les scores sont incomplets.</p>}
      {pillars.map((pillar) => {
        const filled = pillarCells(pillar).filter((id) => grid[id])
        const empty = pillarCells(pillar).find((id) => !grid[id])
        return (
          <div key={pillar} className="mt-4 first:mt-0">
            <div className="mb-3 flex items-center gap-3">
              <ProgressRing value={states.scores.get(pillar) ?? null} size={52} />
              <div className="mr-auto min-w-0">
                <h2 className="break-words text-base font-semibold text-gray-900">Sous-objectifs {grid[pillar].texte}</h2>
                <Link to="/dashboard" className="text-xs font-medium text-brand-700 underline">
                  Voir la grille
                </Link>
              </div>
              {empty && (
                <button type="button" onClick={() => setEditing(empty)} className="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium text-brand-700 ring-1 ring-brand-200 hover:bg-brand-50">
                  Ajouter
                </button>
              )}
            </div>
            {filled.length === 0 && <p className="text-sm text-gray-600">Aucun sous-objectif pour l'instant.</p>}
            <ul className="grid gap-x-8 lg:grid-cols-2">
              {filled.map((id) => (
                <SubGoal
                  key={id}
                  id={id}
                  cell={grid[id]}
                  state={states.cells.get(id)!}
                  tasks={grid[id].liens.flatMap((link) => byKey.get(linkKey(link)) ?? [])}
                  domain={domain}
                  onEdit={() => setEditing(id)}
                />
              ))}
            </ul>
          </div>
        )
      })}
      {others.length > 0 && (
        <div className="mt-3">
          <h3 className="text-sm font-medium text-gray-500">Tâches sans sous-objectif</h3>
          <TaskList tasks={others} domain={domain} />
        </div>
      )}
      <Modal open={editing !== null} onClose={() => setEditing(null)} title="Sous-objectif">
        {editing !== null && <HaradaEditor key={editing} id={editing} grid={grid} targets={targets} tasks={tasks} onClose={() => setEditing(null)} />}
      </Modal>
    </section>
  )
}
