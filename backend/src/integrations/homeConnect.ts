// backend/src/integrations/homeConnect.ts
//
// Lave-vaisselle Siemens et Bosch, par l'API ouverte aux particuliers au titre
// du Data Act : https://developer.home-connect.com/eu_data_act
// L'API décrit l'état présent, sans historique : une lecture toutes les
// 30 minutes repère les cycles. Seule la consultation est demandée.
import { z } from 'zod'
import { appError } from '../lib/errors'
import { externalFetch, unexpectedResponse } from './http'
import type { Connector, DeviceAuthorization, ExternalEntry } from './types'

const SOURCE = 'Home Connect'
const BASE_URL = 'https://api.home-connect.com'
const SCOPE = 'IdentifyAppliance Dishwasher-Monitor'
const HOUR_MS = 3_600_000
// Un programme quitté plus tôt que prévu de cette marge a été annulé.
const EARLY_MS = 20 * 60_000

const AppSchema = z.object({
  clientId: z.string().trim().min(1).max(200),
  clientSecret: z.string().trim().min(1).max(200),
})
const PendingSchema = AppSchema.extend({ deviceCode: z.string().min(1).max(2000) }).strict()
const AuthorizedSchema = AppSchema.extend({
  accessToken: z.string().min(1),
  refreshToken: z.string().min(1),
  expiresAt: z.number(),
}).strict()
const CredentialsSchema = z.union([AuthorizedSchema, PendingSchema])
type Credentials = z.infer<typeof CredentialsSchema>
type Authorized = z.infer<typeof AuthorizedSchema>

const DeviceSchema = z.object({
  device_code: z.string(),
  user_code: z.string(),
  verification_uri: z.string().url(),
  verification_uri_complete: z.string().url().optional(),
  expires_in: z.number(),
})
const TokenSchema = z.object({ access_token: z.string(), refresh_token: z.string(), expires_in: z.number() })
const OAuthErrorSchema = z.object({ error: z.string() })

const AppliancesSchema = z.object({
  data: z.object({
    homeappliances: z.array(
      z.object({ haId: z.string(), name: z.string(), type: z.string(), connected: z.boolean() }),
    ),
  }),
})
const StatusSchema = z.object({ data: z.object({ value: z.string() }) })
const ProgramSchema = z.object({
  data: z.object({
    key: z.string(),
    options: z.array(z.object({ key: z.string(), value: z.unknown() })).nullish(),
  }),
})

const CycleSchema = z.object({
  startedAt: z.number(),
  endsAt: z.number().nullable(), // fin annoncée par l'appareil
  program: z.string().nullable(),
})
type Cycle = z.infer<typeof CycleSchema>
const StateSchema = z.object({
  running: z.record(CycleSchema),
  // Appareils encore sur « Terminé », dont le cycle est déjà compté.
  finished: z.array(z.string()),
})

const parisDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' })

function oauth(path: string, params: Record<string, string>): Promise<Response> {
  return externalFetch(`${BASE_URL}/security/oauth/${path}`, {
    source: SOURCE,
    method: 'POST',
    acceptStatus: [400, 401, 403],
    body: new URLSearchParams(params),
  })
}

const OAUTH_FAILURES: Record<string, string> = {
  authorization_pending: "L'accès n'est pas encore accordé : valide la page Home Connect, puis réessaie",
  slow_down: 'Home Connect demande de patienter quelques secondes avant de réessayer',
  access_denied: "L'accès a été refusé sur la page Home Connect",
  expired_token: 'Le code a expiré : recommence la connexion',
  invalid_grant: "L'accès Home Connect a expiré : reconnecte l'application",
}
const REJECTED_APP =
  "Home Connect refuse cette application : vérifie ses deux clés, le type « Device Flow », et attends 15 minutes après l'avoir créée"

async function readOAuth<T>(res: Response, schema: z.ZodType<T>): Promise<T> {
  const body: unknown = await res.json().catch(() => null)
  if (!res.ok) {
    throw appError(OAUTH_FAILURES[OAuthErrorSchema.safeParse(body).data?.error ?? ''] ?? REJECTED_APP, 422)
  }
  const parsed = schema.safeParse(body)
  if (!parsed.success) throw unexpectedResponse(SOURCE)
  return parsed.data
}

async function requestTokens(
  { clientId, clientSecret }: z.infer<typeof AppSchema>,
  grant: Record<string, string>,
): Promise<Authorized> {
  const res = await oauth('token', { client_id: clientId, client_secret: clientSecret, ...grant })
  const tokens = await readOAuth(res, TokenSchema)
  return {
    clientId,
    clientSecret,
    accessToken: tokens.access_token,
    refreshToken: tokens.refresh_token,
    expiresAt: Date.now() + tokens.expires_in * 1000,
  }
}

// null : l'appareil est hors ligne, ou aucun programme n'est en cours.
async function get<T>(accessToken: string, path: string, schema: z.ZodType<T>): Promise<T | null> {
  const res = await externalFetch(`${BASE_URL}/api/homeappliances${path}`, {
    source: SOURCE,
    acceptStatus: [404, 409],
    headers: { Authorization: `Bearer ${accessToken}`, Accept: 'application/vnd.bsh.sdk.v1+json' },
  })
  if (!res.ok) {
    await res.body?.cancel()
    return null
  }
  const parsed = schema.safeParse(await res.json().catch(() => null))
  if (!parsed.success) throw unexpectedResponse(SOURCE)
  return parsed.data
}

