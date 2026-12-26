// frontend/src/components/charts/PerformanceBars.tsx
//
// Rendement de chaque année : barres au-dessus ou au-dessous de zéro, valeur écrite.
import type { PortfolioReturns } from '@/types'

const percent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })

export const formatRate = (value: number): string => percent.format(value / 100)

const HEIGHT = 96

export function PerformanceBars({ annees }: { annees: PortfolioReturns['annees'] }) {
  const highest = Math.max(0, ...annees.map(({ taux }) => taux))
  const lowest = Math.min(0, ...annees.map(({ taux }) => taux))
  const scale = HEIGHT / (highest - lowest || 1)

  return (
    <ul className="flex max-w-xl gap-3 overflow-x-auto pb-1">
      {annees.map(({ annee, taux, enCours }) => {
        const isGain = taux >= 0
        return (
          <li key={annee} className="min-w-16 flex-1 text-center text-xs">
            <div className="relative" style={{ height: HEIGHT + 40 }}>
              <span aria-hidden className="absolute inset-x-0 border-t border-gray-300" style={{ top: 20 + highest * scale }} />
              <span
                aria-hidden
                className={`absolute left-1/2 w-10 -translate-x-1/2 ${isGain ? 'rounded-t bg-green-600' : 'rounded-b bg-red-500'}`}
                style={{ top: 20 + (isGain ? highest - taux : highest) * scale, height: Math.max(2, Math.abs(taux) * scale) }}
              />
              <span
                className="absolute inset-x-0 font-semibold tabular-nums text-gray-900"
                style={{ top: isGain ? (highest - taux) * scale : 23 + (highest - taux) * scale }}
              >
                {formatRate(taux)}
              </span>
            </div>
            <p className="text-gray-600">
              {annee}
              {enCours && <span className="block text-gray-500">en cours</span>}
            </p>
          </li>
        )
      })}
    </ul>
  )
}
