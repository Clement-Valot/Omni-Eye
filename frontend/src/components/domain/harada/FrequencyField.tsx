// frontend/src/components/domain/harada/FrequencyField.tsx
import type { RoutineFrequency } from '@/types/harada'
import { UNIT_LABELS } from '@/utils/chores'
import { yearlyTarget } from '@/utils/harada'

const UNITS = ['jour', 'semaine', 'mois', 'annee'] as const

export const isValidFrequency = ({ fois, nombre }: RoutineFrequency): boolean =>
  Number.isInteger(fois) && fois >= 1 && fois <= 50 && Number.isInteger(nombre) && nombre >= 1 && nombre <= 365

export function FrequencyField({ value, onChange }: { value: RoutineFrequency; onChange: (value: RoutineFrequency) => void }) {
  const number = (key: 'fois' | 'nombre', label: string, max: number) => (
    <input
      type="number"
      required
      min={1}
      max={max}
      step={1}
      value={value[key] || ''}
      onChange={(event) => onChange({ ...value, [key]: Number(event.target.value) })}
      aria-label={label}
      className="form-field w-16"
    />
  )
  return (
    <fieldset>
      <legend className="text-xs text-gray-600">Fréquence</legend>
      <div className="mt-1 flex flex-wrap items-center gap-2 text-sm text-gray-700">
        {number('fois', 'Nombre de fois', 50)} fois {value.unite === 'semaine' ? 'toutes les' : 'tous les'} {number('nombre', 'Nombre de périodes', 365)}
        <select value={value.unite} onChange={(event) => onChange({ ...value, unite: event.target.value as RoutineFrequency['unite'] })} aria-label="Période" className="form-field">
          {UNITS.map((unit) => (
            <option key={unit} value={unit}>
              {UNIT_LABELS[unit][1]}
            </option>
          ))}
        </select>
      </div>
      {isValidFrequency(value) && <p className="mt-1 text-xs text-gray-600">Soit {yearlyTarget(value)} fois pour atteindre 100 % sur l'année.</p>}
    </fieldset>
  )
}
