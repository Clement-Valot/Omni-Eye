// frontend/src/utils/timeline.ts
import type { RecurringExpense } from '@/types'

export const MONTH_DAYS = 31
// Largeur d'une étiquette sur la frise, en jours.
export const LABEL_DAYS = 5

export interface TimelineItem extends RecurringExpense {
  start: number // jour où commence l'étiquette, décalé en fin de mois pour ne pas déborder
  lane: number
}

// Place chaque étiquette sur la première ligne libre. `expenses` trié par jour.
export function timelineLanes(expenses: RecurringExpense[]): TimelineItem[] {
  const freeFrom: number[] = []
  return expenses.map((expense) => {
    const start = Math.min(expense.jour, MONTH_DAYS + 1 - LABEL_DAYS)
    const free = freeFrom.findIndex((day) => day <= start)
    const lane = free === -1 ? freeFrom.length : free
    freeFrom[lane] = start + LABEL_DAYS
    return { ...expense, start, lane }
  })
}
