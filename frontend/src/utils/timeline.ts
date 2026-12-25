// frontend/src/utils/timeline.ts
export const MONTH_DAYS = 31
// Largeur d'une étiquette sur la frise, en jours.
export const LABEL_DAYS = 5

export type TimelineItem<T> = T & {
  start: number // jour où commence l'étiquette, décalé en fin de mois pour ne pas déborder
  lane: number
}

// Place chaque étiquette sur la première ligne libre. `items` trié par jour.
export function timelineLanes<T extends { jour: number }>(items: T[]): TimelineItem<T>[] {
  const freeFrom: number[] = []
  return items.map((item) => {
    const start = Math.min(item.jour, MONTH_DAYS + 1 - LABEL_DAYS)
    const free = freeFrom.findIndex((day) => day <= start)
    const lane = free === -1 ? freeFrom.length : free
    freeFrom[lane] = start + LABEL_DAYS
    return { ...item, start, lane }
  })
}
