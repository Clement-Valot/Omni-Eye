import { afterEach, describe, expect, it, vi } from 'vitest'
import { garminConnector } from '../src/integrations/garmin'
import { githubConnector } from '../src/integrations/github'
import { linkyConnector } from '../src/integrations/linky'
import { playDay, steamConnector } from '../src/integrations/steam'
import type { ExternalEntry } from '../src/integrations/types'
import { METRICS_SCHEMAS } from '../src/types/metrics'

const now = new Date('2026-12-22T12:00:00Z')
const since = '2026-12-15'

// Répond selon le chemin de l'URL, et garde les appels pour les vérifier.
function stubFetch(routes: Record<string, () => Response>) {
  const mock = vi.fn(async (url: string, _init?: RequestInit) => {
    const route = routes[new URL(url).pathname]
    return route ? route() : new Response('not found', { status: 404 })
  })
  vi.stubGlobal('fetch', mock)
  return mock
}

function expectStorable(entries: ExternalEntry[]) {
  for (const e of entries) {
    expect(METRICS_SCHEMAS[e.domain].safeParse({ ...e.defaults, ...e.metrics }).error).toBeUndefined()
  }
}

afterEach(() => vi.unstubAllGlobals())

describe('garmin', () => {
  const TOKEN = '/personalapitoken-service/personal-api/personal-api-key/token'
  const context = { credentials: { apiKey: 'key' }, since, now, state: null }

  it('convertit activités, journées et nuits', async () => {
    const fetchMock = stubFetch({
      [TOKEN]: () => new Response('a.b.c\n'),
      '/activitylist-service/activities/search/activities': () =>
        Response.json([
          {
            activityId: 42,
            activityName: 'Course à pied',
            startTimeLocal: '2026-12-20 23:30:00',
            duration: 2400.9,
            distance: 8042.3,
            calories: 512.4,
            averageHR: 151.6,
            aerobicTrainingEffect: 3.6,
          },
          { activityId: 43, startTimeLocal: '2026-12-21 08:00:00', duration: 12 },
        ]),
      '/sleep-service/sleep/dailySleepSummariesByDate': () =>
        Response.json([
          { calendarDate: '2026-12-21', sleepTimeSeconds: 27000 },
          { calendarDate: '2026-12-22', sleepTimeSeconds: 25200 },
          { calendarDate: null, sleepTimeSeconds: null },
        ]),
      '/usersummary-service/v2/dailysummaries': () =>
        Response.json({
          data: [
            { calendarDate: null, movement: null, stress: null },
            {
              calendarDate: '2026-12-21',
              movement: { steps: { value: 7409, goal: 11070 } },
              calories: { burnedActive: 392, burnedTotal: 2293 },
              heartRate: { maxValue: 133, minValue: 53, restingValue: 56 },
              stress: { avgLevel: 42 },
              bodyBattery: { maxValue: 63, minValue: 5, latestValue: 5 },
              intensityMinutes: { goal: 150, moderate: 14, vigorous: 10 },
            },
            { calendarDate: '2026-12-20', movement: { steps: { value: 900 } }, stress: { avgLevel: -1 }, jetLag: {} },
            { calendarDate: '2026-12-22', movement: { steps: { value: 40 } } }, // en cours
          ],
        }),
    })

    const { entries } = await garminConnector.sync(context)
    expect(entries).toEqual([
      {
        domain: 'SPORT',
        externalId: 'activity:42',
        date: '2026-12-20',
        metrics: { durationMin: 40, distanceKm: 8.04, calories: 512, averageHr: 152 },
        defaults: { activity: 'Course à pied', intensity: 'high' },
      },
      {
        domain: 'HEALTH',
        externalId: 'day:2026-12-21',
        date: '2026-12-21',
        metrics: {
          steps: 7409,
          caloriesBurned: 2293,
          restingHr: 56,
          maxHr: 133,
          stress: 42,
          bodyBatteryMax: 63,
          bodyBatteryMin: 5,
          intensityMinutes: 34,
          sleepHours: 7.5,
        },
      },
      { domain: 'HEALTH', externalId: 'day:2026-12-20', date: '2026-12-20', metrics: { steps: 900 } },
      { domain: 'HEALTH', externalId: 'day:2026-12-22', date: '2026-12-22', metrics: { sleepHours: 7 } },
    ])
    expectStorable(entries)
    expect(fetchMock.mock.calls[1][1]?.headers).toMatchObject({ Authorization: 'Bearer a.b.c' })
  })

  it('explique une clé expirée sans la citer', async () => {
    stubFetch({ [TOKEN]: () => new Response('key', { status: 401 }) })
    await expect(garminConnector.sync(context)).rejects.toMatchObject({
      statusCode: 422,
      message: expect.not.stringContaining('key'),
    })
  })
})

