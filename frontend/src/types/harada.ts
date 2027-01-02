// frontend/src/types/harada.ts
import type { ChoreUnit, Domain } from './index'

export type TaskMode = 'unique' | 'routine'
type PeriodUnit = Exclude<ChoreUnit, 'besoin'>

export interface TaskLink {
  source: 'action' | 'travaux' | 'ameublement' | 'gauthieriche'
  id: string
  nom: string // affiché si la tâche a été supprimée depuis
}

// « 2 fois tous les 3 mois » : fois 2, nombre 3, unité mois.
export interface RoutineFrequency {
  fois: number
  nombre: number
  unite: PeriodUnit
}

export interface HaradaCell {
  texte: string
  mode: TaskMode
  fait: boolean // action unique sans tâche liée
  liens: TaskLink[]
  // Absents des cases enregistrées avant leur création.
  domaine?: Domain | null // d'un pilier
  frequence?: RoutineFrequency | null // d'une routine
}
export type HaradaGrid = Record<string, HaradaCell>

// Tâche créée depuis la grille pour un domaine.
export interface DomainTaskInput {
  nom: string
  domaine: Domain
  frequence: { nombre: number; unite: PeriodUnit } | null // toujours null désormais : la fréquence est sur la case
}
export interface DomainTask extends DomainTaskInput {
  id: string
  derniere: string | null
  prochaine: string | null
  aFaire: boolean
}

// « routine|p0-3 », « sous-objectif|p0-3 », « action|<id> », « menage|<id> » ou « travaux|<id> ».
export type JournalTarget = `${'routine' | 'sous-objectif' | 'action' | 'menage' | 'travaux'}|${string}`

// Sur une routine, une réalisation ; ailleurs, un commentaire.
export interface JournalInput {
  date: string
  texte: string | null
}
export interface JournalEntry extends JournalInput {
  id: string
  cible: JournalTarget
}
