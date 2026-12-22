// backend/src/integrations/googleCalendar.ts
//
// Lit un agenda par son adresse iCal secrète : gratuite, en lecture seule, sans
// OAuth. Un rendez-vous à venir n'est pas une activité faite : rien ne va dans
// `entries`, les deux prochaines semaines sont gardées dans le curseur.
import ICAL from 'ical.js'
import { z } from 'zod'
import { appError } from '../lib/errors'
import { externalFetch, unexpectedResponse } from './http'
import type { Connector } from './types'

const SOURCE = 'Google Agenda'
const DAY_MS = 86_400_000
const HORIZON_DAYS = 14
const MAX_EVENTS = 200
const MAX_CALENDARS = 5
// Garde-fou contre une règle de récurrence qui ne produirait rien d'utile.
const MAX_OCCURRENCES = 5000

// Hôte et forme imposés : le serveur ne doit pas aller lire n'importe quelle URL.
const SECRET_URL = /^https:\/\/calendar\.google\.com\/calendar\/ical\/[^/?#]+\/private-[0-9a-z]+\/basic\.ics$/i

const splitUrls = (value: string): string[] => value.split(/[\s,]+/).filter(Boolean)

const CredentialsSchema = z
  .object({
    urls: z
      .string()
      .trim()
      .refine((value) => {
        const urls = splitUrls(value)
        return urls.length > 0 && urls.length <= MAX_CALENDARS && urls.every((url) => SECRET_URL.test(url))
      }, 'adresse secrète au format iCal attendue (https://calendar.google.com/…/private-…/basic.ics)'),
  })
  .strict()
type Credentials = z.infer<typeof CredentialsSchema>

const CalendarEventSchema = z.object({
  id: z.string(),
  title: z.string(),
  location: z.string().nullable(),
  allDay: z.boolean(),
  // Journée entière : "YYYY-MM-DD", fin exclue. Sinon : instant ISO en UTC.
  start: z.string(),
  end: z.string(),
})
export type CalendarEvent = z.infer<typeof CalendarEventSchema>

const StateSchema = z.object({ events: z.array(CalendarEventSchema) })

const parisDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' })

async function download(url: string): Promise<string> {
  const res = await externalFetch(url, { source: SOURCE, acceptStatus: [404] })
  if (!res.ok) {
    await res.body?.cancel()
    throw appError("Google ne reconnaît plus cette adresse : copie la nouvelle dans les paramètres de l'agenda", 422)
  }
  const text = await res.text()
  if (!text.startsWith('BEGIN:VCALENDAR')) throw unexpectedResponse(SOURCE)
  return text
}

// Un export contient tout l'historique. Analyser les vieux événements uniques
// coûterait l'essentiel du temps de calcul du Worker : ils sont écartés avant.
function dropPastEvents(ics: string, from: Date): string {
  // Marge : un événement commencé il y a un mois peut encore durer.
  const oldest = new Date(from.getTime() - 31 * DAY_MS).toISOString().slice(0, 10).replaceAll('-', '')
  return ics.replace(/BEGIN:VEVENT\r?\n[\s\S]*?END:VEVENT\r?\n?/g, (block) => {
    if (/^(RRULE|RECURRENCE-ID)[:;]/m.test(block)) return block
    const start = /^DTSTART[^:\r\n]*:(\d{8})/m.exec(block)?.[1]
    return start && start >= oldest ? block : ''
  })
}

// Avance une règle quotidienne ou hebdomadaire d'un nombre entier de périodes, pour ne pas dérouler dix ans de répétitions. Une règle limitée en
// nombre (COUNT) doit être comptée depuis le début.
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

export function upcomingEvents(ics: string, now: Date): { name: string | null; events: CalendarEvent[] } {
  const today = parisDay.format(now)
  const from = new Date(`${today}T00:00:00Z`)
  const until = new Date(from.getTime() + HORIZON_DAYS * DAY_MS)

  const calendar = new ICAL.Component(ICAL.parse(dropPastEvents(ics, from)))
  const events: CalendarEvent[] = []

  const add = (event: ICAL.Event, start: ICAL.Time) => {
    const end = start.clone()
    end.addDuration(event.duration)
    const allDay = start.isDate
    const item = {
      id: `${event.uid}:${start.toString()}`,
      title: event.summary?.trim() || '(Sans titre)',
      location: event.location?.trim() || null,
      allDay,
      start: allDay ? start.toString() : start.toJSDate().toISOString(),
      end: allDay ? end.toString() : end.toJSDate().toISOString(),
    }
    const over = allDay ? item.end <= today : Date.parse(item.end) <= now.getTime()
    if (!over && Date.parse(item.start) < until.getTime()) events.push(item)
  }

  const components = calendar.getAllSubcomponents('vevent')
  // Occurrence déplacée ou annulée : elle remplace celle que la règle produit.
  const replaced = new Set<string>()
  for (const component of components) {
    const id = component.getFirstPropertyValue('recurrence-id') as ICAL.Time | null
    if (id) replaced.add(`${component.getFirstPropertyValue('uid')}:${id.toUnixTime()}`)
  }

  for (const component of components) {
    if (component.getFirstPropertyValue('status') === 'CANCELLED') continue
    const event = new ICAL.Event(component)
    const rule = component.getFirstPropertyValue('rrule') as ICAL.Recur | null
    if (!rule) {
      add(event, event.startDate)
      continue
    }
    const excluded = new Set(
      component
        .getAllProperties('exdate')
        .flatMap((property) => property.getValues() as ICAL.Time[])
        .map((time) => time.toUnixTime()),
    )
    // Recule de la durée de l'événement : une répétition en cours compte aussi.
    const visibleFrom = new Date(from.getTime() - event.duration.toSeconds() * 1000)
    const occurrences = rule.iterator(fastForward(event.startDate, rule, visibleFrom))
    for (let count = 0; count < MAX_OCCURRENCES; count += 1) {
      const start = occurrences.next() as ICAL.Time | null
      if (!start || start.toJSDate() >= until) break
      const unix = start.toUnixTime()
      if (!excluded.has(unix) && !replaced.has(`${event.uid}:${unix}`)) add(event, start)
    }
  }

  const name = calendar.getFirstPropertyValue('x-wr-calname')
  return { name: typeof name === 'string' && name.trim() ? name.trim() : null, events }
}

async function readCalendar(url: string, now: Date) {
  const ics = await download(url)
  try {
    return upcomingEvents(ics, now)
  } catch (err) {
    console.error(`[integrations] agenda illisible : ${err instanceof Error ? err.message : String(err)}`)
    throw unexpectedResponse(SOURCE)
  }
}

export function eventsFromState(state: unknown): CalendarEvent[] {
  const parsed = StateSchema.safeParse(state)
  return parsed.success ? parsed.data.events : []
}

export const googleCalendarConnector: Connector<Credentials> = {
  credentialsSchema: CredentialsSchema,

  async verify({ urls }) {
    const now = new Date()
    const calendars = await Promise.all(splitUrls(urls).map((url) => readCalendar(url, now)))
    return calendars.map((calendar) => calendar.name ?? 'Agenda').join(', ').slice(0, 200)
  },

  async sync({ credentials: { urls }, now }) {
    const calendars = await Promise.all(splitUrls(urls).map((url) => readCalendar(url, now)))
    // Un même rendez-vous peut figurer dans deux agendas.
    const events = [...new Map(calendars.flatMap((c) => c.events).map((e) => [e.id, e])).values()]
      .sort((a, b) => a.start.localeCompare(b.start))
      .slice(0, MAX_EVENTS)
    return { entries: [], state: { events } }
  },
}
