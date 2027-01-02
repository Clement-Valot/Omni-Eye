// frontend/src/components/domain/harada/HaradaEditor.tsx
//
// Contenu d'une case : texte, type d'action et tâches reliées.
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { useCreateDomainTask } from '@/hooks/useDomainTasks'
import { useSaveHaradaCell } from '@/hooks/useHarada'
import { DOMAIN_ICONS, DOMAIN_LABELS, NAV_DOMAINS, type Domain } from '@/types'
import type { DomainTask, HaradaGrid, RoutineFrequency, TaskLink, TaskMode } from '@/types/harada'
import { frequencyOf, guessFrequency, kindOf, linkKey, pillarDomain, pillarOf, type LinkTarget } from '@/utils/harada'
import { FrequencyField, isValidFrequency } from './FrequencyField'
import { LinkPicker } from './LinkPicker'

const MAX_LINKS = 20
const MODES: { id: TaskMode; label: string }[] = [
  { id: 'unique', label: 'Action unique' },
  { id: 'routine', label: 'Routine ↻' },
]
interface NewTask {
  nom: string
  domaine: Domain | null
}

function DomainSelect({ value, onChange }: { value: Domain | null; onChange: (value: Domain | null) => void }) {
  return (
    <select value={value ?? ''} onChange={(event) => onChange((event.target.value || null) as Domain | null)} className="form-field mt-1 block w-full">
      <option value="">Choisir…</option>
      {NAV_DOMAINS.map((domain) => (
        <option key={domain} value={domain}>
          {DOMAIN_ICONS[domain]} {DOMAIN_LABELS[domain]}
        </option>
      ))}
    </select>
  )
}

const PLACEHOLDERS = { objectif: 'Ton objectif principal', pilier: 'Un des 8 piliers de ton objectif', action: 'Une action concrète pour ce pilier' } as const

function NewTaskForm({ initial, onAdd, onCancel }: { initial: NewTask; onAdd: (task: NewTask) => void; onCancel: () => void }) {
  const [{ nom, domaine }, setTask] = useState(initial)
  return (
    <div className="grid gap-3 rounded-lg bg-gray-50 p-3">
      <label className="text-xs text-gray-600">
        Nouvelle tâche
        <input
          autoFocus
          maxLength={200}
          value={nom}
          onChange={(event) => setTask({ nom: event.target.value, domaine })}
          onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
          className="form-field mt-1 w-full"
        />
      </label>
      {!initial.domaine && (
        <label className="text-xs text-gray-600">
          Domaine
          <DomainSelect value={domaine} onChange={(value) => setTask({ nom, domaine: value })} />
        </label>
      )}
      <div className="flex justify-end gap-2">
        <button type="button" onClick={onCancel} className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900">
          Annuler
        </button>
        <button type="button" disabled={nom.trim() === '' || !domaine} onClick={() => onAdd({ nom: nom.trim(), domaine })} className="btn-primary px-4 py-2">
          Ajouter
        </button>
      </div>
    </div>
  )
}

interface HaradaEditorProps {
  id: string
  grid: HaradaGrid
  targets: LinkTarget[]
  tasks: DomainTask[]
  onClose: () => void
}

