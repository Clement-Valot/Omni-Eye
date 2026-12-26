// frontend/src/components/charts/YearMarkLabel.tsx
//
// Taux de rendement d'une année, écrit au-dessus de son trait vertical.
import type { PortfolioReturns } from '@/types'

const percent = new Intl.NumberFormat('fr-FR', { style: 'percent', maximumFractionDigits: 1, signDisplay: 'exceptZero' })

export const formatRate = (value: number): string => percent.format(value / 100)

export const markColor = (taux: number): string => (taux > 0 ? 'text-green-700 dark:text-green-400' : 'text-red-600')

const LEFT_EDGE = 140 // axe compris : plus près, l'étiquette serait coupée

interface YearMarkLabelProps {
  viewBox?: { x?: number; y?: number } // fourni par Recharts
  mark: PortfolioReturns['annees'][number]
}

// À gauche du trait. L'année en cours est une ligne plus bas : en janvier, son
// trait touche celui de décembre.
export function YearMarkLabel({ viewBox, mark }: YearMarkLabelProps) {
  const x = viewBox?.x ?? 0
  const isAtEdge = x < LEFT_EDGE
  return (
    <text
      x={isAtEdge ? x : x - 4}
      y={(viewBox?.y ?? 0) - (mark.enCours ? 6 : 22)}
      textAnchor={isAtEdge ? 'start' : 'end'}
      className={`fill-current text-xs font-semibold ${markColor(mark.taux)}`}
    >
      {mark.annee} : {formatRate(mark.taux)}
    </text>
  )
}
