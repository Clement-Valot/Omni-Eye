// backend/src/lib/quotes.ts
//
// Cours de bourse par Yahoo Finance : gratuit et sans clé, mais non officiel.
// L'accès peut être coupé ou changer sans préavis, d'où les cours gardés en
// base (portfolio.service.ts). Seul le symbole est envoyé, jamais les quantités.
import { z } from 'zod'
import { externalFetch, unexpectedResponse } from '../integrations/http'

const SOURCE = 'Yahoo Finance'
const DAY_S = 86_400
const YEARS = 10 // clôtures annuelles et dividendes, pour les rendements
const WEEKS_DAYS = 3 * 365 + 7 // courbe hebdomadaire

export interface Quote {
  devise: string
  cours: number
  heure: string // dernière cotation, ISO
  semaines: Array<[lundi: string, cloture: number]> // trois ans, de la plus ancienne à la plus récente
  annees: Array<[annee: number, cloture: number]> // dernière semaine de chaque année terminée
  dividendes: Array<[detachement: string, montant: number]> // bruts, par action
}

const ChartSchema = z.object({
  chart: z.object({
    result: z
      .array(
        z.object({
          meta: z.object({ currency: z.string(), regularMarketPrice: z.number(), regularMarketTime: z.number() }),
          timestamp: z.array(z.number()),
          events: z.object({ dividends: z.record(z.object({ amount: z.number(), date: z.number() })).optional() }).optional(),
          indicators: z.object({ quote: z.array(z.object({ close: z.array(z.number().nullable()) })).min(1) }),
        }),
      )
      .min(1),
  }),
})

// Lundi de la semaine. Une semaine commence dimanche soir en temps universel
// pour Paris, lundi matin pour New York : douze heures de plus les réunissent.
export function weekOf(seconds: number): string {
  const date = new Date((seconds + DAY_S / 2) * 1000)
  date.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7))
  return date.toISOString().slice(0, 10)
}

const isoDay = (ms: number): string => new Date(ms).toISOString().slice(0, 10)

export function parseQuote(payload: unknown, now: Date): Quote {
  const parsed = ChartSchema.safeParse(payload)
  if (!parsed.success) throw unexpectedResponse(SOURCE)
  const { meta, timestamp, indicators, events } = parsed.data.chart.result[0]
  // Londres cote en pence.
  const scale = meta.currency === 'GBp' ? 0.01 : 1
  const weeks = new Map<string, number>()
  timestamp.forEach((seconds, index) => {
    const close = indicators.quote[0].close[index]
    if (close != null) weeks.set(weekOf(seconds), close * scale)
  })
  const years = new Map<number, number>()
  for (const [monday, close] of weeks) {
    // Le vendredi compte : une semaine à cheval clôture dans l'année suivante.
    const year = new Date(Date.parse(monday) + 4 * DAY_S * 1000).getUTCFullYear()
    if (year < now.getUTCFullYear()) years.set(year, close)
  }
  const oldest = isoDay(now.getTime() - WEEKS_DAYS * DAY_S * 1000)
  return {
    devise: meta.currency.toUpperCase(),
    cours: meta.regularMarketPrice * scale,
    heure: new Date(meta.regularMarketTime * 1000).toISOString(),
    semaines: [...weeks].filter(([monday]) => monday >= oldest),
    annees: [...years],
    dividendes: Object.values(events?.dividends ?? {})
      .map(({ date, amount }): [string, number] => [isoDay(date * 1000), amount * scale])
      .sort(([a], [b]) => a.localeCompare(b)),
  }
}

export async function fetchQuote(symbol: string, now: Date): Promise<Quote> {
  const end = Math.floor(now.getTime() / 1000)
  const query = new URLSearchParams({
    interval: '1wk',
    period1: String(end - (YEARS * 365 + 7) * DAY_S),
    period2: String(end),
    events: 'div',
  })
  const res = await externalFetch(`https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?${query}`, {
    source: SOURCE,
    headers: { accept: 'application/json', 'user-agent': 'Mozilla/5.0' }, // refusé sans user-agent
  })
  return parseQuote(await res.json().catch(() => null), now)
}
