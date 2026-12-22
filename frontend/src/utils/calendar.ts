// frontend/src/utils/calendar.ts
//
// Périodes et mise en page des vues mois, semaine et jour.
import { localIsoDate } from './date'
import type { CalendarEvent } from './ics'

export const CALENDAR_VIEWS = ['month', 'week', 'day'] as const
export type CalendarView = (typeof CALENDAR_VIEWS)[number]

export const VIEW_LABELS: Record<CalendarView, string> = { month: 'Mois', week: 'Semaine', day: 'Jour' }

export function startOfDay(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate())
}

// Par le calendrier, pas en millisecondes : un jour peut durer 23 ou 25 h.
export function addDays(date: Date, days: number): Date {
  return new Date(date.getFullYear(), date.getMonth(), date.getDate() + days)
}

export function startOfWeek(date: Date): Date {
  return addDays(date, -((date.getDay() + 6) % 7)) // lundi
}

// Jours affichés. Le mois est complété en semaines entières.
export function visibleDays(view: CalendarView, date: Date): Date[] {
  if (view === 'day') return [startOfDay(date)]
  const first = startOfWeek(view === 'week' ? date : new Date(date.getFullYear(), date.getMonth(), 1))
  let count = 7
  if (view === 'month') {
    const nextMonth = new Date(date.getFullYear(), date.getMonth() + 1, 1)
    while (addDays(first, count) < nextMonth) count += 7
  }
  return Array.from({ length: count }, (_, i) => addDays(first, i))
}

// Période précédente (-1) ou suivante (1). Le 31 janvier mène au 28 février.
export function shift(view: CalendarView, date: Date, direction: 1 | -1): Date {
  if (view !== 'month') return addDays(date, direction * (view === 'week' ? 7 : 1))
  const lastDay = new Date(date.getFullYear(), date.getMonth() + direction + 1, 0).getDate()
  return new Date(date.getFullYear(), date.getMonth() + direction, Math.min(date.getDate(), lastDay))
}

const label = (date: Date, options: Intl.DateTimeFormatOptions) => date.toLocaleDateString('fr-FR', options)

export function periodLabel(view: CalendarView, date: Date): string {
  if (view === 'month') return label(date, { month: 'long', year: 'numeric' })
  if (view === 'day') return label(date, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })
  const first = startOfWeek(date)
  const last = addDays(first, 6)
  const sameMonth = first.getMonth() === last.getMonth()
  const from = label(first, sameMonth ? { day: 'numeric' } : { day: 'numeric', month: 'short' })
  return `${from} – ${label(last, { day: 'numeric', month: sameMonth ? 'long' : 'short', year: 'numeric' })}`
}

export function dayLabel(day: Date, today: Date = new Date()): string {
  if (localIsoDate(day) === localIsoDate(today)) return "Aujourd'hui"
  if (localIsoDate(day) === localIsoDate(addDays(today, 1))) return 'Demain'
  return label(day, { weekday: 'long', day: 'numeric', month: 'long' })
}

const time = (date: Date): string => date.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })

export function timeLabel(event: CalendarEvent): string {
  return event.allDay ? 'Journée' : `${time(event.start)} – ${time(event.end)}`
}

// Date et heure complètes, pour la fiche d'un événement.
export function whenLabel(event: CalendarEvent): string {
  const long: Intl.DateTimeFormatOptions = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }
  const last = event.allDay ? addDays(event.end, -1) : event.end
  const start = label(event.start, long)
  if (last <= event.start || localIsoDate(event.start) === localIsoDate(last)) {
    return event.allDay ? start : `${start}, ${timeLabel(event)}`
  }
  return event.allDay
    ? `Du ${start} au ${label(last, long)}`
    : `Du ${start}, ${time(event.start)}, au ${label(last, long)}, ${time(event.end)}`
}

export function eventsOfDay(events: CalendarEvent[], day: Date): CalendarEvent[] {
  const next = addDays(day, 1)
  return events.filter((e) => e.start < next && (e.end > day || e.start >= day))
}

// Hors de la grille horaire : journées entières et événements de 24 h ou plus.
export function isBanner(event: CalendarEvent): boolean {
  return event.allDay || event.end.getTime() - event.start.getTime() >= 86_400_000
}

export interface PlacedEvent {
  event: CalendarEvent
  startMinute: number
  endMinute: number
  column: number
  columns: number // colonnes du groupe qui se chevauche
}

const MIN_MINUTES = 30 // hauteur lisible d'un événement très court

// Répartit côte à côte les rendez-vous qui se chevauchent.
export function placeEvents(events: CalendarEvent[], day: Date): PlacedEvent[] {
  const next = addDays(day, 1)
  const minuteOf = (date: Date) => date.getHours() * 60 + date.getMinutes()
  const items = eventsOfDay(events, day)
    .filter((e) => !isBanner(e))
    .map((event) => {
      const startMinute = Math.min(event.start < day ? 0 : minuteOf(event.start), 1440 - MIN_MINUTES)
      const endMinute = event.end >= next ? 1440 : minuteOf(event.end)
      return { event, startMinute, endMinute: Math.max(endMinute, startMinute + MIN_MINUTES), column: 0, columns: 1 }
    })
    .sort((a, b) => a.startMinute - b.startMinute || b.endMinute - a.endMinute)

  let group: PlacedEvent[] = []
  let groupEnd = 0
  const close = () => {
    const columns = Math.max(0, ...group.map((item) => item.column)) + 1
    for (const item of group) item.columns = columns
    group = []
  }
  for (const item of items) {
    if (item.startMinute >= groupEnd) close()
    const busy = new Set(group.filter((o) => o.endMinute > item.startMinute).map((o) => o.column))
    while (busy.has(item.column)) item.column += 1
    groupEnd = Math.max(group.length ? groupEnd : 0, item.endMinute)
    group.push(item)
  }
  close()
  return items
}
