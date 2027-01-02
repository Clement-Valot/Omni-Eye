// frontend/src/components/domain/harada/HaradaEditor.tsx
//
// Contenu d'une case : texte, type d'action et tâches reliées.
import { useState, type FormEvent } from 'react'
import { Link } from 'react-router-dom'
import { FrequencyField } from '@/components/domain/FrequencyField'
import { useCreateDomainTask } from '@/hooks/useDomainTasks'
import { useSaveHaradaCell } from '@/hooks/useHarada'
import { DOMAIN_ICONS, DOMAIN_LABELS, NAV_DOMAINS, type Domain } from '@/types'
import type { DomainTaskInput, HaradaGrid, TaskLink, TaskMode } from '@/types/harada'
import { kindOf, linkKey, type LinkTarget } from '@/utils/harada'
import { LinkPicker } from './LinkPicker'

const MAX_LINKS = 20
const MODES: { id: TaskMode; label: string }[] = [
  { id: 'unique', label: 'Action unique' },
  { id: 'routine', label: 'Routine ↻' },
]
const PLACEHOLDERS = { objectif: 'Ton objectif principal', pilier: 'Un des 8 piliers de ton objectif', action: 'Une action concrète pour ce pilier' } as const

function NewTaskForm({ initial, onAdd, onCancel }: { initial: DomainTaskInput; onAdd: (task: DomainTaskInput) => void; onCancel: () => void }) {
  const [task, setTask] = useState(initial)
  const { nom, domaine, frequence } = task
  const valid = nom.trim() !== '' && (!frequence || (Number.isInteger(frequence.nombre) && frequence.nombre >= 1 && frequence.nombre <= 365))
  return (
    <div className="grid gap-3 rounded-lg bg-gray-50 p-3 sm:grid-cols-2">
      <label className="text-xs text-gray-600 sm:col-span-2">
        Nouvelle action
        <input
          autoFocus
          maxLength={200}
          value={nom}
          onChange={(event) => setTask({ ...task, nom: event.target.value })}
          onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()}
          className="form-field mt-1 w-full"
        />
      </label>
      <label className="text-xs text-gray-600">
        Domaine
        <select value={domaine} onChange={(event) => setTask({ ...task, domaine: event.target.value as Domain })} className="form-field mt-1 block w-full">
          {NAV_DOMAINS.map((domain) => (
            <option key={domain} value={domain}>
              {DOMAIN_LABELS[domain]}
            </option>
          ))}
        </select>
      </label>
      {frequence ? (
        <FrequencyField value={frequence} onChange={(value) => setTask({ ...task, frequence: value })} />
      ) : (
        <p className="self-end pb-2 text-xs text-gray-600">À faire une seule fois.</p>
      )}
      <div className="flex justify-end gap-2 sm:col-span-2">
        <button type="button" onClick={onCancel} className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900">
          Annuler
        </button>
        <button type="button" disabled={!valid} onClick={() => onAdd({ ...task, nom: nom.trim() })} className="btn-primary px-4 py-2">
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
  onClose: () => void
}

export function HaradaEditor({ id, grid, targets, onClose }: HaradaEditorProps) {
  const kind = kindOf(id)
  const cell = grid[id]
  const save = useSaveHaradaCell()
  const create = useCreateDomainTask()
  const [texte, setTexte] = useState(cell?.texte ?? '')
  const [mode, setMode] = useState<TaskMode>(cell?.mode ?? 'unique')
  const [fait, setFait] = useState(cell?.fait ?? false)
  const [liens, setLiens] = useState<TaskLink[]>(cell?.liens ?? [])
  // Créées à l'enregistrement de la case : annuler ne laisse rien derrière.
  const [drafts, setDrafts] = useState<DomainTaskInput[]>([])
  const [naming, setNaming] = useState<string | null>(null)

  const byKey = new Map(targets.map((target) => [linkKey(target), target]))
  const linked = new Set(liens.map(linkKey))
  const count = liens.length + drafts.length
  const isSaving = save.isPending || create.isPending
  const error = create.error ?? save.error
  const pillar = kind === 'action' ? grid[id.slice(0, 2)]?.texte : undefined

  function pick(target: LinkTarget): void {
    // La première tâche reliée donne son type à la case, modifiable ensuite.
    if (count === 0) setMode(target.mode)
    setLiens([...liens, { source: target.source, id: target.id, nom: target.nom.slice(0, 300) }])
  }

  async function handleSubmit(event: FormEvent): Promise<void> {
    event.preventDefault()
    const links = [...liens]
    try {
      for (const [index, draft] of drafts.entries()) {
        links.push({ source: 'action', id: await create.mutateAsync(draft), nom: draft.nom })
        // Déjà créée si la suite échoue : ne pas la créer deux fois.
        setLiens([...links])
        setDrafts(drafts.slice(index + 1))
      }
      await save.mutateAsync({ id, cell: { texte: texte.trim(), mode, fait: links.length === 0 && mode === 'unique' && fait, liens: links } })
      onClose()
    } catch {
      // Affiché par `error`.
    }
  }

  return (
    <form onSubmit={(event) => void handleSubmit(event)} className="space-y-4">
      {pillar && <p className="text-sm text-gray-600">Pilier : {pillar}</p>}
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

          <section aria-label="Tâches reliées" className="space-y-2">
            <h3 className="text-xs text-gray-600">Tâches reliées : elles font avancer la case quand tu les coches sur leur page</h3>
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
                        <span className="block text-xs text-gray-600">{target ? `${target.mode === 'routine' ? 'Routine' : 'Une seule fois'} · ${Math.round(target.progress * 100)} %` : 'Introuvable : ne compte plus dans le score'}</span>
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
                      <span aria-hidden>{DOMAIN_ICONS[draft.domaine]} </span>
                      {draft.nom}
                      <span className="block text-xs text-gray-600">Nouvelle action, créée à l'enregistrement</span>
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
                initial={{ nom: naming || texte.trim(), domaine: 'SPORT', frequence: mode === 'routine' ? { nombre: 1, unite: 'semaine' } : null }}
                onCancel={() => setNaming(null)}
                onAdd={(task) => {
                  setDrafts([...drafts, task])
                  setNaming(null)
                }}
              />
            ) : (
              count < MAX_LINKS && <LinkPicker targets={targets.filter((target) => !linked.has(linkKey(target)))} onPick={pick} onCreate={setNaming} />
            )}
          </section>

          {count === 0 &&
            (mode === 'unique' ? (
              <label className="flex min-h-11 items-center gap-3 text-sm text-gray-900">
                <input type="checkbox" checked={fait} onChange={(event) => setFait(event.target.checked)} className="h-5 w-5 accent-brand-600" />
                C'est fait
              </label>
            ) : (
              <p className="text-sm text-gray-600">Sans tâche reliée, une routine reste à 0 % : rien ne dit quand elle est faite.</p>
            ))}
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
            onClick={() => window.confirm('Vider cette case ?') && save.mutate({ id, cell: null }, { onSuccess: onClose })}
            className="mr-auto min-h-10 text-sm font-medium text-red-600 underline"
          >
            Vider la case
          </button>
        )}
        <button type="button" onClick={onClose} className="px-3 py-2 text-sm text-gray-600 hover:text-gray-900">
          Annuler
        </button>
        <button type="submit" disabled={isSaving || texte.trim() === '' || naming !== null} className="btn-primary px-4 py-2">
          {isSaving ? 'Enregistrement…' : 'Enregistrer'}
        </button>
      </div>
    </form>
  )
}
