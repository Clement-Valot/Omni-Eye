import { describe, expect, it } from 'vitest'
import { appleHealthConnector } from '../src/integrations/appleHealth'
import { METRICS_SCHEMAS } from '../src/types/metrics'

const alone = { connected: ['apple_health'] }
const withGarmin = { connected: ['apple_health', 'garmin'] }

const payload = {
  data: {
    metrics: [
      {
        name: 'step_count',
        units: 'count',
        data: [
          { date: '2026-12-20 00:00:00 +0100', qty: 8123.4 },
          { date: '2026-12-21 08:00:00 +0100', qty: 1000.3 },
          { date: '2026-12-21 23:30:00 +0100', qty: 500.4 },
        ],
      },
      { name: 'weight_body_mass', units: 'lb', data: [{ date: '2026-12-21 00:00:00 +0100', qty: 165.3 }] },
      { name: 'body_fat_percentage', units: '%', data: [{ date: '2026-12-21 00:00:00 +0100', qty: 0.183 }] },
      { name: 'resting_heart_rate', units: 'count/min', data: [{ date: 'hier', qty: 54 }] },
      {
        name: 'sleep_analysis',
        units: 'hr',
        data: [
          { date: '2026-12-20 00:00:00 +0100', sleepEnd: '2026-12-21 07:10:00 +0100', totalSleep: 7.42, deep: 1 },
        ],
      },
      { name: 'heart_rate', units: 'count/min', data: [{ date: '2026-12-21 00:00:00 +0100', Avg: 60 }] },
    ],
    workouts: [
      {
        id: 'A1',
        name: 'Outdoor Run',
        start: '2026-12-21 18:00:00 +0100',
        end: '2026-12-21 18:42:00 +0100',
        duration: 2520,
        distance: { qty: 5, units: 'mi' },
        activeEnergyBurned: { qty: 2092, units: 'kJ' },
        avgHeartRate: { qty: 151.6, units: 'count/min' },
        source: { name: 'Connect', identifier: 'com.garmin.connect.mobile' },
      },
      { id: 'A2', name: 'Yoga', start: '2026-12-21 08:00:00 +0100', duration: 1800, distance: 'n/a' },
      { id: 'A3', name: 'Erreur', start: '2026-12-21 08:00:00 +0100', duration: 5 },
      { name: 'Sans identifiant' },
    ],
  },
}

describe('apple health', () => {
  it('regroupe les mesures par jour, avec conversion des unités', () => {
    const entries = appleHealthConnector.parse(payload, alone)
    expect(entries).toEqual([
      { domain: 'HEALTH', externalId: 'day:2026-12-20', date: '2026-12-20', metrics: { steps: 8123 } },
      {
        domain: 'HEALTH',
        externalId: 'day:2026-12-21',
        date: '2026-12-21',
        metrics: { steps: 1501, weightKg: 75, bodyFatPct: 18.3, sleepHours: 7.4 },
      },
      {
        domain: 'SPORT',
        externalId: 'workout:A1',
        date: '2026-12-21',
        metrics: { durationMin: 42, distanceKm: 8.05, calories: 500, averageHr: 152 },
        defaults: { activity: 'Outdoor Run', intensity: 'medium' },
      },
      {
        domain: 'SPORT',
        externalId: 'workout:A2',
        date: '2026-12-21',
        metrics: { durationMin: 30 },
        defaults: { activity: 'Yoga', intensity: 'medium' },
      },
    ])
    for (const e of entries) {
      expect(METRICS_SCHEMAS[e.domain].safeParse({ ...e.defaults, ...e.metrics }).error).toBeUndefined()
    }
  })

  it('écarte ce que Garmin fournit déjà', () => {
    const entries = appleHealthConnector.parse(payload, withGarmin)
    expect(entries.map((e) => e.externalId)).toEqual(['day:2026-12-20', 'day:2026-12-21', 'workout:A2'])
    expect(entries[1]?.metrics).not.toHaveProperty('sleepHours')
  })

  it('refuse un envoi qui n’est pas du JSON Health Auto Export', () => {
    expect(() => appleHealthConnector.parse({ foo: 1 }, alone)).toThrow('format JSON')
    expect(appleHealthConnector.parse({ data: {} }, alone)).toEqual([])
  })
})
