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

const SleepSchema = z.object({
  calendarDate: z.string().date(),
  sleepTimeSeconds: z.number().nullish(),
})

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

async function get<T>(token: string, path: string, params: Record<string, string>, schema: z.ZodType<T>): Promise<T> {
  const res = await externalFetch(`${BASE_URL}${path}?${new URLSearchParams(params)}`, {
    source: SOURCE,
    headers: { Authorization: `Bearer ${token}`, Accept: 'application/json' },
  })
  const parsed = schema.safeParse(res.status === 204 ? [] : await res.json().catch(() => null))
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
    const [activities, nights] = await Promise.all([
      listActivities(token, since, until),
      get(
        token,
        '/sleep-service/sleep/dailySleepSummariesByDate',
        // 31 jours au plus par appel : la fenêtre de synchro reste en dessous.
        { startDate: since, endDate: now.toISOString().slice(0, 10) },
        z.array(SleepSchema),
      ),
    ])

    const entries = activities.map(toSportEntry).filter((e): e is ExternalEntry => e !== null)
    for (const night of nights) {
      if (!night.sleepTimeSeconds) continue // montre non portée
      entries.push({
        domain: 'HEALTH',
        externalId: `sleep:${night.calendarDate}`,
        date: night.calendarDate,
        metrics: { sleepHours: Math.round(night.sleepTimeSeconds / 360) / 10 },
      })
    }
    return { entries }
  },
}
