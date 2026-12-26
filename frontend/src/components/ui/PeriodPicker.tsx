// frontend/src/components/ui/PeriodPicker.tsx
import { PERIOD_LABELS, periodLabel, type PeriodKind } from '@/utils/period'

interface PeriodPickerProps {
  kinds: PeriodKind[]
  kind: PeriodKind
  onKindChange: (kind: PeriodKind) => void
  periods: string[]
  period: string
  onPeriodChange: (period: string) => void
}

export function PeriodPicker({ kinds, kind, onKindChange, periods, period, onPeriodChange }: PeriodPickerProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <div role="radiogroup" aria-label="Durée affichée" className="inline-flex rounded-lg bg-gray-100 p-1">
        {kinds.map((value) => (
          <button
            key={value}
            type="button"
            role="radio"
            aria-checked={kind === value}
            onClick={() => onKindChange(value)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              kind === value ? 'bg-surface text-gray-900 shadow-sm' : 'text-gray-500 hover:text-gray-700'
            }`}
          >
            {PERIOD_LABELS[value]}
          </button>
        ))}
      </div>
      {kind !== 'tout' && (
        <select aria-label="Période affichée" value={period} onChange={(event) => onPeriodChange(event.target.value)} className="form-field py-1.5">
          {periods.map((value) => (
            <option key={value} value={value}>
              {periodLabel(value)}
            </option>
          ))}
        </select>
      )}
    </div>
  )
}
