// frontend/src/utils/period.ts
import { formatDay } from './date'

export type PeriodKind = 'mois' | 'trimestre' | 'annee' | 'tout'

export const PERIOD_LABELS: Record<PeriodKind, string> = { mois: 'Mois', trimestre: 'Trimestre', annee: 'Année', tout: 'Tout' }

// Période qui contient le mois « 2026-12 » : lui-même, « 2026-T4 », « 2026 » ou « tout ».
export function periodOf(month: string, kind: PeriodKind): string {
  if (kind === 'mois') return month
  if (kind === 'tout') return 'tout'
  const year = month.slice(0, 4)
  return kind === 'annee' ? year : `${year}-T${Math.ceil(Number(month.slice(5)) / 3)}`
}

export function periodLabel(period: string): string {
  if (period === 'tout') return 'Depuis le début'
  if (/^\d{4}$/.test(period)) return period
  const quarter = /^(\d{4})-T(\d)$/.exec(period)
  if (quarter) return `${quarter[2] === '1' ? '1er' : `${quarter[2]}e`} trimestre ${quarter[1]}`
  return formatDay(`${period}-01`, { month: 'long', year: 'numeric' })
}

// Du plus récent au plus ancien, comme `months`.
export function periodsOf(months: string[], kind: PeriodKind): string[] {
  return [...new Set(months.map((month) => periodOf(month, kind)))]
}
