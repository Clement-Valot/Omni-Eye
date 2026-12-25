// frontend/src/components/charts/RangeSelector.tsx
import { TREND_RANGES, TREND_RANGE_LABELS, type TrendRange } from '@/utils/trendRange'

interface RangeSelectorProps {
  value: TrendRange
  onChange: (range: TrendRange) => void
  ranges?: TrendRange[]
}

// Un seul sélecteur par page, au-dessus des graphiques qu'il pilote tous.
export function RangeSelector({ value, onChange, ranges = TREND_RANGES }: RangeSelectorProps) {
  return (
    <div role="radiogroup" aria-label="Période affichée" className="inline-flex rounded-lg bg-gray-100 p-1">
      {ranges.map((range) => (
        <button
          key={range}
          type="button"
          role="radio"
          aria-checked={value === range}
          onClick={() => onChange(range)}
          className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
            value === range ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
          }`}
        >
          {TREND_RANGE_LABELS[range]}
        </button>
      ))}
    </div>
  )
}
