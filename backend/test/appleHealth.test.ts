import { describe, expect, it } from 'vitest'
import { appleHealthConnector } from '../src/integrations/appleHealth'
import { METRICS_SCHEMAS } from '../src/types/metrics'

describe('apple health', () => {
  it("regroupe par jour les lignes d'un iPhone en français", () => {
    const entries = appleHealthConnector.parse({
      poids: '2026-12-21T21:10:00+01:00|74,6 kg\n2026-12-21T07:10:00+01:00|74,253\n2026-12-20T07:00:00+01:00|75\n',
      graisse: '2026-12-21T07:10:00+01:00|0,184',
    })
    expect(entries).toEqual([
      { domain: 'HEALTH', externalId: 'day:2026-12-20', date: '2026-12-20', metrics: { weightKg: 75 } },
      {
        domain: 'HEALTH',
        externalId: 'day:2026-12-21',
        date: '2026-12-21',
        metrics: { weightKg: 74.6, bodyFatPct: 18.4 },
      },
    ])
    for (const e of entries) expect(METRICS_SCHEMAS[e.domain].safeParse(e.metrics).error).toBeUndefined()
  })

  it('accepte une liste et un iPhone en anglais', () => {
    const entries = appleHealthConnector.parse({ poids: ['2026-12-20|74.253'], graisse: ['2026-12-20|18.4 %'] })
    expect(entries.map((e) => e.metrics)).toEqual([{ weightKg: 74.3, bodyFatPct: 18.4 }])
  })

  it('signale un raccourci mal réglé, sans se plaindre d’une semaine vide', () => {
    expect(() => appleHealthConnector.parse({ poids: '21 déc. 2026 à 07:10|74,2' })).toThrow('ISO 8601')
    expect(() => appleHealthConnector.parse('texte')).toThrow('JSON')
    expect(appleHealthConnector.parse({ poids: '', graisse: null })).toEqual([])
  })
})
