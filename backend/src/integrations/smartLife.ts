// backend/src/integrations/smartLife.ts
//
// Smart Life passe par le cloud de Tuya : un projet développeur gratuit, relié
// au compte de l'app. Le journal de l'appareil ne remonte qu'à quelques jours :
// chaque synchro écrit la moyenne et les extrêmes des journées terminées.
// L'essai gratuit d'IoT Core expire et se prolonge à la main sur le site.
import { createHash, createHmac } from 'node:crypto'
import { z } from 'zod'
import { appError } from '../lib/errors'
import { externalFetch, unexpectedResponse } from './http'
import type { Connector, ExternalEntry } from './types'

const SOURCE = 'Smart Life'
const DAY_MS = 86_400_000
const LOG_DAYS = 7
const LOG_PAGE_SIZE = 100
// Borne le nombre de sous-requêtes du Worker.
const MAX_LOG_PAGES = 12
const MAX_DEVICES = 3

// Selon les modèles, la même mesure porte l'un de ces codes.
const TEMPERATURE_CODES = ['va_temperature', 'temp_current', 'temp_indoor']
const HUMIDITY_CODES = ['va_humidity', 'humidity_value', 'humidity_indoor', 'humidity_current']

const HOSTS = {
  eu: 'https://openapi.tuyaeu.com',
  'eu-w': 'https://openapi-weaz.tuyaeu.com',
} as const

const CredentialsSchema = z
  .object({
    accessId: z.string().trim().min(1).max(200),
    accessSecret: z.string().trim().min(1).max(200),
  })
  .strict()
type Credentials = z.infer<typeof CredentialsSchema>

const EnvelopeSchema = z.object({ success: z.boolean(), code: z.number().optional(), result: z.unknown() })
const TokenSchema = z.object({ access_token: z.string().min(1) })
const DevicesSchema = z.object({
  devices: z
    .array(
      z.object({
        id: z.string(),
        name: z.string().nullish(),
        status: z.array(z.object({ code: z.string() })).nullish(),
      }),
    )
    .nullish(),
})
const SpecificationSchema = z.object({
  status: z.array(z.object({ code: z.string(), values: z.string() })).nullish(),
})
const ScaleSchema = z.object({ scale: z.number().int().min(0).max(6).optional(), unit: z.string().optional() })
const LogsSchema = z.object({
  has_more: z.boolean().optional(),
  last_row_key: z.string().nullish(),
  logs: z.array(z.object({ code: z.string(), value: z.string(), event_time: z.number() })).nullish(),
})
const StateSchema = z.object({ doneUntil: z.string().date() })

interface Session {
  credentials: Credentials
  host: string
  token: string
}

interface Thermometer {
  id: string
  name: string
  temperature: string
  humidity: string | undefined
}

const FAILURES: Record<number, string> = {
  1004: "Tuya refuse la clé : vérifie l'Access ID et l'Access Secret",
  1106: "Aucun accès à ces appareils : relie ton compte Smart Life au projet Tuya et vérifie son centre de données",
  28841002: "L'essai gratuit IoT Core a expiré : prolonge-le dans Cloud > Cloud Services, sur platform.tuya.com",
  28841105: "Le projet Tuya n'a pas accès à IoT Core : active ce service dans l'onglet Service API",
}

// https://developer.tuya.com/en/docs/iot/singnature : la requête est signée
// avant l'encodage de l'URL, paramètres triés.
async function call<T>(
  { credentials, host, token = '' }: Omit<Session, 'token'> & { token?: string },
  path: string,
  params: Record<string, string>,
  schema: z.ZodType<T>,
): Promise<T> {
  const sorted = Object.entries(params).sort(([a], [b]) => (a < b ? -1 : 1))
  const query = sorted.length > 0 ? `?${sorted.map(([key, value]) => `${key}=${value}`).join('&')}` : ''
  const t = String(Date.now())
  const emptyBody = createHash('sha256').update('').digest('hex')
  const sign = createHmac('sha256', credentials.accessSecret)
    .update(`${credentials.accessId}${token}${t}GET\n${emptyBody}\n\n${path}${query}`)
    .digest('hex')
    .toUpperCase()

  const res = await externalFetch(`${host}${path}${sorted.length > 0 ? `?${new URLSearchParams(sorted)}` : ''}`, {
    source: SOURCE,
    headers: {
      client_id: credentials.accessId,
      sign,
      t,
      sign_method: 'HMAC-SHA256',
      ...(token && { access_token: token }),
    },
  })
  // Une erreur arrive aussi avec un statut 200.
  const envelope = EnvelopeSchema.safeParse(await res.json().catch(() => null))
  if (!envelope.success) throw unexpectedResponse(SOURCE)
  const { success, code, result } = envelope.data
  if (!success) {
    throw appError(FAILURES[code ?? 0] ?? `Tuya refuse la demande (code ${code ?? 'inconnu'})`, 422)
  }
  const parsed = schema.safeParse(result)
  if (!parsed.success) throw unexpectedResponse(SOURCE)
  return parsed.data
}

