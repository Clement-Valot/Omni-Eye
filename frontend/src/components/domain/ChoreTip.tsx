// frontend/src/components/domain/ChoreTip.tsx
import type { Chore } from '@/types'

// Conseil et tutoriel d'une tâche, dépliés à la demande.
export function ChoreTip({ chore: { nom, conseil, lien } }: { chore: Chore }) {
  if (!conseil && !lien) return null
  return (
    <details className="pb-1 pl-8 text-xs text-gray-600">
      <summary aria-label={`Conseil : ${nom}`} className="cursor-pointer font-medium text-brand-700">
        Conseil
      </summary>
      {conseil && <p className="mt-1 whitespace-pre-line break-words">{conseil}</p>}
      {lien && (
        <a href={lien} target="_blank" rel="noreferrer" className="mt-1 inline-block font-medium text-brand-700 underline">
          Voir le tutoriel
        </a>
      )}
    </details>
  )
}
