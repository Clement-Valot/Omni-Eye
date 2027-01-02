// frontend/src/types/harada.ts
import type { ChoreUnit, Domain } from './index'

export type TaskMode = 'unique' | 'routine'
export type LinkSource = 'action' | 'menage' | 'travaux' | 'ameublement' | 'gauthieriche' | 'releve' | 'seances' | 'courses'

export interface TaskLink {
  source: LinkSource
  id: string
  nom: string // affiché si la tâche a été supprimée depuis
}

export interface HaradaCell {
  texte: string
  mode: TaskMode
  fait: boolean // action unique sans tâche liée
  liens: TaskLink[]
}
export type HaradaGrid = Record<string, HaradaCell>

// Action créée depuis la grille pour un domaine.
export interface DomainTaskInput {
  nom: string
  domaine: Domain
  frequence: { nombre: number; unite: Exclude<ChoreUnit, 'besoin'> } | null // null : action unique
}
export interface DomainTask extends DomainTaskInput {
  id: string
  derniere: string | null
  prochaine: string | null
  aFaire: boolean
}
