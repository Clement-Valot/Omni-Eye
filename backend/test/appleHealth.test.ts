import { describe, expect, it } from 'vitest'
import { appleHealthConnector } from '../src/integrations/appleHealth'
import { METRICS_SCHEMAS } from '../src/types/metrics'

describe('apple health', () => {
  it("regroupe par jour les lignes d'un iPhone en français", () => {
    const entries = appleHealthConnector.parse({
      poids: '2026-12-21T21:10:00+01:00|74,6 kg\n2026-12-21T07:10:00+01:00|74,25\n',
      graisse: '2026-12-21T07:10:00+01:00|0,184',
      pas: '2026-12-19T15:00:00+01:00|900\n2026-12-20T00:00:00+01:00|8\u202f123\n2026-12-21T00:00:00+01:00|1234,6',
    })
    expect(entries).toEqual([
      { domain: 'HEALTH', externalId: 'day:2026-12-20', date: '2026-12-20', metrics: { steps: 8123 } },
      {
        domain: 'HEALTH',
        externalId: 'day:2026-12-21',
        date: '2026-12-21',
        metrics: { weightKg: 74.6, bodyFatPct: 18.4, steps: 1235 },
      },
    ])
    for (const e of entries) expect(METRICS_SCHEMAS[e.domain].safeParse(e.metrics).error).toBeUndefined()
  })

  it('accepte une liste, un iPhone en anglais, et des pas non groupés', () => {
    const entries = appleHealthConnector.parse({
      poids: ['2026-12-20|74.253'],
      pas: ['2026-12-20T09:00:00Z|1,234', '2026-12-20T10:00:00Z|66'],
    })
    expect(entries.map((e) => e.metrics)).toEqual([{ weightKg: 74.3, steps: 1300 }])
  })

  it('signale un raccourci mal réglé, sans se plaindre d’une semaine vide', () => {
    expect(() => appleHealthConnector.parse({ poids: '21 déc. 2026 à 07:10|74,2' })).toThrow('ISO 8601')
    expect(() => appleHealthConnector.parse('texte')).toThrow('JSON')
    expect(appleHealthConnector.parse({ poids: '', graisse: null })).toEqual([])
  })
})
