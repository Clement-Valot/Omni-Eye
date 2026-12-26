// frontend/src/components/domain/GainText.tsx
import type { Gain } from '@/utils/portfolio'

const signedPercent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })
const signedEuros = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', signDisplay: 'exceptZero' })

export function GainText({ gain }: { gain: Gain }) {
  return (
    <span className={`tabular-nums ${gain.ecart < 0 ? 'text-red-600' : 'text-green-700 dark:text-green-400'}`}>
      {signedEuros.format(gain.ecart)} ({signedPercent.format(gain.pct / 100)})
    </span>
  )
}
