// backend/src/integrations/appleHealth.ts
//
// Apple Health n'a pas d'API web : l'app iPhone Health Auto Export y lit les
// données et les envoie ici. Les balances et applis qui écrivent dans Apple
// Health (FitGo…) arrivent donc par ce même canal.
// Format « Version 2 », données résumées par jour :
// https://help.healthyapps.dev/en/health-auto-export/export-format
import { z } from 'zod'
import { appError } from '../lib/errors'
import type { ExternalEntry, PushConnector } from './types'

const KG_PER_LB = 0.45359237
const KM_PER_MI = 1.609344
const KCAL_PER_KJ = 1 / 4.184

// Les éléments sont validés un par un : une mesure inattendue est ignorée sans
// faire perdre le reste de l'envoi.
const PayloadSchema = z.object({
  data: z.object({
    metrics: z.array(z.unknown()).optional(),
    workouts: z.array(z.unknown()).optional(),
  }),
})

// "2026-12-21 07:42:00 +0100" : la date est déjà celle du fuseau de l'iPhone.
const timestamp = z.string().regex(/^\d{4}-\d{2}-\d{2} /)
const day = (value: string): string => value.slice(0, 10)

const MetricSchema = z.object({ name: z.string(), units: z.string().nullish(), data: z.array(z.unknown()) })
const PointSchema = z.object({ date: timestamp, qty: z.number().finite() })
const SleepSchema = z.object({
  date: timestamp,
  sleepEnd: timestamp.nullish(),
  totalSleep: z.number().positive(),
})

const QuantitySchema = z.object({ qty: z.number().finite(), units: z.string().nullish() })
type Quantity = z.infer<typeof QuantitySchema>
// Champ facultatif : illisible, il est omis plutôt que de rejeter la séance.
const optionalQuantity = QuantitySchema.optional().catch(undefined)

const WorkoutSchema = z.object({
  id: z.string().min(1),
  name: z.string().trim().min(1),
  start: timestamp,
  duration: z.number().finite(), // secondes
  distance: optionalQuantity,
  activeEnergyBurned: optionalQuantity,
  avgHeartRate: optionalQuantity,
  source: z.object({ name: z.string() }).optional().catch(undefined),
})
type Workout = z.infer<typeof WorkoutSchema>

function valid<T>(schema: z.ZodType<T, z.ZodTypeDef, unknown>, items: unknown[] | undefined): T[] {
  return (items ?? []).flatMap((item) => {
    const parsed = schema.safeParse(item)
    return parsed.success ? [parsed.data] : []
  })
}

function round(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

const isUnit = (units: string | null | undefined, pattern: RegExp): boolean => pattern.test(units?.trim() ?? '')

function toKm({ qty, units }: Quantity): number {
  if (isUnit(units, /^mi/i)) return qty * KM_PER_MI
  return isUnit(units, /^m$/i) ? qty / 1000 : qty
}

function toKcal({ qty, units }: Quantity): number {
  return isUnit(units, /^kj$/i) ? qty * KCAL_PER_KJ : qty
}

type DayMetrics = Record<string, number>

// Une seule entrée Santé par jour : poids, pas et sommeil s'y rejoignent, même
// reçus dans des envois séparés (les metrics déjà en base sont conservées).
function healthDays(metrics: unknown[] | undefined, ignoreSleep: boolean): ExternalEntry[] {
  const days = new Map<string, DayMetrics>()
  const at = (date: string): DayMetrics => {
    const current = days.get(date) ?? {}
    days.set(date, current)
    return current
  }

  for (const { name, units, data } of valid(MetricSchema, metrics)) {
    if (name === 'sleep_analysis') {
      if (ignoreSleep) continue
      for (const night of valid(SleepSchema, data)) {
        // Une nuit appartient au jour du réveil, comme chez Garmin.
        const target = at(day(night.sleepEnd ?? night.date))
        target.sleepHours = Math.max(target.sleepHours ?? 0, round(night.totalSleep, 1))
      }
      continue
    }
    for (const { date, qty } of valid(PointSchema, data)) {
      switch (name) {
        case 'step_count': {
          const target = at(day(date))
          target.steps = (target.steps ?? 0) + qty
          break
        }
        // Plusieurs pesées non résumées : la dernière du jour l'emporte.
        case 'weight_body_mass':
          at(day(date)).weightKg = round(isUnit(units, /^lb/i) ? qty * KG_PER_LB : qty, 1)
          break
        case 'body_fat_percentage':
          // Pourcentage ou fraction selon la source : 0,215 vaut 21,5 %.
          at(day(date)).bodyFatPct = round(qty <= 1 ? qty * 100 : qty, 1)
          break
        case 'resting_heart_rate':
          at(day(date)).restingHr = Math.round(qty)
          break
      }
    }
  }

  return [...days].map(([date, values]) => ({
    domain: 'HEALTH',
    externalId: `day:${date}`,
    date,
    metrics: values.steps === undefined ? values : { ...values, steps: Math.round(values.steps) },
  }))
}

function toSportEntry(workout: Workout): ExternalEntry | null {
  const minutes = Math.round(workout.duration / 60)
  if (minutes < 1) return null
  const { distance, activeEnergyBurned, avgHeartRate } = workout
  return {
    domain: 'SPORT',
    externalId: `workout:${workout.id}`,
    date: day(workout.start),
    metrics: {
      durationMin: Math.min(minutes, 1440),
      ...(distance && distance.qty > 0 ? { distanceKm: round(toKm(distance), 2) } : {}),
      ...(activeEnergyBurned && activeEnergyBurned.qty > 0
        ? { calories: Math.round(toKcal(activeEnergyBurned)) }
        : {}),
      ...(avgHeartRate && avgHeartRate.qty > 0 ? { averageHr: Math.round(avgHeartRate.qty) } : {}),
    },
    defaults: { activity: workout.name.slice(0, 200), intensity: 'medium' },
  }
}

// Garmin Connect recopie ses séances dans Apple Health sous ces noms.
const GARMIN_SOURCE = /garmin|^connect$/i

export const appleHealthConnector: PushConnector = {
  accountLabel: 'iPhone',

  parse(payload, { connected }) {
    const parsed = PayloadSchema.safeParse(payload)
    if (!parsed.success) {
      throw appError('Envoi illisible : choisis le format JSON, version 2, dans Health Auto Export', 422)
    }
    // Garmin branché en direct fait foi : sans ce filtre, chaque séance et
    // chaque nuit de la montre compteraient deux fois.
    const hasGarmin = connected.includes('garmin')
    const { metrics, workouts } = parsed.data.data
    return [
      ...healthDays(metrics, hasGarmin),
      ...valid(WorkoutSchema, workouts)
        .filter((w) => !(hasGarmin && GARMIN_SOURCE.test(w.source?.name.trim() ?? '')))
        .map(toSportEntry)
        .filter((e): e is ExternalEntry => e !== null),
    ]
  },
}
