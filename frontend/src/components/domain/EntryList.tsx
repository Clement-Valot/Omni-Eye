// frontend/src/components/domain/EntryList.tsx
//
// Factorisation après le 3e domaine (Sport, Santé, Nutrition) : la liste
// (skeleton, erreur, vide, item + suppression) est strictement mécanique et
// identique partout — seul le contenu affiché par entrée change. Le
// formulaire de saisie, lui, reste spécifique à chaque domaine (types de
// champs différents) et n'est volontairement PAS factorisé : le généraliser
// reviendrait à réinventer un form-builder pour 3 formes assez différentes,
// ce qui serait de la sur-ingénierie à ce stade.
import { useState, type ReactNode } from 'react'
import type { Entry } from '@/types'

export interface EntryListProps {
  title: string
  entries: Entry[] | undefined
  isLoading: boolean
  isError: boolean
  onDelete: (id: string) => void
  isDeleting: boolean
  deleteFailed: boolean
  emptyLabel: string
  // Contenu principal de la ligne (ex: nom de l'activité, du repas...)
  renderPrimary: (entry: Entry) => ReactNode
  // Sous-titre (ex: date + durée, date + calories...)
  renderSecondary: (entry: Entry) => ReactNode
  // Badge optionnel à droite, avant le bouton supprimer (ex: intensité)
  renderBadge?: (entry: Entry) => ReactNode
  // Contenu replié sous la ligne ; null = rien à déplier.
  renderDetails?: (entry: Entry) => ReactNode
  // Au-delà, la liste se déplie à la demande.
  initialCount?: number
  // Présent tant qu'il reste des entrées plus anciennes à charger.
  onLoadMore?: () => void
  isLoadingMore?: boolean
  // Ouvre le formulaire d'édition ; sans callback, pas de bouton Modifier.
  onEdit?: (entry: Entry) => void
  // Restreint l'édition (ex. soldes synchronisés par la banque).
  canEdit?: (entry: Entry) => boolean
}

export function EntryList({
  title,
  entries,
  isLoading,
  isError,
  onDelete,
  isDeleting,
  deleteFailed,
  emptyLabel,
  renderPrimary,
  renderSecondary,
  renderBadge,
  renderDetails,
  initialCount = Infinity,
  onLoadMore,
  isLoadingMore = false,
  onEdit,
  canEdit,
}: EntryListProps) {
  const [expanded, setExpanded] = useState(false)
  const isFolded = !expanded && (entries?.length ?? 0) > initialCount
  const visible = expanded ? entries : entries?.slice(0, initialCount)

  return (
    <div className="rounded-xl bg-surface p-5 shadow-sm ring-1 ring-gray-100">
      <h2 className="mb-4 text-sm font-semibold uppercase tracking-wider text-gray-500">
        {title}
      </h2>

      {isLoading && (
        <div className="space-y-2">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-lg bg-gray-100" />
          ))}
        </div>
      )}

      {isError && (
        <p className="text-sm text-red-600">Impossible de charger les données. Réessaie plus tard.</p>
      )}

      {deleteFailed && (
        <p role="alert" className="mb-2 text-sm text-red-600">
          La suppression a échoué. Réessaie dans un instant.
        </p>
      )}

      {!isLoading && !isError && (entries?.length ?? 0) === 0 && (
        <div className="flex flex-col items-center gap-2 py-8 text-center text-gray-400">
          <span className="text-4xl">📋</span>
          <p className="text-sm">{emptyLabel}</p>
        </div>
      )}

      {!isLoading && !isError && visible && visible.length > 0 && (
        <ul className="divide-y divide-gray-100">
          {visible.map((entry) => (
            <li key={entry.id} className="flex items-center justify-between gap-4 py-3">
              <div className="min-w-0 flex-1">
                <p className="line-clamp-2 break-words text-sm font-medium text-gray-800 sm:line-clamp-1">
                  {renderPrimary(entry)}
                </p>
                <p className="text-xs text-gray-500">{renderSecondary(entry)}</p>
                {/* Mobile : le badge passe sous le texte pour laisser toute la
                    largeur au libellé (qui porte souvent la valeur clé, ex. un solde). */}
                {renderBadge && <div className="mt-1 sm:hidden">{renderBadge(entry)}</div>}
                {renderDetails?.(entry)}
              </div>

              <div className="flex shrink-0 items-center gap-2">
                {renderBadge && <div className="hidden sm:block">{renderBadge(entry)}</div>}
                {onEdit && (canEdit?.(entry) ?? true) && (
                  <button
                    type="button"
                    onClick={() => onEdit(entry)}
                    className="icon-btn hover:text-brand-600"
                    title="Modifier"
                    aria-label="Modifier"
                  >
                    <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path
                        strokeLinecap="round"
                        strokeLinejoin="round"
                        strokeWidth={2}
                        d="M15.232 5.232l3.536 3.536M4 20h4.586a1 1 0 00.707-.293l10.414-10.414a2 2 0 000-2.828l-1.172-1.172a2 2 0 00-2.828 0L5.293 15.707A1 1 0 005 16.414V20z"
                      />
                    </svg>
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => onDelete(entry.id)}
                  disabled={isDeleting}
                  className="icon-btn hover:text-red-600"
                  title="Supprimer"
                  aria-label="Supprimer"
                >
                  <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M6 18L18 6M6 6l12 12"
                    />
                  </svg>
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}

      {!isLoading && !isError && (isFolded || onLoadMore) && (
        <button
          type="button"
          onClick={() => (isFolded ? setExpanded(true) : onLoadMore?.())}
          disabled={isLoadingMore}
          className="mt-3 text-sm font-medium text-brand-700 underline"
        >
          {isLoadingMore ? 'Chargement…' : 'Afficher plus'}
        </button>
      )}
    </div>
  )
}
