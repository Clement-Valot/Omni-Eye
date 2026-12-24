// backend/src/types/metrics.ts
//
// Schéma Zod des `metrics` de chaque domaine : la colonne reste un JSON libre
// en base (ajouter un domaine ne demande pas de migration), mais l'API
// n'accepte que des formes connues. Source de vérité côté serveur ; les
// formulaires front (frontend/src/components/domain/*EntryForm.tsx et
// activityDomains.ts) doivent rester alignés — pas de package partagé pour
// le MVP. `.strict()` : une clé inconnue est refusée plutôt que stockée
// silencieusement.
import { z } from 'zod'
// Import de type uniquement : effacé à la compilation, pas de cycle avec entry.ts.
import type { Domain } from './entry'

const minutes = z.number().int().positive().max(1440)
const label = z.string().trim().min(1).max(200)

const SportMetrics = z
  .object({
    activity: label,
    durationMin: minutes,
    intensity: z.enum(['low', 'medium', 'high']),
    // Mesures posées par la synchro Garmin (integrations/garmin.ts).
    distanceKm: z.number().finite().min(0).max(2000).optional(),
    calories: z.number().finite().min(0).max(20000).optional(),
    averageHr: z.number().finite().min(20).max(260).optional(),
    // Séance de Turabdos terminée dans l'application (agents/registry.ts) : ce
    // qui était prévu, et ce qui a été coché.
    programme: z
      .object({
        date: z.string().date(),
        titre: label,
        blocs: z
          .array(
            z
              .object({
                nom: label,
                series: z.array(z.object({ texte: z.string().max(2000), fait: z.boolean() }).strict()).max(30),
              })
              .strict(),
          )
          .max(20),
      })
      .strict()
      .optional(),
  })
  .strict()

const HealthMetrics = z
  .object({
    // Tout est facultatif : une journée importée peut n'avoir que des pas, ou
    // qu'une pesée. Le ressenti est toujours ajouté à la main.
    sleepHours: z.number().finite().min(0).max(24).optional(),
    energyLevel: z.number().int().min(1).max(5).optional(),
    // Mesures posées par Apple Health (integrations/appleHealth.ts).
    weightKg: z.number().finite().min(1).max(500).optional(),
    bodyFatPct: z.number().finite().min(1).max(80).optional(),
    // Mesures posées par Garmin (integrations/garmin.ts).
    steps: z.number().int().min(0).max(300_000).optional(),
    caloriesBurned: z.number().int().min(0).max(30_000).optional(),
    restingHr: z.number().int().min(0).max(260).optional(),
    maxHr: z.number().int().min(0).max(260).optional(),
    stress: z.number().int().min(0).max(100).optional(),
    bodyBatteryMax: z.number().int().min(0).max(100).optional(),
    bodyBatteryMin: z.number().int().min(0).max(100).optional(),
    intensityMinutes: z.number().int().min(0).max(2880).optional(),
  })
  .strict()
  .refine((m) => Object.values(m).some((value) => value !== undefined), {
    message: 'at least one measure is required',
  })

const NutritionMetrics = z
  .object({
    meal: label,
    calories: z.number().finite().min(0).max(20000).optional(),
    waterGlasses: z.number().finite().min(0).max(100).optional(),
  })
  .strict()

const FinanceMetrics = z
  .object({
    account: label,
    accountType: z.enum(['bank', 'savings', 'brokerage', 'pea', 'insurance_life', 'per', 'scpi', 'other']),
    balance: z.number().finite(),
    currency: z.string().regex(/^[A-Z]{3}$/, 'ISO 4217 code expected'),
    // Posés par la synchro Enable Banking (bankConnections.service.ts).
    source: z.enum(['manual', 'enable_banking']).optional(),
    externalAccountId: z.string().min(1).optional(),
  })
  .strict()

const ReadingMetrics = z
  .object({
    book: label,
    author: z.string().trim().min(1).max(200).optional(),
    pages: z.number().int().positive().max(5000).optional(),
    durationMin: minutes.optional(),
    finished: z.boolean(),
  })
  .strict()
  .refine((m) => m.pages !== undefined || m.durationMin !== undefined || m.finished, {
    message: 'pages, durationMin or finished is required',
  })

function activityMetrics<const C extends readonly [string, ...string[]]>(categories: C) {
  return z.object({
    activity: label,
    category: z.enum(categories),
    durationMin: minutes.optional(),
  })
}

const PersonalDevelopmentMetrics = activityMetrics(['course', 'practice', 'project', 'content', 'network'])
  .extend({
    commits: z.number().int().positive().max(100_000).optional(), // integrations/github.ts
    // Posés par l'import LinkedIn (integrations/fileImports.ts).
    interactions: z.number().int().positive().max(100_000).optional(),
    connections: z.number().int().positive().max(100_000).optional(),
  })
  .strict()

const LeisureMetrics = activityMetrics(['outing', 'game', 'screen', 'music', 'creative', 'shopping', 'other'])
  .extend({
    rating: z.number().int().min(1).max(5).optional(),
    // Posés par les imports de fichiers (integrations/fileImports.ts).
    videos: z.number().int().positive().max(100_000).optional(),
    tracks: z.number().int().positive().max(100_000).optional(),
    messages: z.number().int().positive().max(100_000).optional(),
    cost: z.number().finite().min(0).max(1_000_000).optional(), // en euros
  })
  .strict()

const ApartmentMetrics = activityMetrics(['cleaning', 'diy', 'improvement', 'tidying', 'admin', 'energy', 'climate'])
  .extend({
    cost: z.number().finite().min(0).max(1_000_000).optional(),
    energyKwh: z.number().finite().min(0).max(10_000).optional(), // integrations/linky.ts
    // Posés par Smart Life (integrations/smartLife.ts).
    temperatureC: z.number().finite().min(-50).max(100).optional(),
    temperatureMin: z.number().finite().min(-50).max(100).optional(),
    temperatureMax: z.number().finite().min(-50).max(100).optional(),
    humidityPct: z.number().finite().min(0).max(100).optional(),
    // Posés par Home Connect (integrations/homeConnect.ts).
    cycles: z.number().int().positive().max(100).optional(),
    cycleMin: minutes.optional(),
  })
  .strict()

export const METRICS_SCHEMAS: Record<Domain, z.ZodType<Record<string, unknown>>> = {
  SPORT: SportMetrics,
  HEALTH: HealthMetrics,
  NUTRITION: NutritionMetrics,
  FINANCE: FinanceMetrics,
  READING: ReadingMetrics,
  PERSONAL_DEVELOPMENT: PersonalDevelopmentMetrics,
  LEISURE: LeisureMetrics,
  APARTMENT: ApartmentMetrics,
}

// Même forme que les erreurs de création (CreateEntrySchema) :
// { metrics: ["durationMin: Number must be greater than 0", ...] }.
export function metricsIssues(error: z.ZodError): Record<string, string[]> {
  return {
    metrics: error.issues.map((issue) => {
      const field = issue.path.join('.')
      return field ? `${field}: ${issue.message}` : issue.message
    }),
  }
}
