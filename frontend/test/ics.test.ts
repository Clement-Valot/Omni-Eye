import { describe, expect, it } from 'vitest'
import { placeEvents, shift, visibleDays } from '../src/utils/calendar'
import { localIsoDate } from '../src/utils/date'
import { eventsBetween, parseCalendars } from '../src/utils/ics'

// Fuseau fixé à Europe/Paris par le script de test (package.json).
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

const between = (ics: string, from: string, to: string) =>
  eventsBetween(parseCalendars([ics]), new Date(`${from}T00:00`), new Date(`${to}T00:00`))
const starts = (ics: string, from = '2026-12-21', to = '2027-01-05') =>
  between(ics, from, to).map((e) => (e.allDay ? localIsoDate(e.start) : e.start.toISOString()))

describe('export iCal', () => {
  it('retrouve passé et futur, avec tous les détails', () => {
    const ics = calendar(
      'UID:old\nDTSTART:20120305T080000Z\nDTEND:20120305T090000Z\nSUMMARY:Ancien',
      'UID:day\nDTSTART;VALUE=DATE:20261225\nDTEND;VALUE=DATE:20261226\nSUMMARY:Noël',
      'UID:gone\nDTSTART:20261223T080000Z\nDTEND:20261223T090000Z\nSTATUS:CANCELLED',
      [
        'UID:meet\nDTSTART:20261223T130000Z\nDTEND:20261223T140000Z\nSUMMARY:Point\\, projet\nLOCATION:Bureau',
        'DESCRIPTION:Ligne 1\\nLigne 2\nX-GOOGLE-CONFERENCE:https://meet.google.com/abc',
        'ORGANIZER;CN=Ana:mailto:ana@example.com',
        'ATTENDEE;CN=Ana;PARTSTAT=ACCEPTED:mailto:ana@example.com\nATTENDEE;PARTSTAT=NEEDS-ACTION:mailto:bob@example.com',
      ].join('\n'),
    )
    expect(between(ics, '2012-03-01', '2012-04-01').map((e) => e.title)).toEqual(['Ancien'])
    const [meet, day] = between(ics, '2026-12-21', '2026-12-28')
    expect(meet).toMatchObject({
      calendarName: 'Perso',
      title: 'Point, projet',
      location: 'Bureau',
      description: 'Ligne 1\nLigne 2',
      meetingUrl: 'https://meet.google.com/abc',
      organizer: 'Ana',
      attendees: [
        { name: 'Ana', status: 'accepted' },
        { name: 'bob@example.com', status: 'pending' },
      ],
      recurring: false,
      allDay: false,
    })
    expect(day).toMatchObject({ title: 'Noël', allDay: true })
    expect(localIsoDate(day.start)).toBe('2026-12-25')
  })

  it("déroule une récurrence à l'heure de Paris, avec suppression et déplacement", () => {
    const weekly = (rule: string) =>
      `UID:gym\nDTSTART;TZID=Europe/Paris:20150707T190000\nDTEND;TZID=Europe/Paris:20150707T200000\nRRULE:${rule}\nSUMMARY:Sport`
    // Mardis à 19 h, série commencée en été.
    expect(starts(calendar(weekly('FREQ=WEEKLY;BYDAY=TU')))).toEqual([
      '2026-12-22T18:00:00.000Z',
      '2026-12-29T18:00:00.000Z',
    ])
    expect(starts(calendar(weekly('FREQ=WEEKLY;BYDAY=TU')), '2016-07-04', '2016-07-11')).toEqual([
      '2016-07-05T17:00:00.000Z',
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
    expect(starts(calendar(everyOther))).toEqual(['2026-12-21', '2027-01-04'])
    expect(
      starts(calendar('UID:b\nDTSTART;VALUE=DATE:19901224\nDTEND;VALUE=DATE:19901225\nRRULE:FREQ=YEARLY')),
    ).toEqual(['2026-12-24'])
  })
})

describe('dates ajoutées', () => {
  it('ajoute les dates RDATE à la date de départ', () => {
    const ics = calendar('UID:r\nDTSTART:20261222T080000Z\nDTEND:20261222T090000Z\nRDATE:20261224T080000Z,20261226T080000Z\nEXDATE:20261224T080000Z')
    expect(starts(ics)).toEqual(['2026-12-22T08:00:00.000Z', '2026-12-26T08:00:00.000Z'])
  })
})

describe('vues du calendrier', () => {
  it('complète le mois en semaines et borne les fins de mois', () => {
    const days = visibleDays('month', new Date(2026, 11, 22))
    expect([localIsoDate(days[0]), localIsoDate(days[days.length - 1]), days.length]).toEqual(['2026-11-30', '2027-01-03', 35])
    // Semaine du changement d'heure : sept jours distincts.
    expect(new Set(visibleDays('week', new Date(2026, 9, 25)).map((d) => localIsoDate(d))).size).toBe(7)
    expect(localIsoDate(shift('month', new Date(2027, 0, 31), 1))).toBe('2027-02-28')
  })

  it('place côte à côte les rendez-vous qui se chevauchent', () => {
    const at = (id: string, from: string, to: string) =>
      `UID:${id}\nDTSTART;TZID=Europe/Paris:20261222T${from}00\nDTEND;TZID=Europe/Paris:20261222T${to}00\nSUMMARY:${id}`
    const ics = calendar(at('a', '0900', '1100'), at('b', '1000', '1200'), at('c', '1100', '1130'), at('d', '1400', '1405'))
    const placed = placeEvents(between(ics, '2026-12-22', '2026-12-23'), new Date(2026, 11, 22))
    expect(placed.map((p) => [p.event.title, p.startMinute, p.endMinute, p.column, p.columns])).toEqual([
      ['a', 540, 660, 0, 2],
      ['b', 600, 720, 1, 2],
      ['c', 660, 690, 0, 2],
      ['d', 840, 870, 0, 1],
    ])
  })
})
