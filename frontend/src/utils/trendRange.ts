// frontend/src/utils/trendRange.ts
import type { TrendBucket } from '@/types'
import { formatDay, localIsoDate } from './date'

export type TrendRange = '30d' | '12w' | '12m'

export const TREND_RANGE_LABELS: Record<TrendRange, string> = {
  '30d': '30 jours',
  '12w': '12 semaines',
  '12m': '12 mois',
}

export const TREND_RANGES = Object.keys(TREND_RANGE_LABELS) as TrendRange[]

export interface TrendWindow {
  from: string
  to: string
  bucket: TrendBucket
}

// `from` est aligné sur le début d'une période (lundi, 1er du mois) : sinon
// la première barre ne couvrirait qu'une semaine ou un mois partiel.
export function trendWindow(range: TrendRange, today: Date = new Date()): TrendWindow {
  const to = localIsoDate(today)
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  switch (range) {
    case '30d':
      start.setDate(start.getDate() - 29)
      return { from: localIsoDate(start), to, bucket: 'day' }
    case '12w': {
      const isoDay = start.getDay() === 0 ? 7 : start.getDay()
      start.setDate(start.getDate() - (isoDay - 1) - 11 * 7)
      return { from: localIsoDate(start), to, bucket: 'week' }
    }
    case '12m':
      return { from: localIsoDate(new Date(today.getFullYear(), today.getMonth() - 11, 1)), to, bucket: 'month' }
  }
}

// Libellé court pour l'axe X.
export function formatPeriodTick(period: string, bucket: TrendBucket): string {
  if (bucket === 'month') return formatDay(period, { month: 'short' })
  return formatDay(period, { day: 'numeric', month: 'short' })
}

// Libellé complet pour l'infobulle et le tableau.
export function formatPeriodLong(period: string, bucket: TrendBucket): string {
  if (bucket === 'month') return formatDay(period, { month: 'long', year: 'numeric' })
  if (bucket === 'week') return `Semaine du ${formatDay(period, { day: 'numeric', month: 'long' })}`
  return formatDay(period, { weekday: 'short', day: 'numeric', month: 'long' })
}

export const BUCKET_UNIT: Record<TrendBucket, string> = {
  day: 'jour',
  week: 'semaine',
  month: 'mois',
}
