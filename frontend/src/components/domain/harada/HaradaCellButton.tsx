// frontend/src/components/domain/harada/HaradaCellButton.tsx
import type { HaradaCell } from '@/types/harada'
import { kindOf, progressColor } from '@/utils/harada'
import { ProgressRing } from './ProgressRing'

const KIND_LABELS = { objectif: 'Objectif principal', pilier: 'Pilier', action: 'Action' } as const
const TEXT = { objectif: 'line-clamp-4 text-[13px] font-bold', pilier: 'line-clamp-2 text-[15px] font-bold', action: 'line-clamp-5 text-[15px]' } as const

interface HaradaCellButtonProps {
  id: string
  cell: HaradaCell | undefined
  score: number | null | undefined // undefined : tâches en cours de chargement
  size: number
  isActive: boolean // seule case atteinte par Tab ; les flèches font le reste
  onSelect: (fromKeyboard: boolean) => void
  onFocus: (fromKeyboard: boolean) => void
}

export function HaradaCellButton({ id, cell, score, size, isActive, onSelect, onFocus }: HaradaCellButtonProps) {
  const kind = kindOf(id)
  const [, pillar, , action] = id
  const place = kind === 'action' ? `Action ${Number(action) + 1} du pilier ${Number(pillar) + 1}` : kind === 'pilier' ? `Pilier ${Number(pillar) + 1}` : KIND_LABELS.objectif
  const mode = kind === 'action' && cell ? (cell.mode === 'routine' ? ', routine' : ', action unique') : ''
  const percent = typeof score === 'number' ? `, ${Math.round(score * 100)} %` : ''
  const tone = kind !== 'action' ? `harada-${kind}` : cell ? `harada-${cell.mode}` : 'harada-vide'

  return (
    <button
      type="button"
      tabIndex={isActive ? 0 : -1}
      aria-label={`${place} : ${cell?.texte ?? 'vide'}${mode}${percent}`}
      onClick={(event) => onSelect(event.detail === 0)}
      onFocus={(event) => onFocus(event.currentTarget.matches(':focus-visible'))}
      style={{ width: size, height: size }}
      className={`relative flex select-none flex-col items-center justify-center gap-1 overflow-hidden rounded-lg p-1.5 text-center focus:outline-none focus-visible:ring-4 focus-visible:ring-brand-500 ${tone}`}
    >
      {kind !== 'action' && <ProgressRing value={score ?? null} size={kind === 'objectif' ? 46 : 56} />}
      {cell ? (
        <span className={`w-full break-words leading-tight ${TEXT[kind]}`}>{cell.texte}</span>
      ) : (
        <span className={kind === 'action' ? 'text-2xl font-light' : 'text-[13px]'}>{kind === 'action' ? '+' : KIND_LABELS[kind]}</span>
      )}
      {kind === 'action' && cell?.mode === 'routine' && <span className="absolute right-1.5 top-0.5 text-sm">↻</span>}
      {kind === 'action' && cell && typeof score === 'number' && (
        <span className="absolute inset-x-1.5 bottom-1.5 h-1.5 overflow-hidden rounded-full bg-gray-900/15">
          <span className="block h-full rounded-full" style={{ width: `${score * 100}%`, backgroundColor: progressColor(score) }} />
        </span>
      )}
    </button>
  )
}
