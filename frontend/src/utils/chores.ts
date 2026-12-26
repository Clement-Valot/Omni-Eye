// frontend/src/utils/chores.ts
import type { Chore, ChoreUnit } from '@/types'
import { daysUntil, formatDay } from './date'

export const UNIT_LABELS: Record<ChoreUnit, [string, string]> = {
  jour: ['jour', 'jours'],
  semaine: ['semaine', 'semaines'],
  mois: ['mois', 'mois'],
  annee: ['an', 'ans'],
  besoin: ['au besoin', 'au besoin'],
}

// « Tous les jours », « Toutes les 2 semaines », « Tous les 6 mois ».
export function frequencyLabel({ nombre, unite }: Pick<Chore, 'nombre' | 'unite'>): string {
  if (unite === 'besoin') return 'Au besoin'
  const every = unite === 'semaine' ? 'Toutes les' : 'Tous les'
  return nombre === 1 ? `${every} ${UNIT_LABELS[unite][1]}` : `${every} ${nombre} ${UNIT_LABELS[unite][1]}`
}

export function dueLabel({ prochaine, unite }: Pick<Chore, 'prochaine' | 'unite'>, today: Date = new Date()): string {
  if (unite === 'besoin') return ''
  if (prochaine === null) return 'Jamais faite'
  const days = daysUntil(prochaine, today)
  if (days === 0) return "Aujourd'hui"
  if (days < 0) return `En retard de ${-days} jour${days < -1 ? 's' : ''}`
  if (days === 1) return 'Demain'
  return `Le ${formatDay(prochaine, { day: 'numeric', month: 'long', ...(days > 300 && { year: 'numeric' }) })}`
}
