// backend/src/integrations/garmin.ts
//
// API personnelle de Garmin Connect (octobre 2026) : une clé créée par
// l'utilisateur s'échange contre un jeton de 24 h, sans refresh token.
// https://developer.garmin.com/gc-developer-program/personal/personal-api/
// Les champs lus viennent de la spécification OpenAPI publiée par Garmin.
import { z } from 'zod'
import { externalFetch, unexpectedResponse } from './http'
import type { Connector, ExternalEntry } from './types'

const SOURCE = 'Garmin'
const BASE_URL = 'https://personal.connectapi.garmin.com'
const PAGE_SIZE = 100
const MAX_PAGES = 5

const CredentialsSchema = z.object({ apiKey: z.string().trim().min(1).max(4000) }).strict()
type Credentials = z.infer<typeof CredentialsSchema>

const ActivitySchema = z.object({
  activityId: z.number(),
  activityName: z.string().nullish(),
  startTimeLocal: z.string().regex(/^\d{4}-\d{2}-\d{2}/),
  activityType: z.object({ typeKey: z.string().nullish() }).nullish(),
  duration: z.number().nullish(), // secondes
  distance: z.number().nullish(), // mètres
  calories: z.number().nullish(),
  averageHR: z.number().nullish(),
  aerobicTrainingEffect: z.number().nullish(), // 0 à 5
})
type Activity = z.infer<typeof ActivitySchema>

// Un jour sans mesure revient avec tous ses champs à null, date comprise.
const SleepSchema = z.object({
  calendarDate: z.string().date().nullish(),
  sleepTimeSeconds: z.number().nullish(),
})

// Négatif ou absent = non mesuré (montre retirée, capteur coupé).
const measure = z
  .number()
  .nullish()
  .transform((value) => (typeof value === 'number' && value >= 0 ? value : undefined))

const DailySummariesSchema = z.object({
  data: z
    .array(
      z.object({
        calendarDate: z.string().date().nullish(),
        movement: z.object({ steps: z.object({ value: measure }).nullish() }).nullish(),
        calories: z.object({ burnedTotal: measure }).nullish(),
        heartRate: z.object({ restingValue: measure, maxValue: measure }).nullish(),
        stress: z.object({ avgLevel: measure }).nullish(),
        bodyBattery: z.object({ maxValue: measure, minValue: measure }).nullish(),
        intensityMinutes: z.object({ moderate: measure, vigorous: measure }).nullish(),
      }),
    )
    .nullish(),
})
type DailySummary = NonNullable<z.infer<typeof DailySummariesSchema>['data']>[number]

async function requestToken(apiKey: string): Promise<string> {
  const res = await externalFetch(
    `${BASE_URL}/personalapitoken-service/personal-api/personal-api-key/token`,
    { source: SOURCE, method: 'POST', headers: { Authorization: `ApiKey ${apiKey}` } },
  )
  // Le corps est le JWT brut, pas un objet JSON.
  const token = (await res.text()).trim()
  if (token.split('.').length !== 3) throw unexpectedResponse(SOURCE)
  return token
}

async function get<T>(
  token: string,
  path: string,
  params: Record<string, string>,
  schema: z.ZodType<T, z.ZodTypeDef, unknown>,
  empty: unknown = [], // réponse 204
): Promise<T> {
  const res = await externalFetch(`${BASE_URL}${path}?${new URLSearchParams(params)}`, {
    source: SOURCE,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  })
  const parsed = schema.safeParse(res.status === 204 ? empty : await res.json().catch(() => null))
  if (!parsed.success) throw unexpectedResponse(SOURCE)
  return parsed.data
}

async function listActivities(token: string, startDate: string, endDate: string): Promise<Activity[]> {
  const activities: Activity[] = []
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const batch = await get(
      token,
      '/activitylist-service/activities/search/activities',
      {
        startDate,
        endDate,
        start: String(page * PAGE_SIZE),
        limit: String(PAGE_SIZE),
        // Un triathlon compte une fois, pas une fois par segment.
        excludeChildren: 'true',
      },
      z.array(ActivitySchema),
    )
    activities.push(...batch)
    if (batch.length < PAGE_SIZE) break
  }
  return activities
}

