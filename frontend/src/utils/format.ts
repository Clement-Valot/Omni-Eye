// frontend/src/utils/format.ts

export function formatDuration(min: number): string {
  const rounded = Math.round(min)
  if (rounded < 60) return `${rounded} min`
  const h = Math.floor(rounded / 60)
  const rest = rounded % 60
  return rest === 0 ? `${h} h` : `${h} h ${String(rest).padStart(2, '0')}`
}

const decimal = new Intl.NumberFormat('fr-FR', { maximumFractionDigits: 1 })
const compact = new Intl.NumberFormat('fr-FR', { notation: 'compact', maximumFractionDigits: 1 })

export function formatNumber(value: number): string {
  return decimal.format(value)
}

// Graduations d'axe : « 12,5 k » plutôt que « 12 500 ».
export function formatCompact(value: number): string {
  return compact.format(value)
}

export function formatCurrency(value: number, currency: string): string {
  try {
    return new Intl.NumberFormat('fr-FR', { style: 'currency', currency }).format(value)
  } catch {
    // Code devise inconnu d'Intl : repli lisible plutôt qu'un crash du rendu.
    return `${value.toFixed(2)} ${currency}`
  }
}

// Montant sans centimes, pour une vue d'ensemble.
export function formatWholeCurrency(value: number, currency: string): string {
  return formatCurrency(Math.round(value), currency).replace(/[,.]00(?=\D*$)/, '')
}

// Graduation d'un axe de durées en minutes, courte pour tenir dans 44 px :
// « 45m », « 1,5h » plutôt que « 90 ».
export function formatHoursTick(min: number): string {
  if (min === 0) return '0'
  return min < 60 ? `${Math.round(min)}m` : `${decimal.format(min / 60)}h`
}
