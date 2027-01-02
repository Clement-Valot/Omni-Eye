// frontend/src/utils/harada.ts
//
// Grille Harada de 9 × 9 cases : l'objectif au centre, entouré de ses huit
// piliers ; chaque pilier est repris au centre de son bloc, entouré de ses huit
// actions. Les 81 cases affichent donc 73 textes différents.
import type { Domain } from '@/types'
import type { HaradaCell, HaradaGrid, TaskLink, TaskMode } from '@/types/harada'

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

// ── Tâches reliables ───────────────────────────────────────────────────────

export interface LinkTarget extends TaskLink {
  domain: Domain
  mode: TaskMode
  progress: number // de 0 à 1
  to: string // page où la cocher
}

export const linkKey = ({ source, id }: Pick<TaskLink, 'source' | 'id'>): string => `${source}|${id}`

const PERIOD_DAYS = { jour: 1, semaine: 7, mois: 30, annee: 365 } as const

// Une routine vaut 1 tant qu'elle est faite à temps (le jour de l'échéance
// compris), puis baisse : 0 après une période entière de retard.
export function routineProgress(
  { derniere, prochaine, nombre, unite }: { derniere: string | null; prochaine: string | null; nombre: number; unite: keyof typeof PERIOD_DAYS },
  today: string,
): number {
  if (derniere === null || prochaine === null) return 0
  const late = (Date.parse(today) - Date.parse(prochaine)) / 86_400_000
  return Math.min(1, Math.max(0, 1 - late / (nombre * PERIOD_DAYS[unite])))
}

// ── Progression ────────────────────────────────────────────────────────────

const average = (values: number[]): number | null => (values.length === 0 ? null : values.reduce((sum, value) => sum + value, 0) / values.length)

// null : case vide, donc hors du score.
export function cellProgress(cell: HaradaCell | undefined, targets: Map<string, LinkTarget>): number | null {
  if (!cell) return null
  // Une tâche supprimée depuis ne compte plus.
  const linked = average(cell.liens.flatMap((link) => targets.get(linkKey(link))?.progress ?? []))
  return linked ?? (cell.mode === 'unique' && cell.fait ? 1 : 0)
}

export function gridProgress(grid: HaradaGrid, targets: Map<string, LinkTarget>): Map<string, number | null> {
  const scores = new Map<string, number | null>()
  for (const pillar of PILLARS) {
    const actions = PILLARS.map((action) => `p${pillar}-${action}`)
    for (const id of actions) scores.set(id, cellProgress(grid[id], targets))
    scores.set(`p${pillar}`, average(actions.flatMap((id) => scores.get(id) ?? [])))
  }
  scores.set('objectif', average(PILLARS.flatMap((pillar) => scores.get(`p${pillar}`) ?? [])))
  return scores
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
