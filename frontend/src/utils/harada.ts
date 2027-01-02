// frontend/src/utils/harada.ts
//
// Grille Harada de 9 × 9 cases : l'objectif au centre, entouré de ses huit
// piliers ; chaque pilier est repris au centre de son bloc, entouré de ses huit
// actions. Les 81 cases affichent donc 73 textes différents.
import type { Domain } from '@/types'
import type { DomainTask, HaradaCell, HaradaGrid, JournalEntry, RoutineFrequency, TaskLink } from '@/types/harada'
import { frequencyLabel, UNIT_LABELS } from './chores'
import { addDays } from './date'
import { mondayOf, plain } from './nutrition'

export const PILLARS = [0, 1, 2, 3, 4, 5, 6, 7] as const
const CENTER = 4

export type CellKind = 'objectif' | 'pilier' | 'action'
export const kindOf = (id: string): CellKind => (id === 'objectif' ? 'objectif' : id.includes('-') ? 'action' : 'pilier')

// Rang d'une position de 0 à 8 une fois le centre retiré.
const rank = (position: number): number => (position > CENTER ? position - 1 : position)

export function cellAt(row: number, column: number): string {
  const block = Math.floor(row / 3) * 3 + Math.floor(column / 3)
  const inner = (row % 3) * 3 + (column % 3)
  if (block === CENTER) return inner === CENTER ? 'objectif' : `p${rank(inner)}`
  return inner === CENTER ? `p${rank(block)}` : `p${rank(block)}-${rank(inner)}`
}

// ── Domaine d'un pilier ────────────────────────────────────────────────────

const DOMAIN_WORDS: [Domain, RegExp][] = [
  ['SPORT', /sport/],
  ['HEALTH', /sante/],
  ['NUTRITION', /nutrition|alimentation|cuisine/],
  ['PERSONAL_DEVELOPMENT', /developpement|apprentissage|lecture/],
  ['LEISURE', /loisir/],
  ['FINANCE', /finance|argent|budget/],
  ['APARTMENT', /appartement|logement|maison/],
  ['BUSINESS', /business|projet|entreprise/],
]

// Tant que le domaine n'est pas choisi, celui que nomme le pilier.
export function pillarDomain(cell: HaradaCell | undefined): Domain | null {
  if (!cell) return null
  return cell.domaine ?? DOMAIN_WORDS.find(([, words]) => words.test(plain(cell.texte)))?.[0] ?? null
}

export const pillarOf = (id: string): string => id.slice(0, 2)
export const pillarCells = (pillar: string): string[] => PILLARS.map((action) => `${pillar}-${action}`)

// ── Routines ───────────────────────────────────────────────────────────────

const PER_YEAR = { jour: 365, semaine: 52, mois: 12, annee: 1 } as const
export const yearlyTarget = ({ fois, nombre, unite }: RoutineFrequency): number => Math.max(1, Math.round((fois * PER_YEAR[unite]) / nombre))

const UNIT_WORDS: [RoutineFrequency['unite'], string][] = [
  ['jour', 'jours?|soirs?|matins?|nuits?|quotidien(?:ne)?s?|journali[a-z]+'],
  ['semaine', 'semaines?|hebdo[a-z]*'],
  ['mois', 'mois|mensuel(?:le)?s?'],
  ['annee', 'ans?|annees?|annuel(?:le)?s?'],
]

// « 2 films par mois », « Ranger tous les 3 jours », « Bilan hebdomadaire ».
export function guessFrequency(texte: string): RoutineFrequency | null {
  const text = plain(texte)
  for (const [unite, words] of UNIT_WORDS) {
    const match = new RegExp(`(?:(?:tous|toutes) les (\\d+ )?|par |chaque |\\b(?=quotidien|journali|hebdo|mensuel|annuel))(?:${words})\\b`).exec(text)
    if (match) return { fois: Math.min(50, Math.max(1, Number(/^\d+/.exec(text)?.[0] ?? 1))), nombre: Math.max(1, Number(match[1] ?? 1)), unite }
  }
  return null
}

// Routine enregistrée avant les fréquences : celle de la tâche qui lui était
// liée, sinon celle que dit son texte.
export function frequencyOf(cell: HaradaCell, tasks: DomainTask[]): RoutineFrequency | null {
  const task = formerTask(cell, tasks)
  return cell.frequence ?? (task?.frequence ? { fois: 1, ...task.frequence } : guessFrequency(cell.texte))
}
const formerTask = ({ mode, liens }: HaradaCell, tasks: DomainTask[]): DomainTask | undefined =>
  mode === 'routine' ? tasks.find(({ id, frequence }) => frequence && liens.some((link) => link.source === 'action' && link.id === id)) : undefined

// Premier jour de la période en cours : aujourd'hui, lundi, le 1er du mois ou le 1er janvier.
function periodStart({ nombre, unite }: RoutineFrequency, today: string): string {
  if (unite === 'jour') return addDays(today, 1 - nombre)
  if (unite === 'semaine') return addDays(mondayOf(today), 7 * (1 - nombre))
  const [year, month] = today.split('-').map(Number)
  return unite === 'mois' ? new Date(Date.UTC(year, month - nombre, 1)).toISOString().slice(0, 10) : `${year + 1 - nombre}-01-01`
}

// ── Progression ────────────────────────────────────────────────────────────

export interface LinkTarget extends TaskLink {
  domain: Domain
  done: boolean
  to: string // page où la cocher
}

export const linkKey = ({ source, id }: Pick<TaskLink, 'source' | 'id'>): string => `${source}|${id}`