// Effet d'entraînement aérobie : < 2 entretien léger, 3,5 et plus sollicitation forte.
function intensityOf(effect: number | null | undefined): 'low' | 'medium' | 'high' {
  if (effect === null || effect === undefined) return 'medium'
  if (effect < 2) return 'low'
  return effect < 3.5 ? 'medium' : 'high'
}

function toSportEntry(activity: Activity): ExternalEntry | null {
  const minutes = Math.round((activity.duration ?? 0) / 60)
  if (minutes < 1) return null // enregistrement lancé par erreur
  const { distance, calories, averageHR } = activity
  return {
    domain: 'SPORT',
    externalId: `activity:${activity.activityId}`,
    date: activity.startTimeLocal.slice(0, 10),
    metrics: {
      durationMin: Math.min(minutes, 1440),
      ...(distance ? { distanceKm: Math.round(distance / 10) / 100 } : {}),
      ...(calories ? { calories: Math.round(calories) } : {}),
      ...(averageHR ? { averageHr: Math.round(averageHR) } : {}),
    },
    defaults: {
      activity: (activity.activityName?.trim() || activity.activityType?.typeKey || 'Activité').slice(0, 200),
      intensity: intensityOf(activity.aerobicTrainingEffect),
    },
  }
}

function toDayMetrics(summary: DailySummary): Record<string, number> {
  const { movement, calories, heartRate, stress, bodyBattery, intensityMinutes } = summary
  const { moderate, vigorous } = intensityMinutes ?? {}
  const values = {
    steps: movement?.steps?.value,
    caloriesBurned: calories?.burnedTotal,
    restingHr: heartRate?.restingValue,
    maxHr: heartRate?.maxValue,
    stress: stress?.avgLevel,
    bodyBatteryMax: bodyBattery?.maxValue,
    bodyBatteryMin: bodyBattery?.minValue,
    // Comme dans Garmin Connect : une minute soutenue en vaut deux.
    intensityMinutes:
      moderate === undefined && vigorous === undefined ? undefined : (moderate ?? 0) + 2 * (vigorous ?? 0),
  }
  return Object.fromEntries(
    Object.entries(values).flatMap(([key, value]) => (value === undefined ? [] : [[key, Math.round(value)]])),
  )
}

const parisDay = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Paris' })

export const garminConnector: Connector<Credentials> = {
  credentialsSchema: CredentialsSchema,

  async verify({ apiKey }) {
    await requestToken(apiKey)
    return 'Garmin Connect'
  },

  async sync({ credentials, since, now }) {
    const token = await requestToken(credentials.apiKey)
    // Demain en UTC : couvre le jour local, quel que soit le fuseau.
    const until = new Date(now.getTime() + 86_400_000).toISOString().slice(0, 10)
    const [activities, nights, summaries] = await Promise.all([
      listActivities(token, since, until),
      get(
        token,
        '/sleep-service/sleep/dailySleepSummariesByDate',
        // 31 jours au plus par appel : la fenêtre de synchro reste en dessous.
        { startDate: since, endDate: now.toISOString().slice(0, 10) },
        z.array(SleepSchema),
      ),
      get(
        token,
        '/usersummary-service/v2/dailysummaries',
        { startDate: since, endDate: now.toISOString().slice(0, 10) },
        DailySummariesSchema,
        { data: [] },
      ),
    ])

    const entries = activities.map(toSportEntry).filter((e): e is ExternalEntry => e !== null)
    // Une seule entrée Santé par jour, nuit comprise (jour du réveil).
    const days = new Map<string, Record<string, number>>()
    const today = parisDay.format(now)
    for (const summary of summaries.data ?? []) {
      // Journée en cours écartée : au moment du cron, elle n'aurait que quelques pas.
      if (!summary.calendarDate || summary.calendarDate >= today) continue
      days.set(summary.calendarDate, toDayMetrics(summary))
    }
    for (const { calendarDate, sleepTimeSeconds } of nights) {
      if (!calendarDate || !sleepTimeSeconds) continue // montre non portée
      days.set(calendarDate, { ...days.get(calendarDate), sleepHours: Math.round(sleepTimeSeconds / 360) / 10 })
    }
    for (const [date, metrics] of days) {
      if (Object.keys(metrics).length > 0) entries.push({ domain: 'HEALTH', externalId: `day:${date}`, date, metrics })
    }
    return { entries }
  },
}
