// frontend/src/utils/ics.ts
//
// Analyse des exports iCal de Google Agenda. Les événements uniques sont
// convertis une fois ; les répétitions sont déroulées pour la période affichée.
import ICAL from 'ical.js'

export interface Attendee {
  name: string
  status: 'accepted' | 'declined' | 'tentative' | 'pending'
}

export interface CalendarEvent {
  id: string
  calendar: number // rang de l'agenda, fixe sa couleur
  calendarName: string
  title: string
  location: string | null
  description: string | null // peut contenir du HTML de Google
  meetingUrl: string | null
  organizer: string | null
  attendees: Attendee[]
  recurring: boolean
  tentative: boolean
  allDay: boolean
  // Dates dans le fuseau du navigateur. Journée entière : minuit, fin exclue.
  start: Date
  end: Date
}

type Details = Omit<CalendarEvent, 'id' | 'start' | 'end'>

interface Series {
  uid: string
  start: ICAL.Time
  duration: ICAL.Duration
  rule: ICAL.Recur
  skipped: Set<number> // occurrences supprimées ou déplacées
  details: Details
}

export interface ParsedCalendar {
  name: string
  events: CalendarEvent[]
  series: Series[]
}

const DAY_MS = 86_400_000
// Garde-fou contre une règle de récurrence qui ne produirait rien d'utile.
const MAX_OCCURRENCES = 5000

const PARTICIPATION: Record<string, Attendee['status']> = {
  ACCEPTED: 'accepted',
  DECLINED: 'declined',
  TENTATIVE: 'tentative',
}

function text(component: ICAL.Component, name: string): string | null {
  const value = component.getFirstPropertyValue(name)
  return typeof value === 'string' && value.trim() ? value.trim() : null
}

// Nom affiché d'une personne, à défaut son adresse.
function person(property: ICAL.Property): string {
  const name = property.getFirstParameter('cn')
  return name || String(property.getFirstValue() ?? '').replace(/^mailto:/i, '')
}

function details(component: ICAL.Component, calendar: number, calendarName: string): Details {
  const organizer = component.getFirstProperty('organizer')
  const link = text(component, 'x-google-conference')
  return {
    calendar,
    calendarName,
    title: text(component, 'summary') ?? '(Sans titre)',
    location: text(component, 'location'),
    description: text(component, 'description'),
    meetingUrl: link?.startsWith('https://') ? link : null,
    organizer: organizer ? person(organizer) : null,
    attendees: component.getAllProperties('attendee').map((property) => ({
      name: person(property),
      status: PARTICIPATION[property.getFirstParameter('partstat')] ?? 'pending',
    })),
    recurring: ['rrule', 'rdate', 'recurrence-id'].some((property) => component.hasProperty(property)),
    tentative: component.getFirstPropertyValue('status') === 'TENTATIVE',
    allDay: false,
  }
}

function occurrence(uid: string, start: ICAL.Time, duration: ICAL.Duration, info: Details): CalendarEvent {
  const end = start.clone()
  end.addDuration(duration)
  return {
    ...info,
    id: `${uid}:${start.toString()}`,
    allDay: start.isDate,
    start: start.toJSDate(),
    end: end.toJSDate(),
  }
}

function parseCalendar(ics: string, index: number): ParsedCalendar {
  const root = new ICAL.Component(ICAL.parse(ics))
  const name = text(root, 'x-wr-calname') ?? 'Agenda'
  const components = root.getAllSubcomponents('vevent')

  // Occurrence déplacée ou annulée : elle remplace celle que la règle produit.
  const replaced = new Map<string, number[]>()
  for (const component of components) {
    const id = component.getFirstPropertyValue('recurrence-id') as ICAL.Time | null
    const uid = text(component, 'uid')
    if (id && uid) replaced.set(uid, [...(replaced.get(uid) ?? []), id.toUnixTime()])
  }

  const calendar: ParsedCalendar = { name, events: [], series: [] }
  for (const component of components) {
    if (component.getFirstPropertyValue('status') === 'CANCELLED' || !component.hasProperty('dtstart')) continue
    const event = new ICAL.Event(component)
    const info = details(component, index, name)
    const rule = component.getFirstPropertyValue('rrule') as ICAL.Recur | null
    const times = (property: string) =>
      component
        .getAllProperties(property)
        .flatMap((p) => p.getValues())
        .filter((value): value is ICAL.Time => value instanceof ICAL.Time)
    const isMoved = component.hasProperty('recurrence-id')
    const skipped = new Set([
      ...times('exdate').map((time) => time.toUnixTime()),
      ...(isMoved ? [] : (replaced.get(event.uid) ?? [])),
    ])
    // Dates ajoutées une à une, en plus de la règle ou de la date unique.
    const dates = rule ? times('rdate') : [event.startDate, ...times('rdate')]
    for (const start of dates) {
      if (!skipped.has(start.toUnixTime())) {
        calendar.events.push(occurrence(event.uid, start, event.duration, info))
      }
    }
    if (!rule) continue
    calendar.series.push({
      uid: event.uid,
      start: event.startDate,
      duration: event.duration,
      rule,
      skipped,
      details: info,
    })
  }
  return calendar
}

export function parseCalendars(files: string[]): ParsedCalendar[] {
  return files.map(parseCalendar)
}

// Avance une règle quotidienne ou hebdomadaire d'un nombre entier de périodes,
// pour ne pas dérouler dix ans de répétitions. Une règle limitée en nombre
// (COUNT) doit être comptée depuis le début.
function fastForward(start: ICAL.Time, rule: ICAL.Recur, from: Date): ICAL.Time {
  const days = { DAILY: 1, WEEKLY: 7 }[rule.freq as string]
  if (!days || rule.count) return start
  const period = days * rule.interval
  const elapsed = Math.floor((from.getTime() - start.toJSDate().getTime()) / DAY_MS)
  const periods = Math.floor(elapsed / period) - 2
  if (periods <= 0) return start
  const moved = start.clone()
  moved.adjust(periods * period, 0, 0, 0)
  return moved
}

function* occurrencesOf(series: Series, from: Date, to: Date): Generator<CalendarEvent> {
  // Recule de la durée de l'événement : une répétition en cours compte aussi.
  const earliest = new Date(from.getTime() - series.duration.toSeconds() * 1000)
  const iterator = series.rule.iterator(fastForward(series.start, series.rule, earliest))
  for (let count = 0; count < MAX_OCCURRENCES; count += 1) {
    const start = iterator.next() as ICAL.Time | null
    if (!start || start.toJSDate() >= to) return
    if (!series.skipped.has(start.toUnixTime())) {
      yield occurrence(series.uid, start, series.duration, series.details)
    }
  }
}

// Événements qui touchent la période [from, to[, triés. Une journée entière
// passe avant les rendez-vous du même jour.
export function eventsBetween(calendars: ParsedCalendar[], from: Date, to: Date): CalendarEvent[] {
  const found = new Map<string, CalendarEvent>()
  const add = (event: CalendarEvent) => {
    // Sans durée (rappel) : compte s'il commence dans la période.
    const visible = event.start < to && (event.end > from || event.start >= from)
    // Le même rendez-vous peut figurer dans deux agendas.
    if (visible && !found.has(event.id)) found.set(event.id, event)
  }
  for (const { events, series } of calendars) {
    events.forEach(add)
    for (const item of series) for (const event of occurrencesOf(item, from, to)) add(event)
  }
  return [...found.values()].sort(
    (a, b) => a.start.getTime() - b.start.getTime() || Number(b.allDay) - Number(a.allDay),
  )
}
