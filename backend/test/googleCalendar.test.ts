import { describe, expect, it } from 'vitest'
import { googleCalendarConnector, upcomingEvents } from '../src/integrations/googleCalendar'

const now = new Date('2026-12-22T12:00:00Z')

const ZONE = `BEGIN:VTIMEZONE
TZID:Europe/Paris
BEGIN:DAYLIGHT
TZOFFSETFROM:+0100
TZOFFSETTO:+0200
TZNAME:CEST
DTSTART:19700329T020000
RRULE:FREQ=YEARLY;BYMONTH=3;BYDAY=-1SU
END:DAYLIGHT
BEGIN:STANDARD
TZOFFSETFROM:+0200
TZOFFSETTO:+0100
TZNAME:CET
DTSTART:19701025T030000
RRULE:FREQ=YEARLY;BYMONTH=10;BYDAY=-1SU
END:STANDARD
END:VTIMEZONE`

const calendar = (...events: string[]) =>
  ['BEGIN:VCALENDAR', 'VERSION:2.0', 'X-WR-CALNAME:Perso', ZONE, ...events.map((e) => `BEGIN:VEVENT\n${e}\nEND:VEVENT`), 'END:VCALENDAR']
    .join('\n')
    .replaceAll('\n', '\r\n')

const starts = (ics: string) => upcomingEvents(ics, now).events.map((e) => e.start)

describe('google agenda', () => {
  it('garde les rendez-vous en cours et à venir', () => {
    const { name, events } = upcomingEvents(
      calendar(
        'UID:past\nDTSTART:20261222T080000Z\nDTEND:20261222T090000Z\nSUMMARY:Passé',
        'UID:now\nDTSTART:20261222T113000Z\nDTEND:20261222T123000Z\nSUMMARY:En cours\nLOCATION:Bureau',
        'UID:day\nDTSTART;VALUE=DATE:20261225\nDTEND;VALUE=DATE:20261226\nSUMMARY:Noël',
        'UID:far\nDTSTART:20270301T080000Z\nDTEND:20270301T090000Z\nSUMMARY:Loin',
        'UID:gone\nDTSTART:20261223T080000Z\nDTEND:20261223T090000Z\nSTATUS:CANCELLED',
      ),
      now,
    )
    expect(name).toBe('Perso')
    expect(events).toEqual([
      {
        id: 'now:2026-12-22T11:30:00Z',
        title: 'En cours',
        location: 'Bureau',
        allDay: false,
        start: '2026-12-22T11:30:00.000Z',
        end: '2026-12-22T12:30:00.000Z',
      },
      { id: 'day:2026-12-25', title: 'Noël', location: null, allDay: true, start: '2026-12-25', end: '2026-12-26' },
    ])
  })

  it("déroule une vieille récurrence à l'heure de Paris, avec exception et déplacement", () => {
    const weekly = (rule: string) =>
      `UID:gym\nDTSTART;TZID=Europe/Paris:20150707T190000\nDTEND;TZID=Europe/Paris:20150707T200000\nRRULE:${rule}\nSUMMARY:Sport`
    // Mardis 22 et 29 décembre, 19 h à Paris, commencés en été.
    expect(starts(calendar(weekly('FREQ=WEEKLY;BYDAY=TU')))).toEqual([
      '2026-12-22T18:00:00.000Z',
      '2026-12-29T18:00:00.000Z',
    ])
    expect(
      starts(
        calendar(
          `${weekly('FREQ=WEEKLY;BYDAY=TU')}\nEXDATE;TZID=Europe/Paris:20261222T190000`,
          'UID:gym\nRECURRENCE-ID;TZID=Europe/Paris:20261229T190000\nDTSTART;TZID=Europe/Paris:20261230T180000\nDTEND;TZID=Europe/Paris:20261230T190000\nSUMMARY:Sport',
        ),
      ),
    ).toEqual(['2026-12-30T17:00:00.000Z'])
    expect(starts(calendar(weekly('FREQ=WEEKLY;BYDAY=TU;UNTIL=20201231T000000Z')))).toEqual([])
    expect(starts(calendar(weekly('FREQ=WEEKLY;BYDAY=TU;COUNT=10')))).toEqual([])
  })

  it('respecte la parité des semaines et les anniversaires', () => {
    const everyOther = 'UID:a\nDTSTART;VALUE=DATE:20150105\nDTEND;VALUE=DATE:20150106\nRRULE:FREQ=WEEKLY;INTERVAL=2;BYDAY=MO'
    // 625 semaines séparent le 5 janvier 2015 du 28 décembre 2026 : impair, donc pas ce lundi-là.
    expect(starts(calendar(everyOther))).toEqual(['2027-01-04'])
    expect(
      starts(calendar('UID:b\nDTSTART;VALUE=DATE:19901224\nDTEND;VALUE=DATE:19901225\nRRULE:FREQ=YEARLY')),
    ).toEqual(['2026-12-24'])
  })

  it("n'accepte que l'adresse secrète de Google", () => {
    const accepts = (urls: string) => googleCalendarConnector.credentialsSchema.safeParse({ urls }).success
    const url = 'https://calendar.google.com/calendar/ical/moi%40gmail.com/private-0a1b2c/basic.ics'
    expect(accepts(url)).toBe(true)
    expect(accepts(`${url} ${url}`)).toBe(true)
    expect(accepts(url.replace('private-0a1b2c', 'public'))).toBe(false)
    expect(accepts('https://calendar.google.com.evil.fr/calendar/ical/a/private-0a/basic.ics')).toBe(false)
    expect(accepts('http://169.254.169.254/basic.ics')).toBe(false)
  })
})
