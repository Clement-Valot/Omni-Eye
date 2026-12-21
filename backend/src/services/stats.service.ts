// backend/src/services/stats.service.ts
import { db } from '../lib/prisma'

const DAY_MS = 86_400_000
// Au-delà, la série est plafonnée (affichée « 365+ »). Évite de rapatrier tout
// l'historique pour un simple compteur.
export const STREAK_WINDOW_DAYS = 366

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10)
}

export const statsService = {
  // Nombre de jours consécutifs avec au moins une entrée (tous domaines),
  // en remontant depuis `today`. Une journée en cours sans entrée ne casse
  // pas la série : on repart d'hier dans ce cas.
  async streak(userId: string, today: string): Promise<{ current: number; activeToday: boolean }> {
    const todayDate = new Date(`${today}T00:00:00Z`)
    const from = new Date(todayDate.getTime() - (STREAK_WINDOW_DAYS - 1) * DAY_MS)

    const rows = await db().entry.findMany({
      where: { userId, date: { gte: from, lte: todayDate } },
      select: { date: true },
      distinct: ['date'],
    })
    const days = new Set(rows.map((r) => isoDay(r.date)))

    const activeToday = days.has(today)
    let cursor = activeToday ? todayDate.getTime() : todayDate.getTime() - DAY_MS
    let current = 0
    while (days.has(isoDay(new Date(cursor)))) {
      current += 1
      cursor -= DAY_MS
    }
    return { current, activeToday }
  },
}
