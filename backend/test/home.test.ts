import { createHash, createHmac } from 'node:crypto'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { homeConnectConnector } from '../src/integrations/homeConnect'
import { smartLifeConnector } from '../src/integrations/smartLife'
import type { ExternalEntry } from '../src/integrations/types'
import { METRICS_SCHEMAS } from '../src/types/metrics'

afterEach(() => vi.unstubAllGlobals())

function expectStorable(entries: ExternalEntry[]) {
  for (const e of entries) {
    expect(METRICS_SCHEMAS[e.domain].safeParse({ ...e.defaults, ...e.metrics }).error).toBeUndefined()
  }
}

describe('smart life', () => {
  const credentials = { accessId: 'id', accessSecret: 'secret' }
  const now = new Date('2026-12-24T07:41:00Z')
  const context = { credentials, now, since: '2026-12-17', state: null, saveCredentials: async () => {} }
  const log = (code: string, value: string, at: string) => ({ code, value, event_time: Date.parse(at) })

  // Refuse toute signature fausse, comme le fait Tuya.
  function stubTuya(results: Record<string, (url: URL) => unknown>, centralHasDevices = true) {
    const mock = vi.fn(async (input: string, init: RequestInit) => {
      const url = new URL(input)
      const h = init.headers as Record<string, string>
      const query = decodeURIComponent(url.search.replace(/\+/g, ' '))
      const hash = createHash('sha256').update('').digest('hex')
      const text = `id${h.access_token ?? ''}${h.t}GET\n${hash}\n\n${url.pathname}${query}`
      const sign = createHmac('sha256', 'secret').update(text).digest('hex').toUpperCase()
      if (h.sign !== sign) return Response.json({ success: false, code: 1004, msg: 'sign invalid' })
      if (url.pathname === '/v1.0/token') return Response.json({ success: true, result: { access_token: 'tok' } })
      if (!centralHasDevices && url.host === 'openapi.tuyaeu.com') {
        return Response.json({ success: false, code: 1106, msg: 'permission deny' })
      }
      const result = results[url.pathname]?.(url)
      return result ? Response.json({ success: true, result }) : Response.json({ success: false, code: 28841002 })
    })
    vi.stubGlobal('fetch', mock)
    return mock
  }

  const devices = () => ({
    devices: [
      { id: 'lamp', name: 'Lampe', status: [{ code: 'switch_led' }] },
      { id: 't1', name: 'Salon', status: [{ code: 'va_temperature' }, { code: 'va_humidity' }] },
    ],
  })
  const specification = () => ({
    status: [
      { code: 'va_temperature', values: '{"unit":"℃","min":-200,"max":600,"scale":1,"step":1}' },
      { code: 'va_humidity', values: '{"unit":"%","min":0,"max":100,"scale":0,"step":1}' },
    ],
  })
  const routes = {
    '/v1.0/iot-01/associated-users/devices': devices,
    '/v1.0/iot-03/devices/t1/specification': specification,
    '/v2.0/cloud/thing/t1/report-logs': (url: URL) =>
      url.searchParams.get('last_row_key')
        ? { has_more: false, logs: [log('va_temperature', '190', '2026-12-22T23:30:00Z')] }
        : {
            has_more: true,
            last_row_key: 'a b',
            logs: [
              log('va_temperature', '999', '2026-12-24T06:00:00Z'), // journée en cours
              log('va_temperature', '215', '2026-12-23T12:00:00Z'),
              log('va_humidity', '48', '2026-12-23T12:00:00Z'),
              log('va_temperature', '100', '2026-12-17T08:00:00Z'), // premier jour tronqué
            ],
          },
  }

  it('fait la moyenne des journées finies, à l’heure de Paris', async () => {
    stubTuya(routes)
    const { entries, state } = await smartLifeConnector.sync(context)
    expect(entries).toEqual([
      {
        domain: 'APARTMENT',
        externalId: 'climate:t1:2026-12-23',
        date: '2026-12-23',
        // 23 h 30 UTC le 22 = 0 h 30 le 23 à Paris.
        metrics: { temperatureC: 20.3, temperatureMin: 19, temperatureMax: 21.5, humidityPct: 48 },
        defaults: { activity: 'Salon', category: 'climate' },
      },
    ])
    expectStorable(entries)
    expect(state).toEqual({ doneUntil: '2026-12-23' })
  })

  it('ne relit pas une journée déjà enregistrée', async () => {
    const mock = stubTuya(routes)
    expect(await smartLifeConnector.sync({ ...context, state: { doneUntil: '2026-12-23' } })).toEqual({ entries: [] })
    expect(mock.mock.calls.some(([url]) => url.includes('report-logs'))).toBe(false)
  })

  it('essaie l’autre centre de données européen', async () => {
    stubTuya(routes, false)
    expect(await smartLifeConnector.verify(credentials)).toBe('Salon')
  })

  it('explique une clé fausse, un essai expiré et un compte sans thermomètre', async () => {
    stubTuya(routes)
    await expect(smartLifeConnector.verify({ ...credentials, accessSecret: 'faux' })).rejects.toThrow('Access Secret')
    stubTuya({})
    await expect(smartLifeConnector.verify(credentials)).rejects.toThrow('a expiré')
    stubTuya({ '/v1.0/iot-01/associated-users/devices': () => ({ devices: [] }) })
    await expect(smartLifeConnector.verify(credentials)).rejects.toThrow('Aucun thermomètre')
  })
})