export function HaradaEditor({ id, grid, targets, tasks, onClose }: HaradaEditorProps) {
  const kind = kindOf(id)
  const cell = grid[id]
  const save = useSaveHaradaCell()
  const create = useCreateDomainTask()
  const [texte, setTexte] = useState(cell?.texte ?? '')
  const [mode, setMode] = useState<TaskMode>(cell?.mode ?? 'unique')
  // Proposés d'après le texte tant qu'ils n'ont pas été choisis.
  const [chosenDomain, setChosenDomain] = useState(cell?.domaine)
  const [chosenFrequency, setChosenFrequency] = useState<RoutineFrequency | null>(cell?.mode === 'routine' ? frequencyOf(cell, tasks) : null)
  const [fait, setFait] = useState(cell?.fait ?? false)
  const [liens, setLiens] = useState<TaskLink[]>(cell?.liens ?? [])
  // Créées à l'enregistrement de la case : annuler ne laisse rien derrière.
  const [drafts, setDrafts] = useState<NewTask[]>([])
  const [naming, setNaming] = useState<string | null>(null)

  const byKey = new Map(targets.map((target) => [linkKey(target), target]))
  const linked = new Set(liens.map(linkKey))
  const count = liens.length + drafts.length
  const isSaving = save.isPending || create.isPending
  const error = create.error ?? save.error
  const pillar = kind === 'action' ? grid[pillarOf(id)] : undefined
  const domain = kind === 'pilier' ? pillarDomain({ texte, mode, fait, liens, domaine: chosenDomain }) : pillarDomain(pillar)
  const frequence = chosenFrequency ?? guessFrequency(texte) ?? { fois: 1, nombre: 1, unite: 'semaine' }
  const isRoutine = kind === 'action' && mode === 'routine'

  function pick(target: LinkTarget): void {
    setLiens([...liens, { source: target.source, id: target.id, nom: target.nom.slice(0, 300) }])
  }

  async function handleSubmit(event: FormEvent): Promise<void> {
    event.preventDefault()
    const links = [...liens]
    try {
      for (const [index, draft] of drafts.entries()) {
        links.push({ source: 'action', id: await create.mutateAsync({ nom: draft.nom, domaine: draft.domaine!, frequence: null }), nom: draft.nom })
        // Déjà créée si la suite échoue : ne pas la créer deux fois.
        setLiens([...links])
        setDrafts(drafts.slice(index + 1))
      }
      await save.mutateAsync({
        id,
        cell: {
          texte: texte.trim(),
          mode,
          fait: links.length === 0 && mode === 'unique' && fait,
          liens: links,
          domaine: kind === 'pilier' ? domain : null,
          frequence: isRoutine ? frequence : null,
        },
      })
      onClose()
    } catch {
      // Affiché par `error`.
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} data-accent={domain ?? undefined} className="space-y-4">
      {pillar && <p className="text-sm text-gray-600">Pilier : {pillar.texte}</p>}
      <label className="block text-xs text-gray-600">
        Contenu de la case
        <textarea
          autoFocus={!cell}
          required
          rows={2}
          maxLength={120}
          value={texte}
          onChange={(event) => setTexte(event.target.value)}
          placeholder={PLACEHOLDERS[kind]}
          className="form-field mt-1 w-full"
        />
      </label>

      {kind === 'pilier' && (
        <label className="block text-xs text-gray-600">
          Domaine associé : ses sous-objectifs s'affichent en haut de cette page
          <DomainSelect value={domain} onChange={setChosenDomain} />
        </label>
      )}

      {kind === 'action' && (
        <>
          <fieldset>
            <legend className="text-xs text-gray-600">Type</legend>
            <div className="mt-1 grid grid-cols-2 gap-2">
              {MODES.map((option) => (
                <label
                  key={option.id}
                  className={`harada-${option.id} flex min-h-11 cursor-pointer items-center justify-center rounded-lg text-sm font-medium has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-brand-500 ${
                    mode === option.id ? 'outline outline-2 outline-gray-900' : 'opacity-60'
                  }`}
                >
                  <input type="radio" name="mode" value={option.id} checked={mode === option.id} onChange={() => setMode(option.id)} className="sr-only" />
                  {option.label}
                </label>
              ))}
            </div>
          </fieldset>

          {isRoutine ? (
            <FrequencyField value={frequence} onChange={setChosenFrequency} />
          ) : (
            <section aria-label="Tâches reliées" className="space-y-2">
              <h3 className="text-xs text-gray-600">Tâches reliées : la progression est la part de tâches finies</h3>
              {count > 0 && (
                <ul className="divide-y divide-gray-100 text-sm">
                  {liens.map((link) => {
                    const target = byKey.get(linkKey(link))
                    return (
                      <li key={linkKey(link)} className="flex items-center gap-3 py-1">
                        <span className="min-w-0 flex-1 break-words text-gray-900">
                          {target && <span aria-hidden>{DOMAIN_ICONS[target.domain]} </span>}
                          {target ? (
                            <Link to={target.to} className="hover:underline">
                              {target.nom}
                            </Link>
                          ) : (
                            link.nom
                          )}
                          <span className="block text-xs text-gray-600">{target ? target.done ? 'Terminée' : 'À faire' : 'Introuvable : ne compte plus dans le score'}</span>
                        </span>
                        <button type="button" aria-label={`Délier ${link.nom}`} onClick={() => setLiens(liens.filter((other) => other !== link))} className="min-h-10 text-xs font-medium text-red-600 underline">
                          Délier
                        </button>
                      </li>
                    )
                  })}
                  {drafts.map((draft, index) => (
                    <li key={`nouvelle-${index}`} className="flex items-center gap-3 py-1">
                      <span className="min-w-0 flex-1 break-words text-gray-900">
                        <span aria-hidden>{draft.domaine && DOMAIN_ICONS[draft.domaine]} </span>
                        {draft.nom}
                        <span className="block text-xs text-gray-600">Nouvelle tâche, créée à l'enregistrement</span>
                      </span>
                      <button type="button" aria-label={`Retirer ${draft.nom}`} onClick={() => setDrafts(drafts.filter((other) => other !== draft))} className="min-h-10 text-xs font-medium text-red-600 underline">
                        Retirer
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {naming !== null ? (
                <NewTaskForm
                  initial={{ nom: naming, domaine: domain }}
                  onCancel={() => setNaming(null)}
                  onAdd={(task) => {
                    setDrafts([...drafts, task])
                    setNaming(null)
                  }}
                />
              ) : (
                count < MAX_LINKS && <LinkPicker targets={targets.filter((target) => !linked.has(linkKey(target)) && (!domain || target.domain === domain))} onPick={pick} onCreate={setNaming} />
              )}
            </section>
          )}

          {count === 0 && !isRoutine && (
            <label className="flex min-h-11 items-center gap-3 text-sm text-gray-900">
              <input type="checkbox" checked={fait} onChange={(event) => setFait(event.target.checked)} className="h-5 w-5 accent-brand-600" />
              C'est fait
            </label>
          )}
        </>
      )}

      {error && (
        <p role="alert" className="text-sm text-red-600">
          {error.message}
        </p>
      )}
      <div className="flex items-center justify-end gap-2">
        {cell && (
          <button
            type="button"
            disabled={isSaving}
            onClick={() => window.confirm(kind === 'action' ? 'Vider cette case ? Ses réalisations et ses commentaires seront supprimés.' : 'Vider cette case ?') && save.mutate({ id, cell: null }, { onSuccess: onClose })}
            className="mr-auto min-h-10 text-sm font-medium text-red-600 underline"
          >
            Vider la case
          </button>
        )}
        <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900">
          Annuler
        </button>
        <button type="submit" disabled={isSaving || texte.trim() === '' || (isRoutine ? !isValidFrequency(frequence) : naming !== null)} className="btn-primary px-4 py-2">
          {isSaving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </form>
  )
}