export interface CellState {
  progress: number // de 0 à 1
  done: number // réalisations de l'année, ou tâches finies
  total: number // attendues sur l'année, ou tâches liées
  routine: {
    frequence: RoutineFrequency | null // null : à préciser
    inPeriod: number // réalisations de la période en cours
  } | null
}

interface Sources {
  targets: LinkTarget[]
  tasks: DomainTask[]
  journal: JournalEntry[]
  today: string
}

function routineState(id: string, cell: HaradaCell, { tasks, journal, today }: Omit<Sources, 'targets'>): CellState {
  const frequence = frequencyOf(cell, tasks)
  const dates = journal.flatMap(({ cible, date }) => (cible === `routine|${id}` ? [date] : []))
  const former = formerTask(cell, tasks)?.derniere
  if (former && !dates.includes(former)) dates.push(former)
  const year = today.slice(0, 4)
  const done = dates.filter((date) => date.startsWith(year)).length
  if (!frequence) return { progress: 0, done, total: 0, routine: { frequence, inPeriod: 0 } }
  const total = yearlyTarget(frequence)
  const start = periodStart(frequence, today)
  return {
    progress: Math.min(1, done / total),
    done,
    total,
    routine: { frequence, inPeriod: dates.filter((date) => date >= start && date <= today).length },
  }
}

function uniqueState({ liens, fait }: HaradaCell, targets: Map<string, LinkTarget>): CellState {
  // Une tâche supprimée depuis ne compte plus.
  const linked = liens.flatMap((link) => targets.get(linkKey(link)) ?? [])
  const done = linked.filter((target) => target.done).length
  return { progress: linked.length > 0 ? done / linked.length : fait ? 1 : 0, done, total: linked.length, routine: null }
}

const average = (values: number[]): number | null => (values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length)

// Un pilier est la moyenne de ses cases remplies, l'objectif celle de ses
// piliers mesurables (null : rien à mesurer).
export function gridStates(grid: HaradaGrid, sources: Sources): { cells: Map<string, CellState>; scores: Map<string, number | null> } {
  const targets = new Map(sources.targets.map((target) => [linkKey(target), target]))
  const cells = new Map<string, CellState>()
  const scores = new Map<string, number | null>()
  for (const index of PILLARS) {
    const pillar = `p${index}`
    for (const id of pillarCells(pillar)) {
      const cell = grid[id]
      if (cell) cells.set(id, cell.mode === 'routine' ? routineState(id, cell, sources) : uniqueState(cell, targets))
    }
    scores.set(pillar, average(pillarCells(pillar).flatMap((id) => cells.get(id)?.progress ?? [])))
  }
  scores.set('objectif', average(PILLARS.flatMap((index) => scores.get(`p${index}`) ?? [])))
  return { cells, scores }
}

export const isRoutineDue = ({ routine }: CellState): boolean => routine?.frequence != null && routine.inPeriod < routine.frequence.fois

// Routines dont la période en cours n'est pas encore remplie.
export function dueRoutines(grid: HaradaGrid, sources: Omit<Sources, 'targets'>): { nom: string; domaine: Domain }[] {
  return PILLARS.flatMap((index) => {
    const domaine = pillarDomain(grid[`p${index}`])
    if (!domaine) return []
    return pillarCells(`p${index}`).flatMap((id) => {
      const cell = grid[id]
      return cell?.mode === 'routine' && isRoutineDue(routineState(id, cell, sources)) ? [{ nom: cell.texte, domaine }] : []
    })
  })
}

// Sans les tâches répétées d'avant les fréquences : leur case les remplace.
export function ownTasks(grid: HaradaGrid, tasks: DomainTask[]): DomainTask[] {
  const replaced = new Set(Object.values(grid).flatMap((cell) => formerTask(cell, tasks)?.id ?? []))
  return tasks.filter(({ id }) => !replaced.has(id))
}

// ── Textes ─────────────────────────────────────────────────────────────────

// « 2 fois par mois », « Tous les 3 jours ».
export function routineLabel({ fois, nombre, unite }: RoutineFrequency): string {
  if (fois === 1) return frequencyLabel({ nombre, unite })
  return nombre === 1 ? `${fois} fois par ${UNIT_LABELS[unite][0]}` : `${fois} fois ${frequencyLabel({ nombre, unite }).toLowerCase()}`
}

// Compteur d'une case : « 3/52 », « 1/4 tâches ».
export function countLabel({ done, total, routine, progress }: CellState): string {
  if (routine) return routine.frequence ? `${done}/${total}` : 'Fréquence ?'
  if (total === 0) return progress === 1 ? 'Fait' : '0 tâche'
  return `${done}/${total} tâche${total > 1 ? 's' : ''}`
}

// ── Couleur ────────────────────────────────────────────────────────────────

// Mêmes étapes que le dégradé des anneaux (.harada-ring, index.css).
const STOPS: [number, [number, number, number]][] = [
  [0, [220, 38, 38]],
  [0.35, [249, 115, 22]],
  [0.65, [250, 204, 21]],
  [1, [22, 163, 74]],
]

export function progressColor(value: number): string {
  const end = Math.max(1, STOPS.findIndex(([stop]) => value <= stop))
  const [from, start] = STOPS[end - 1]
  const [to, stop] = STOPS[end]
  const share = (value - from) / (to - from)
  return `rgb(${start.map((channel, index) => Math.round(channel + (stop[index] - channel) * share)).join(' ')})`
}
