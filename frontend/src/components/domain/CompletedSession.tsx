// frontend/src/components/domain/CompletedSession.tsx
//
// Détail replié d'une séance de l'historique : commentaire et séries cochées.
import type { Entry } from '@/types'
import { completedProgramme } from '@/utils/programme'

export function CompletedSession({ entry }: { entry: Entry }) {
  const programme = completedProgramme(entry)
  if (!programme && !entry.notes) return null
  const sets = programme?.blocs.flatMap((block) => block.series) ?? []

  return (
    <details className="mt-1 text-sm text-gray-600">
      <summary className="cursor-pointer text-xs font-medium text-brand-700">
        {programme ? `Détail · ${sets.filter((set) => set.fait).length}/${sets.length} séries` : 'Commentaire'}
      </summary>
      {entry.notes && <p className="mt-2 whitespace-pre-line break-words">{entry.notes}</p>}
      {programme?.blocs.map((block, index) => (
        <div key={index} className="mt-2">
          <p className="font-medium text-gray-800">{block.nom}</p>
          <ul>
            {block.series.map((set, setIndex) => (
              <li key={setIndex} className={`whitespace-pre-line break-words ${set.fait ? '' : 'text-gray-500'}`}>
                <span aria-hidden="true">{set.fait ? '✓' : '○'}</span>
                <span className="sr-only">{set.fait ? 'Faite :' : 'Non faite :'}</span> {set.texte}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </details>
  )
}
