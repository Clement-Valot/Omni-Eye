// frontend/src/utils/agenda.ts
import type { CalendarEvent } from '@/types'
import { daysUntil, formatDay, localIsoDate } from './date'

export interface AgendaDay {
  day: string // "YYYY-MM-DD", dans le fuseau du navigateur
  events: CalendarEvent[]
}

const time = (iso: string): string =>
  new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

// Regroupe par jour les rendez-vous non terminés des `days` prochains jours. Un
// événement déjà commencé est rangé à aujourd'hui.
export function groupByDay(events: CalendarEvent[], days: number, now: Date = new Date()): AgendaDay[] {
  const today = localIsoDate(now)
  const groups = new Map<string, CalendarEvent[]>()
  for (const event of events) {
    const over = event.allDay ? event.end <= today : new Date(event.end) <= now
    if (over) continue
    const start = event.allDay ? event.start : localIsoDate(new Date(event.start))
    const day = start < today ? today : start
    if (daysUntil(day, now) >= days) continue
    groups.set(day, [...(groups.get(day) ?? []), event])
  }
  return [...groups]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, list]) => ({
      day,
      events: list.sort((a, b) => Number(b.allDay) - Number(a.allDay) || a.start.localeCompare(b.start)),
    }))
}

export function dayLabel(day: string, now: Date = new Date()): string {
  const delta = daysUntil(day, now)
  if (delta === 0) return "Aujourd'hui"
  if (delta === 1) return 'Demain'
  return formatDay(day, { weekday: 'long', day: 'numeric', month: 'long' })
}

export function timeLabel(event: CalendarEvent): string {
  return event.allDay ? 'Journée' : `${time(event.start)} – ${time(event.end)}`
}