async function thermometers(session: Session): Promise<Thermometer[]> {
  const { devices } = await call(session, '/v1.0/iot-01/associated-users/devices', { size: '50' }, DevicesSchema)
  const found: Thermometer[] = []
  for (const { id, name, status } of devices ?? []) {
    const has = (code: string) => status?.some((s) => s.code === code)
    const temperature = TEMPERATURE_CODES.find(has)
    if (temperature) {
      found.push({ id, name: name?.trim() || 'Thermomètre', temperature, humidity: HUMIDITY_CODES.find(has) })
    }
  }
  return found
}

// Un compte européen est dans l'un des deux centres de données : celui où le
// projet voit un thermomètre est le bon.
async function open(credentials: Credentials): Promise<{ session: Session; devices: Thermometer[] }> {
  let failure: unknown
  let reachable = false
  for (const host of Object.values(HOSTS)) {
    try {
      const { access_token: token } = await call({ credentials, host }, '/v1.0/token', { grant_type: '1' }, TokenSchema)
      const session = { credentials, host, token }
      const devices = await thermometers(session)
      if (devices.length > 0) return { session, devices }
      reachable = true
    } catch (err) {
      failure ??= err
    }
  }
  if (failure && !reachable) throw failure
  throw appError("Aucun thermomètre trouvé : relie ton compte Smart Life au projet Tuya, dans l'onglet Devices", 422)
}

// Les valeurs sont entières : 215 avec une échelle de 1 vaut 21,5.
async function scales(session: Session, device: Thermometer): Promise<Map<string, (raw: string) => number>> {
  const { status } = await call(session, `/v1.0/iot-03/devices/${device.id}/specification`, {}, SpecificationSchema)
  const convert = new Map<string, (raw: string) => number>()
  for (const { code, values } of status ?? []) {
    let json: unknown = null
    try {
      json = JSON.parse(values)
    } catch {
      continue
    }
    const { scale = 0, unit = '' } = ScaleSchema.safeParse(json).data ?? {}
    const fahrenheit = TEMPERATURE_CODES.includes(code) && /F|℉/.test(unit)
    convert.set(code, (raw) => {
      const value = Number(raw) / 10 ** scale
      return fahrenheit ? ((value - 32) * 5) / 9 : value
    })
  }
  return convert
}

const parisDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' })
const round = (value: number) => Math.round(value * 10) / 10
const mean = (values: number[]) => values.reduce((sum, v) => sum + v, 0) / values.length

export const smartLifeConnector: Connector<Credentials> = {
  credentialsSchema: CredentialsSchema,

  async verify(credentials) {
    const { devices } = await open(credentials)
    return devices.map((d) => d.name).join(', ').slice(0, 200)
  },

  async sync({ credentials, now, state }) {
    const { session, devices } = await open(credentials)
    const today = parisDay.format(now)
    const yesterday = parisDay.format(new Date(now.getTime() - DAY_MS))
    const oldest = now.getTime() - LOG_DAYS * DAY_MS
    // Premier jour du journal tronqué : écarté, comme la journée en cours.
    const known = StateSchema.safeParse(state).data?.doneUntil ?? ''
    const start = known ? Math.max(oldest, Date.parse(`${known}T12:00:00Z`)) : oldest
    const after = [known, parisDay.format(new Date(oldest))].sort()[1]
    if (after >= yesterday) return { entries: [] }

    const entries: ExternalEntry[] = []
    for (const device of devices.slice(0, MAX_DEVICES)) {
      const convert = await scales(session, device)
      const days = new Map<string, { temperature: number[]; humidity: number[] }>()
      let rowKey = ''
      for (let page = 0; page < MAX_LOG_PAGES; page += 1) {
        const { logs, has_more, last_row_key } = await call(
          session,
          `/v2.0/cloud/thing/${device.id}/report-logs`,
          {
            codes: [device.temperature, device.humidity].filter(Boolean).join(','),
            start_time: String(start),
            end_time: String(now.getTime()),
            size: String(LOG_PAGE_SIZE),
            ...(rowKey && { last_row_key: rowKey }),
          },
          LogsSchema,
        )
        for (const { code, value, event_time } of logs ?? []) {
          const date = parisDay.format(new Date(event_time))
          const measure = convert.get(code)?.(value) ?? NaN
          if (date <= after || date >= today || !Number.isFinite(measure)) continue
          const day = days.get(date) ?? { temperature: [], humidity: [] }
          day[code === device.temperature ? 'temperature' : 'humidity'].push(measure)
          days.set(date, day)
        }
        if (!has_more || !last_row_key) break
        rowKey = last_row_key
      }

      for (const [date, { temperature, humidity }] of days) {
        if (temperature.length === 0) continue
        entries.push({
          domain: 'APARTMENT',
          externalId: `climate:${device.id}:${date}`,
          date,
          metrics: {
            temperatureC: round(mean(temperature)),
            temperatureMin: round(Math.min(...temperature)),
            temperatureMax: round(Math.max(...temperature)),
            ...(humidity.length > 0 && { humidityPct: Math.round(mean(humidity)) }),
          },
          defaults: { activity: device.name.slice(0, 200), category: 'climate' },
        })
      }
    }
    return { entries, state: { doneUntil: yesterday } }
  },
}
