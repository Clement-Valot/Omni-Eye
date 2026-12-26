// frontend/src/components/charts/series.ts
import type { BalancePoint, BudgetTracking, TrendPoint } from '@/types'
import { INCOME_COLORS, type SliceColor } from './categoryColors'

export interface SeriesPoint {
  period: string
  // null = pas de mesure sur la période (trou dans une courbe de moyenne),
  // à distinguer de 0 (période mesurée, valeur nulle).
  value: number | null
}

export type SeriesSpec =
  | { kind: 'count' }
  | { kind: 'sum'; metric: string }
  | { kind: 'avg'; metric: string }

export function toSeries(points: TrendPoint[], spec: SeriesSpec): SeriesPoint[] {
  return points.map((p) => {
    if (spec.kind === 'count') return { period: p.period, value: p.count }
    const agg = p.metrics[spec.metric]
    if (spec.kind === 'sum') return { period: p.period, value: agg?.sum ?? 0 }
    return { period: p.period, value: agg && agg.n > 0 ? agg.avg : null }
  })
}

// Résumé de la plage entière : total pour count/sum, moyenne pondérée par le
// nombre de mesures pour avg (et non moyenne des moyennes de périodes).
export function summarize(points: TrendPoint[], spec: SeriesSpec): number | null {
  if (spec.kind === 'count') return points.reduce((s, p) => s + p.count, 0)
  if (spec.kind === 'sum') {
    return points.reduce((s, p) => s + (p.metrics[spec.metric]?.sum ?? 0), 0)
  }
  let sum = 0
  let n = 0
  for (const p of points) {
    const agg = p.metrics[spec.metric]
    if (agg) {
      sum += agg.sum
      n += agg.n
    }
  }
  return n > 0 ? sum / n : null
}

// Barres (cumuls) : 0 remplit les périodes vides. Courbes (niveaux) : 0 est une
// vraie mesure, seul null signifie « rien ».
const isMeasured = (kind: 'bar' | 'line') => (p: SeriesPoint) => p.value !== null && (kind === 'line' || p.value !== 0)

// Historique complet : commence à la première mesure, pas 25 ans plus tôt.
export function trimStart(series: SeriesPoint[], kind: 'bar' | 'line'): SeriesPoint[] {
  const first = series.findIndex(isMeasured(kind))
  return first === -1 ? [] : series.slice(first)
}

export function hasData(series: SeriesPoint[], kind: 'bar' | 'line'): boolean {
  return series.some(isMeasured(kind))
}

export interface WealthPoint {
  period: string
  wealth: number | null
  spending: number
}

// Patrimoine et dépenses réunis par devise, à partir du premier jour connu.
export function wealthSeries(
  balances: BalancePoint[],
  spending: BalancePoint[],
): Array<{ currency: string; points: WealthPoint[] }> {
  const spent = new Map(spending.map(({ period, totals }) => [period, totals]))
  const currencies = [...new Set([...balances, ...spending].flatMap(({ totals }) => Object.keys(totals)))].sort()
  return currencies.map((currency) => {
    const points = balances.map(({ period, totals }) => ({
      period,
      wealth: totals[currency] ?? null,
      spending: spent.get(period)?.[currency] ?? 0,
    }))
    const first = points.findIndex((point) => point.wealth !== null || point.spending > 0)
    return { currency, points: first === -1 ? [] : points.slice(first) }
  })
}

export interface Slice {
  name: string
  value: number
  color: SliceColor
  cles: string[] // clés des opérations de la part (budget.service.ts)
}

const MAX_SOURCES = 7

// Revenus du plus élevé au plus faible ; au-delà de sept sources, le reste est regroupé.
export function incomeSlices(revenus: BudgetTracking['revenus']): Slice[] {
  const slices = revenus
    .slice(0, MAX_SOURCES)
    .map(({ nom, cle, montant }, index): Slice => ({ name: nom, value: montant, color: INCOME_COLORS[index], cles: [cle] }))
  const others = revenus.slice(MAX_SOURCES)
  if (others.length === 0) return slices
  const value = others.reduce((sum, { montant }) => sum + montant, 0)
  return [...slices, { name: 'Autres rentrées', value, color: INCOME_COLORS[MAX_SOURCES], cles: others.map(({ cle }) => cle) }]
}
