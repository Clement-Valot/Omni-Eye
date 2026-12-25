// backend/src/services/stats.service.ts
import { Prisma } from '../generated/prisma/client'
import { INTERNAL_TRANSFER } from '../lib/categories'
import { db } from '../lib/prisma'
import { categoriesService } from './categories.service'
import type {
  BalancePoint,
  BalancesQuery,
  MetricAggregate,
  TrendPoint,
  TrendsQuery,
} from '../types/stats'

const DAY_MS = 86_400_000
// Au-delà, la série est plafonnée (affichée « 365+ »). Évite de rapatrier tout
// l'historique pour un simple compteur.
export const STREAK_WINDOW_DAYS = 366

function isoDay(date: Date): string {
  return date.toISOString().slice(0, 10)
}

// Périodes [from, to] tronquées au bucket, sans trou : une période sans entrée
// est renvoyée avec count = 0 (le front n'a pas à reconstruire l'axe).
// date_trunc('week') = lundi (ISO), cohérent avec le dashboard.
function periodsCte(q: { from: string; to: string; bucket: string }): Prisma.Sql {
  return Prisma.sql`
    periods AS (
      SELECT generate_series(
        date_trunc(${q.bucket}::text, ${q.from}::date),
        date_trunc(${q.bucket}::text, ${q.to}::date),
        ('1 ' || ${q.bucket}::text)::interval
      )::date AS period
    )`
}

interface TrendRow {
  period: string
  count: number
  metrics: Record<string, MetricAggregate>
}

interface BalanceRow {
  period: string
  currency: string | null
  total: number | null
}

function totalsByPeriod(rows: BalanceRow[]): BalancePoint[] {
  const byPeriod = new Map<string, Record<string, number>>()
  for (const row of rows) {
    const totals = byPeriod.get(row.period) ?? {}
    if (row.currency !== null && row.total !== null) totals[row.currency] = row.total
    byPeriod.set(row.period, totals)
  }
  return [...byPeriod].map(([period, totals]) => ({ period, totals }))
}

