// backend/src/integrations/chromeBookmarks.ts
//
// Favoris Chrome, envoyés par l'extension du dossier frontend/src/extension.
// Chrome n'offre aucune API web pour les lire. Seules les visites des favoris
// sont transmises, en nombre par jour ; le reste de l'historique ne quitte pas
// l'ordinateur.
import { z } from 'zod'
import { appError } from '../lib/errors'
import type { PushConnector } from './types'

const DAY_MS = 86_400_000
// Chrome oublie les visites après 90 jours. Au-delà de cette durée, un jour ne
// peut plus être renvoyé : il est fondu dans le total.
const DETAILED_DAYS = 100
const RECENT_DAYS = 30

const DaySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/)
const BookmarkSchema = z.object({
  // http(s) seulement : l'adresse devient un lien cliquable.
  url: z
    .string()
    .max(2000)
    .url()
    .regex(/^https?:\/\//i),
  title: z.string().max(300),
  folder: z.string().max(300),
  addedAt: DaySchema.nullable(),
  // Page comptée, sans protocole ni « www. » (calculée par l'extension).
  key: z.string().min(1).max(2000),
})
const PayloadSchema = z.object({
  bookmarks: z.array(BookmarkSchema).min(1).max(10_000),
  days: z.record(DaySchema, z.record(z.string(), z.number().int().positive())),
})
const StateSchema = z.object({
  bookmarks: z.array(BookmarkSchema),
  days: z.record(z.record(z.number())),
  totals: z.record(z.object({ visits: z.number(), last: z.string() })),
})

export interface VisitedBookmark {
  url: string
  title: string
  folder: string
  addedAt: string | null
  visits: number
  recentVisits: number // sur 30 jours
  lastVisit: string | null
}

const daysBefore = (now: Date, days: number): string => new Date(now.getTime() - days * DAY_MS).toISOString().slice(0, 10)

export const chromeBookmarksConnector: PushConnector = {
  accountLabel: 'Chrome',
  // Des favoris ne sont pas des activités datées : aucune entrée.
  parse: () => [],

  mergeState(previous, payload, now) {
    const parsed = PayloadSchema.safeParse(payload)
    if (!parsed.success) throw appError('Envoi illisible : retélécharge l’extension Chrome', 422)
    const { bookmarks, days: incoming } = parsed.data
    const before = StateSchema.safeParse(previous).data ?? { bookmarks: [], days: {}, totals: {} }

    const kept = new Set(bookmarks.map((b) => b.key))
    const totals = new Map(Object.entries(before.totals).filter(([key]) => kept.has(key)))
    const days = new Map<string, Map<string, number>>()
    const oldest = daysBefore(now, DETAILED_DAYS)

    for (const [day, visits] of [...Object.entries(before.days), ...Object.entries(incoming)]) {
      const counts = days.get(day) ?? new Map<string, number>()
      for (const [key, count] of Object.entries(visits)) {
        // Le plus grand des deux : un envoi rejoué ou un second ordinateur
        // synchronisé ne compte pas deux fois la même visite.
        if (kept.has(key)) counts.set(key, Math.max(counts.get(key) ?? 0, count))
      }
      if (counts.size > 0) days.set(day, counts)
    }
    for (const [day, counts] of days) {
      if (day >= oldest) continue
      // Déjà fondu : un jour aussi ancien n'est lu que s'il était en détail.
      if (day in before.days) {
        for (const [key, count] of counts) {
          const total = totals.get(key)
          totals.set(key, {
            visits: (total?.visits ?? 0) + count,
            last: total && total.last > day ? total.last : day,
          })
        }
      }
      days.delete(day)
    }

    return {
      bookmarks,
      days: Object.fromEntries([...days].map(([day, counts]) => [day, Object.fromEntries(counts)])),
      totals: Object.fromEntries(totals),
    }
  },
}

export function visitedBookmarks(state: unknown, now: Date): VisitedBookmark[] {
  const parsed = StateSchema.safeParse(state)
  if (!parsed.success) return []
  const { bookmarks, days, totals } = parsed.data
  const since = daysBefore(now, RECENT_DAYS)

  const counts = new Map(
    Object.entries(totals).map(([key, { visits, last }]) => [key, { visits, recentVisits: 0, lastVisit: last }]),
  )
  for (const [day, visits] of Object.entries(days)) {
    for (const [key, count] of Object.entries(visits)) {
      const current = counts.get(key) ?? { visits: 0, recentVisits: 0, lastVisit: day }
      counts.set(key, {
        visits: current.visits + count,
        recentVisits: current.recentVisits + (day > since ? count : 0),
        lastVisit: current.lastVisit > day ? current.lastVisit : day,
      })
    }
  }
  return bookmarks.map(({ key, ...bookmark }) => ({
    ...bookmark,
    ...(counts.get(key) ?? { visits: 0, recentVisits: 0, lastVisit: null }),
  }))
}