describe('home connect', () => {
  const app = { clientId: 'cid', clientSecret: 'cs' }
  const start = Date.parse('2026-12-23T20:00:00Z')
  const tokens = { ...app, accessToken: 'at', refreshToken: 'rt', expiresAt: start + 90_000_000 }
  const at = (minutes: number) => new Date(start + minutes * 60_000)

  interface Machine {
    operation?: string // absent : hors ligne
    elapsed?: number
    remaining?: number
  }

  function stubMachine(machine: Machine) {
    const mock = vi.fn(async (input: string, _init?: RequestInit) => {
      const { pathname } = new URL(input)
      if (pathname === '/security/oauth/token') {
        return Response.json({ access_token: 'at2', refresh_token: 'rt2', expires_in: 86400 })
      }
      if (pathname === '/api/homeappliances') {
        const washer = { haId: 'W', name: 'Four', type: 'Oven', connected: true }
        const dish = { haId: 'D', name: 'Lave-vaisselle', type: 'Dishwasher', connected: machine.operation !== undefined }
        return Response.json({ data: { homeappliances: [washer, dish] } })
      }
      if (pathname.endsWith('OperationState')) {
        return Response.json({ data: { value: `BSH.Common.EnumType.OperationState.${machine.operation}` } })
      }
      if (pathname.endsWith('/programs/active') && machine.remaining !== undefined) {
        const option = (key: string, value: unknown) => ({ key: `BSH.Common.Option.${key}`, value })
        return Response.json({
          data: {
            key: 'Dishcare.Dishwasher.Program.Eco50',
            options: [
              option('ElapsedProgramTime', (machine.elapsed ?? 0) * 60),
              option('RemainingProgramTime', machine.remaining * 60),
            ],
          },
        })
      }
      return Response.json({ error: { key: 'SDK.Error.NoProgramActive' } }, { status: 404 })
    })
    vi.stubGlobal('fetch', mock)
    return mock
  }

  // Rejoue une suite de lectures et rend tous les cycles trouvés.
  async function replay(steps: [number, Machine][]) {
    let state: unknown = null
    const entries: ExternalEntry[] = []
    for (const [minute, machine] of steps) {
      stubMachine(machine)
      const out = await homeConnectConnector.sync({
        credentials: tokens,
        now: at(minute),
        since: '',
        state: JSON.parse(JSON.stringify(state)),
        saveCredentials: async () => {},
      })
      entries.push(...out.entries)
      state = out.state
    }
    expectStorable(entries)
    return entries
  }

  it('compte un cycle une seule fois, avec sa durée', async () => {
    const entries = await replay([
      [0, { operation: 'Inactive' }],
      [30, { operation: 'Run', elapsed: 10, remaining: 200 }],
      [60, { operation: 'Run', elapsed: 40, remaining: 170 }],
      [240, { operation: 'Finished' }],
      [270, { operation: 'Finished' }],
      [300, {}],
      [330, { operation: 'Finished' }],
      [360, { operation: 'Ready' }],
    ])
    expect(entries).toEqual([
      {
        domain: 'APARTMENT',
        externalId: 'cycle:D:2026-12-23T20:20',
        date: '2026-12-23',
        metrics: { cycles: 1, cycleMin: 210 },
        defaults: { activity: 'Lave-vaisselle (Eco 50)', category: 'cleaning' },
      },
    ])
  })

  it('compte un cycle terminé quand l’appareil s’est éteint', async () => {
    expect(await replay([[0, { operation: 'Run', remaining: 60 }], [90, {}], [120, {}]])).toHaveLength(1)
  })

  it('attend la suite après une coupure en plein cycle', async () => {
    expect(
      await replay([[0, { operation: 'Run', remaining: 180 }], [30, {}], [60, { operation: 'Run', elapsed: 60, remaining: 120 }], [180, { operation: 'Finished' }]]),
    ).toHaveLength(1)
  })

  it('ignore un cycle annulé et compte un cycle passé entre deux lectures', async () => {
    expect(await replay([[0, { operation: 'Run', remaining: 180 }], [30, { operation: 'Ready' }]])).toEqual([])
    const [quick, ...others] = await replay([[0, { operation: 'Ready' }], [30, { operation: 'Finished' }], [60, { operation: 'Finished' }]])
    expect(others).toEqual([])
    expect(quick.metrics).toEqual({ cycles: 1 })
  })

  it('distingue deux cycles enchaînés', async () => {
    expect(
      await replay([[0, { operation: 'Run', remaining: 20 }], [30, { operation: 'Run', elapsed: 5, remaining: 40 }], [90, { operation: 'Finished' }]]),
    ).toHaveLength(2)
  })

  it('enregistre les jetons renouvelés avant de lire', async () => {
    const mock = stubMachine({ operation: 'Ready' })
    const saveCredentials = vi.fn(async () => {})
    await homeConnectConnector.sync({ credentials: { ...tokens, expiresAt: start }, now: at(0), since: '', state: null, saveCredentials })
    expect(saveCredentials).toHaveBeenCalledWith(expect.objectContaining({ accessToken: 'at2', refreshToken: 'rt2' }))
    expect(mock.mock.calls[1][1]?.headers).toMatchObject({ Authorization: 'Bearer at2' })
  })

  it('demande une autorisation en lecture seule et explique une attente', async () => {
    const mock = vi.fn(async (_url: string, _init?: RequestInit) =>
      Response.json({ device_code: 'dc', user_code: 'AB12', verification_uri: 'https://verify.test', expires_in: 300 }),
    )
    vi.stubGlobal('fetch', mock)
    expect(await homeConnectConnector.authorize?.(app)).toMatchObject({ deviceCode: 'dc', verificationUrl: 'https://verify.test' })
    expect(String(mock.mock.calls[0][1]?.body)).toBe('client_id=cid&scope=IdentifyAppliance+Dishwasher-Monitor')
    vi.stubGlobal('fetch', async () => Response.json({ error: 'authorization_pending' }, { status: 400 }))
    await expect(homeConnectConnector.exchange?.({ ...app, deviceCode: 'dc' })).rejects.toThrow('pas encore accordé')
  })
})