describe('github', () => {
  const context = { credentials: { token: 't' }, since, now, state: null }
  const repo = (id: number, full_name: string, pushed_at = '2026-12-21T10:00:00Z') => ({ id, full_name, pushed_at })
  const commit = (date: string) => ({ commit: { author: { date } } })

  it('compte les commits par dépôt et par jour de Paris', async () => {
    const fetchMock = stubFetch({
      '/user': () => Response.json({ login: 'moi' }),
      '/user/repos': () =>
        Response.json([repo(9, 'moi/projet'), repo(8, 'moi/vide'), repo(7, 'moi/ancien', '2026-01-01T00:00:00Z')]),
      '/repos/moi/projet/commits': () =>
        Response.json([
          commit('2026-12-21T09:00:00Z'),
          commit('2026-12-20T23:30:00Z'), // 0 h 30 le 21 à Paris
          commit('2026-12-15T09:00:00Z'), // premier jour de la fenêtre, peut-être tronqué
        ]),
      '/repos/moi/vide/commits': () => new Response('{}', { status: 409 }),
    })
    const { entries } = await githubConnector.sync(context)
    expect(entries).toEqual([
      {
        domain: 'PERSONAL_DEVELOPMENT',
        externalId: 'commits:9:2026-12-21',
        date: '2026-12-21',
        metrics: { commits: 2 },
        defaults: { activity: 'moi/projet', category: 'project' },
      },
    ])
    expectStorable(entries)
    expect(fetchMock.mock.calls.some(([url]) => url.includes('ancien'))).toBe(false)
  })

  it('signale un jeton sans accès au contenu', async () => {
    stubFetch({
      '/user': () => Response.json({ login: 'moi' }),
      '/user/repos': () => Response.json([repo(9, 'moi/projet')]),
      '/repos/moi/projet/commits': () => new Response('', { status: 403 }),
    })
    await expect(githubConnector.sync(context)).rejects.toMatchObject({ statusCode: 422 })
  })
})

describe('steam', () => {
  const credentials = { apiKey: 'A'.repeat(32), steamId: '7'.repeat(17) }
  const run = (games: unknown, state: unknown, at = now) => {
    stubFetch({ '/IPlayerService/GetOwnedGames/v1/': () => Response.json({ response: { games } }) })
    return steamConnector.sync({ credentials, since, now: at, state })
  }
  const game = (playtime_forever: number, appid = 10) => ({ appid, name: 'Hades', playtime_forever })

  it('pose une référence, puis compte la différence sans doubler', async () => {
    const first = await run([game(600)], null)
    expect(first.entries).toEqual([])

    const second = await run([game(645)], first.state)
    expect(second.entries).toMatchObject([
      { externalId: 'play:10:2026-12-22', metrics: { durationMin: 45 }, defaults: { activity: 'Hades' } },
    ])
    expectStorable(second.entries)

    // Même curseur rejoué : même total, pas 90.
    expect((await run([game(645)], first.state)).entries).toEqual(second.entries)
    // Nouvelle partie le même jour : total du jour cumulé.
    expect((await run([game(660)], second.state)).entries).toMatchObject([{ metrics: { durationMin: 60 } }])
    // Le lendemain : seul le nouveau temps compte.
    const nextDay = new Date('2026-12-23T12:00:00Z')
    expect((await run([game(675)], second.state, nextDay)).entries).toMatchObject([
      { externalId: 'play:10:2026-12-23', metrics: { durationMin: 30 } },
    ])
  })

  it('ne recompte pas un jeu disparu puis revenu', async () => {
    const first = await run([game(600), game(50, 20)], null)
    const without = await run([game(50, 20)], first.state)
    expect((await run([game(600), game(50, 20)], without.state)).entries).toEqual([])
  })

  it("repart d'une nouvelle référence si le compte change", async () => {
    const first = await run([game(600)], null)
    const other = { ...(first.state as object), steamId: '8'.repeat(17) }
    expect((await run([game(9000)], other)).entries).toEqual([])
  })

  it('signale un profil privé', async () => {
    await expect(run(undefined, null)).rejects.toMatchObject({ statusCode: 422 })
  })

  it('rattache la synchro de nuit à la veille, heure de Paris', () => {
    expect(playDay(new Date('2026-12-22T02:00:00Z'))).toBe('2026-12-21')
    expect(playDay(new Date('2026-07-22T02:00:00Z'))).toBe('2026-07-21')
    expect(playDay(new Date('2026-12-22T23:30:00Z'))).toBe('2026-12-22')
  })
})

describe('linky', () => {
  const PATH = '/api/consommation_quotidienne'
  const token = `h.${Buffer.from(JSON.stringify({ sub: ['12345678901234'] })).toString('base64url')}.s`
  const context = { credentials: { token }, since, now, state: null }
  const readings = () =>
    Response.json({
      grandeur: [
        {
          unite: 'Wh',
          points: [
            { v: '6261', d: '2026-12-20' },
            { v: null, d: '2026-12-21' },
          ],
        },
      ],
    })

  it('convertit les relevés en kWh, sans rappeler le service dans les 6 h', async () => {
    const fetchMock = stubFetch({ [PATH]: readings })
    const { entries, state } = await linkyConnector.sync(context)
    expect(entries).toEqual([
      {
        domain: 'APARTMENT',
        externalId: 'electricity:2026-12-20',
        date: '2026-12-20',
        metrics: { energyKwh: 6.26 },
        defaults: { activity: 'Électricité', category: 'energy' },
      },
    ])
    expectStorable(entries)
    expect(fetchMock.mock.calls[0][0]).toContain('pointId=12345678901234&dateDebut=2026-12-15&dateFin=2026-12-22')

    expect((await linkyConnector.sync({ ...context, state })).entries).toEqual([])
    expect(fetchMock).toHaveBeenCalledTimes(1)
    await linkyConnector.sync({ ...context, state, now: new Date('2026-12-23T07:41:00Z') })
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('distingue jeton illisible, collecte inactive et adresse bloquée', async () => {
    await expect(linkyConnector.verify({ token: 'abc' })).rejects.toThrow('Jeton illisible')
    stubFetch({ [PATH]: () => new Response('{}', { status: 404 }) })
    await expect(linkyConnector.verify({ token })).rejects.toThrow('active la collecte')
    stubFetch({ [PATH]: () => new Response('blocked', { status: 403 }) })
    await expect(linkyConnector.verify({ token })).rejects.toThrow("bloque l'adresse")
  })
})