export const statsService = {
  // Nombre de jours consécutifs avec au moins une entrée (hors mesures automatiques et imports),
  // en remontant depuis `today`. Une journée en cours sans entrée ne casse
  // pas la série : on repart d'hier dans ce cas.
  async streak(userId: string, today: string): Promise<{ current: number; activeToday: boolean }> {
    const todayDate = new Date(`${today}T00:00:00Z`)
    const from = new Date(todayDate.getTime() - (STREAK_WINDOW_DAYS - 1) * DAY_MS)

    const rows = await db().entry.findMany({
      where: {
        userId,
        date: { gte: from, lte: todayDate },
        // Pas, sommeil, électricité et température arrivent seuls chaque jour, et regarder une
        // vidéo ou commander n'est pas un effort : la série serait automatique.
        NOT: { source: { not: null }, OR: [{ domain: 'HEALTH' }, { source: { in: ['linky', 'youtube', 'discord', 'amazon', 'linkedin', 'smart_life', 'home_connect', 'tv_time'] } }] },
      },
      select: { date: true },
      distinct: ['date'],
    })
    const days = new Set(rows.map((r) => isoDay(r.date)))

    const activeToday = days.has(today)
    let cursor = activeToday ? todayDate.getTime() : todayDate.getTime() - DAY_MS
    let current = 0
    while (days.has(isoDay(new Date(cursor)))) {
      current += 1
      cursor -= DAY_MS
    }
    return { current, activeToday }
  },

  // Agrégats par période : nombre d'entrées + somme/moyenne de chaque métrique
  // numérique (booléens comptés 0/1, ex. `finished` → livres terminés).
  // Générique sur les clés du JSON : un nouveau domaine a ses courbes sans
  // toucher au back. Agrégé en SQL pour ne pas rapatrier l'historique brut
  // (corrige au passage le plafond de 500 entrées du compteur de lectures).
  async trends(userId: string, q: TrendsQuery): Promise<TrendPoint[]> {
    const domainFilter = q.domain
      ? Prisma.sql`AND domain = ${q.domain}::"Domain"`
      : Prisma.empty
    // Sans domaine, seules les occurrences comptent (cf. TrendsQuerySchema).
    const metricsFilter = q.domain ? Prisma.empty : Prisma.sql`AND false`

    const rows = await db().$queryRaw<TrendRow[]>`
      WITH ${periodsCte(q)},
      e AS (
        SELECT date_trunc(${q.bucket}::text, date)::date AS period, metrics
        FROM entries
        WHERE user_id = ${userId}
          AND date BETWEEN ${q.from}::date AND ${q.to}::date
          ${domainFilter}
      ),
      counts AS (
        SELECT period, count(*)::int AS count FROM e GROUP BY period
      ),
      nums AS (
        SELECT e.period, kv.key,
               sum(x.num)::float8 AS sum, avg(x.num)::float8 AS avg, count(*)::int AS n
        FROM e
        CROSS JOIN LATERAL jsonb_each(e.metrics) AS kv
        CROSS JOIN LATERAL (
          SELECT CASE jsonb_typeof(kv.value)
            WHEN 'number' THEN (kv.value #>> '{}')::float8
            WHEN 'boolean' THEN CASE WHEN (kv.value #>> '{}') = 'true' THEN 1 ELSE 0 END
          END AS num
        ) AS x
        WHERE x.num IS NOT NULL ${metricsFilter}
        GROUP BY e.period, kv.key
      )
      SELECT to_char(p.period, 'YYYY-MM-DD') AS period,
             COALESCE(c.count, 0) AS count,
             COALESCE(
               jsonb_object_agg(n.key, jsonb_build_object('sum', n.sum, 'avg', n.avg, 'n', n.n))
                 FILTER (WHERE n.key IS NOT NULL),
               '{}'::jsonb
             ) AS metrics
      FROM periods p
      LEFT JOIN counts c ON c.period = p.period
      LEFT JOIN nums n ON n.period = p.period
      GROUP BY p.period, c.count
      ORDER BY p.period`

    return rows.map((r) => ({ period: r.period, count: r.count, metrics: r.metrics }))
  },

  // Patrimoine : à la fin de chaque période, dernier solde connu de chaque
  // compte (report du dernier relevé, même antérieur à `from`), sommé par
  // devise. Entre deux relevés, et avant le premier, le solde d'un compte est
  // reconstitué : relevé suivant moins les opérations passées depuis. Compte = externalAccountId (Enable Banking) sinon nom saisi.
  async balances(userId: string, q: BalancesQuery): Promise<BalancePoint[]> {
    const rows = await db().$queryRaw<BalanceRow[]>`
      WITH ${periodsCte(q)},
      bal AS (
        SELECT date, created_at,
               metrics->>'currency' AS currency,
               COALESCE(metrics->>'externalAccountId', metrics->>'account') AS account,
               (metrics->>'balance')::float8 AS balance
        FROM entries
        WHERE user_id = ${userId}
          AND domain = 'FINANCE'::"Domain"
          AND date <= ${q.to}::date
          AND jsonb_typeof(metrics->'balance') = 'number'
          AND jsonb_typeof(metrics->'currency') = 'string'
      ),
      tx AS (
        SELECT external_account_id AS account, currency, date, sum(amount)::float8 AS amount
        FROM transactions
        WHERE user_id = ${userId}
        GROUP BY 1, 2, 3
      ),
      known AS (
        SELECT date, created_at, currency, account, balance FROM bal
        UNION ALL
        SELECT tx.date, next.created_at, tx.currency, tx.account,
               next.balance - (
                 SELECT COALESCE(sum(later.amount), 0)
                 FROM tx AS later
                 WHERE later.account = tx.account AND later.currency = tx.currency
                   AND later.date > tx.date AND later.date <= next.date
               )
        FROM tx
        CROSS JOIN LATERAL (
          SELECT bal.date, bal.created_at, bal.balance
          FROM bal
          WHERE bal.account = tx.account AND bal.currency = tx.currency AND bal.date >= tx.date
          ORDER BY bal.date, bal.created_at DESC
          LIMIT 1
        ) AS next
        WHERE next.date > tx.date
      )
      SELECT to_char(p.period, 'YYYY-MM-DD') AS period,
             b.currency,
             sum(b.balance)::float8 AS total
      FROM periods p
      LEFT JOIN LATERAL (
        SELECT DISTINCT ON (known.currency, known.account) known.currency, known.balance
        FROM known
        WHERE known.date <= LEAST(
          (p.period + ('1 ' || ${q.bucket}::text)::interval - interval '1 day')::date,
          ${q.to}::date
        )
        ORDER BY known.currency, known.account, known.date DESC, known.created_at DESC
      ) AS b ON true
      GROUP BY p.period, b.currency
      ORDER BY p.period, b.currency`

    return totalsByPeriod(rows)
  },

  // Dépenses par période et par devise, hors virements entre ses propres comptes.
  async spending(userId: string, q: BalancesQuery): Promise<BalancePoint[]> {
    const operations = await categoriesService.operations(userId)
    const internal = operations.filter(({ category }) => category === INTERNAL_TRANSFER).map(({ id }) => id)
    const rows = await db().$queryRaw<BalanceRow[]>`
      WITH ${periodsCte(q)}
      SELECT to_char(p.period, 'YYYY-MM-DD') AS period,
             t.currency,
             sum(-t.amount)::float8 AS total
      FROM periods p
      LEFT JOIN transactions t
        ON t.user_id = ${userId}
       AND t.amount < 0
       AND t.id <> ALL(${internal}::text[])
       AND t.date BETWEEN ${q.from}::date AND ${q.to}::date
       AND date_trunc(${q.bucket}::text, t.date)::date = p.period
      GROUP BY p.period, t.currency
      ORDER BY p.period, t.currency`

    return totalsByPeriod(rows)
  },
}
