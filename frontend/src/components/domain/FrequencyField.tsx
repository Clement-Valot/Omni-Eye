// frontend/src/components/domain/FrequencyField.tsx
import type { DomainTaskInput } from '@/types/harada'
import { UNIT_LABELS } from '@/utils/chores'

type Frequency = NonNullable<DomainTaskInput['frequence']>
const UNITS = ['jour', 'semaine', 'mois', 'annee'] as const

export function FrequencyField({ value, onChange }: { value: Frequency; onChange: (value: Frequency) => void }) {
  return (
    <fieldset>
      <legend className="text-xs text-gray-600">À refaire tous les</legend>
      <div className="mt-1 flex gap-2">
        <input
          type="number"
          required
          min={1}
          max={365}
          step={1}
          value={value.nombre || ''}
          onChange={(event) => onChange({ ...value, nombre: Number(event.target.value) })}
          aria-label="Nombre"
          className="form-field w-20"
        />
        <select value={value.unite} onChange={(event) => onChange({ ...value, unite: event.target.value as Frequency['unite'] })} aria-label="Unité" className="form-field min-w-0 flex-1">
          {UNITS.map((unit) => (
            <option key={unit} value={unit}>
              {UNIT_LABELS[unit][1]}
            </option>
          ))}
        </select>
      </div>
    </fieldset>
  )
}