async function dishwashers(accessToken: string) {
  const list = await get(accessToken, '', AppliancesSchema)
  return (list?.data.homeappliances ?? []).filter((a) => a.type === 'Dishwasher')
}

// « Dishcare.Dishwasher.Program.Eco50 » → « Eco 50 »
function programName(key: string): string {
  return (key.split('.').pop() ?? '').replace(/(\p{Ll})(\p{Lu}|\d)/gu, '$1 $2')
}

function toEntry(haId: string, cycle: Cycle, end: number): ExternalEntry {
  const minutes = Math.round((end - cycle.startedAt) / 60_000)
  return {
    domain: 'APARTMENT',
    externalId: `cycle:${haId}:${new Date(cycle.startedAt).toISOString().slice(0, 16)}`,
    date: parisDay.format(new Date(cycle.startedAt)),
    metrics: { cycles: 1, ...(minutes > 0 && minutes <= 1440 && { cycleMin: minutes }) },
    defaults: {
      activity: `Lave-vaisselle${cycle.program ? ` (${cycle.program})` : ''}`.slice(0, 200),
      category: 'cleaning',
    },
  }
}

export const homeConnectConnector: Connector<Credentials> = {
  credentialsSchema: CredentialsSchema,

  async authorize(raw): Promise<DeviceAuthorization> {
    const app = AppSchema.safeParse(raw)
    if (!app.success) throw appError('Renseigne le Client ID et le Client Secret', 422)
    const res = await oauth('device_authorization', { client_id: app.data.clientId, scope: SCOPE })
    const device = await readOAuth(res, DeviceSchema)
    return {
      deviceCode: device.device_code,
      userCode: device.user_code,
      verificationUrl: device.verification_uri_complete ?? device.verification_uri,
      expiresInSeconds: device.expires_in,
    }
  },

  async exchange(credentials) {
    if (!('deviceCode' in credentials)) return credentials
    return requestTokens(credentials, { grant_type: 'device_code', device_code: credentials.deviceCode })
  },

  async verify(credentials) {
    if (!('accessToken' in credentials)) throw appError("L'accès Home Connect n'est pas encore accordé", 422)
    const found = await dishwashers(credentials.accessToken)
    if (found.length === 0) throw appError('Aucun lave-vaisselle dans ce compte Home Connect', 422)
    return found.map((a) => a.name).join(', ').slice(0, 200)
  },

  async sync({ credentials, now, state, saveCredentials }) {
    if (!('accessToken' in credentials)) throw appError("Reconnecte l'application Home Connect", 422)
    let current = credentials
    if (current.expiresAt - now.getTime() < HOUR_MS) {
      current = await requestTokens(current, { grant_type: 'refresh_token', refresh_token: current.refreshToken })
      // Tout de suite : l'ancien jeton de renouvellement peut déjà être invalide.
      await saveCredentials(current)
    }

    const time = now.getTime()
    const previous = StateSchema.safeParse(state).data ?? { running: {}, finished: [] }
    const running: Record<string, Cycle> = { ...previous.running }
    const finished = new Set(previous.finished)
    const entries: ExternalEntry[] = []

    for (const { haId, connected } of await dishwashers(current.accessToken)) {
      const path = `/${encodeURIComponent(haId)}`
      const status = connected
        ? await get(current.accessToken, `${path}/status/BSH.Common.Status.OperationState`, StatusSchema)
        : null
      const operation = status?.data.value.split('.').pop()
      const cycle = running[haId]

      if (operation === 'Run' || operation === 'Pause' || operation === 'ActionRequired') {
        finished.delete(haId)
        const active = await get(current.accessToken, `${path}/programs/active`, ProgramSchema)
        const seconds = (name: string): number | null => {
          const value = active?.data.options?.find((o) => o.key === `BSH.Common.Option.${name}`)?.value
          return typeof value === 'number' ? value : null
        }
        const elapsed = seconds('ElapsedProgramTime')
        const remaining = seconds('RemainingProgramTime')
        const startedAt = time - (elapsed ?? 0) * 1000
        // Un cycle lancé après la fin annoncée du précédent en est un autre.
        const isNew = !cycle || (cycle.endsAt !== null && elapsed !== null && startedAt >= cycle.endsAt)
        if (cycle && isNew) entries.push(toEntry(haId, cycle, cycle.endsAt ?? time))
        running[haId] = {
          startedAt: isNew ? startedAt : cycle.startedAt,
          endsAt: remaining === null ? (isNew ? null : cycle.endsAt) : time + remaining * 1000,
          program: active ? programName(active.data.key) : isNew ? null : cycle.program,
        }
        continue
      }

      if (cycle) {
        const over = cycle.endsAt === null || time >= cycle.endsAt - EARLY_MS
        // Hors ligne en plein cycle : coupure du Wi-Fi, on attend la suite.
        if (operation === undefined && !over) continue
        if (operation === 'Finished' || over) {
          entries.push(toEntry(haId, cycle, Math.min(cycle.endsAt ?? time, time)))
        }
        delete running[haId]
        if (operation === 'Finished') finished.add(haId)
      } else if (operation === 'Finished' && !finished.has(haId)) {
        // Cycle court, passé entre deux lectures : durée inconnue.
        entries.push(toEntry(haId, { startedAt: time, endsAt: null, program: null }, time))
        finished.add(haId)
      }
      if (operation !== undefined && operation !== 'Finished') finished.delete(haId)
    }
    return { entries, state: { running, finished: [...finished] } }
  },
}
