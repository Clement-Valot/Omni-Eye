// frontend/src/components/domain/CategorySelect.tsx
import { useState, type FormEvent } from 'react'
import { INTERNAL_TRANSFER } from '@/types'

const NEW = '__new__'

interface CategorySelectProps {
  value: string | null
  emptyLabel: string
  categories: string[]
  label: string
  disabled: boolean
  onChange: (category: string | null) => void
}

export function CategorySelect({ value, emptyLabel, categories, label, disabled, onChange }: CategorySelectProps) {
  const [draft, setDraft] = useState<string | null>(null)

  if (draft !== null) {
    const submit = (event: FormEvent) => {
      event.preventDefault()
      if (draft.trim()) onChange(draft.trim())
      setDraft(null)
    }
    return (
      <form onSubmit={submit} className="flex items-center gap-2">
        <input
          autoFocus
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => e.key === 'Escape' && setDraft(null)}
          maxLength={40}
          aria-label="Nom de la nouvelle catégorie"
          placeholder="Nouvelle catégorie"
          className="form-field w-40 py-1.5"
        />
        <button type="submit" className="text-sm font-medium text-brand-700 underline">
          Créer
        </button>
      </form>
    )
  }

  return (
    <select
      value={value ?? ''}
      disabled={disabled}
      aria-label={label}
      onChange={(e) => (e.target.value === NEW ? setDraft('') : onChange(e.target.value || null))}
      className={`form-field w-40 py-1.5 disabled:opacity-60 ${value ? 'text-gray-800' : 'text-gray-500'}`}
    >
      <option value="">{emptyLabel}</option>
      {categories.map((category) => (
        <option key={category} value={category}>
          {category}
        </option>
      ))}
      <option value={INTERNAL_TRANSFER}>{INTERNAL_TRANSFER} (non compté)</option>
      <option value={NEW}>+ Nouvelle catégorie…</option>
    </select>
  )
}
