// backend/src/types/stats.ts
import { z } from 'zod'
import { DomainSchema } from './entry'

// `today` vient du client : les dates d'entrée sont des dates calendaires
// locales (colonne DATE), le serveur (UTC) ne peut pas deviner le fuseau.
export const StreakQuerySchema = z.object({
  today: z.string().date(),
})

export type StreakQuery = z.infer<typeof StreakQuerySchema>

export const BUCKETS = ['day', 'week', 'month'] as const
export type Bucket = (typeof BUCKETS)[number]

// Garde-fou : une série ne dépasse jamais ce nombre de points (≈ 1 an en jours).
export const MAX_TREND_POINTS = 400

const DAY_MS = 86_400_000
const APPROX_BUCKET_DAYS: Record<Bucket, number> = { day: 1, week: 7, month: 28 }

const rangeShape = {
  from: z.string().date(),
  to: z.string().date(),
  bucket: z.enum(BUCKETS).default('day'),
}

function checkRange(q: { from: string; to: string; bucket: Bucket }, ctx: z.RefinementCtx): void {
  if (q.from > q.to) {
    ctx.addIssue({ code: z.ZodIssueCode.custom, path: ['from'], message: '`from` doit précéder `to`' })
    return
  }
  const days = (Date.parse(q.to) - Date.parse(q.from)) / DAY_MS + 1
  if (Math.ceil(days / APPROX_BUCKET_DAYS[q.bucket]) > MAX_TREND_POINTS) {
    ctx.addIssue({
      code: z.ZodIssueCode.custom,
      path: ['to'],
      message: `Plage trop longue : ${MAX_TREND_POINTS} périodes maximum`,
    })
  }
}

// `domain` absent = toutes les entrées (compte seulement, pas de métriques :
// additionner des durées de sport et des pages lues n'a pas de sens).
export const TrendsQuerySchema = z
  .object({ ...rangeShape, domain: DomainSchema.optional() })
  .superRefine(checkRange)
export type TrendsQuery = z.infer<typeof TrendsQuerySchema>

export const BalancesQuerySchema = z.object(rangeShape).superRefine(checkRange)
export type BalancesQuery = z.infer<typeof BalancesQuerySchema>

export interface MetricAggregate {
  sum: number
  avg: number
  // Nombre d'entrées de la période où la métrique est renseignée.
  n: number
}

export interface TrendPoint {
  period: string // YYYY-MM-DD, début de la période (lundi pour les semaines)
  count: number
  metrics: Record<string, MetricAggregate>
}

export interface BalancePoint {
  period: string
  // Par devise : derniers soldes connus à la fin de la période, ou dépenses de la période.
  totals: Record<string, number>
}
