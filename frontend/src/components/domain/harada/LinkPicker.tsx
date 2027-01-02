// frontend/src/components/domain/harada/LinkPicker.tsx
//
// Cherche une tâche existante dans tous les domaines, ou en crée une.
import { useState } from 'react'
import { DOMAIN_ICONS, DOMAIN_LABELS, NAV_DOMAINS } from '@/types'
import type { LinkTarget } from '@/utils/harada'
import { plain } from '@/utils/nutrition'

interface LinkPickerProps {
  targets: LinkTarget[] // pas encore reliées
  onPick: (target: LinkTarget) => void
  onCreate: (name: string) => void
}

export function LinkPicker({ targets, onPick, onCreate }: LinkPickerProps) {
  const [search, setSearch] = useState('')
  const query = plain(search)
  // Une action unique déjà faite n'est plus à relier.
  const open = targets.filter(({ mode, progress }) => mode === 'routine' || progress < 1)
  const results = open.filter(({ nom, domain }) => query === '' || plain(nom).includes(query) || plain(DOMAIN_LABELS[domain]).includes(query))

  return (
    <div>
      <input
        type="search"
        aria-label="Chercher une tâche à relier"
        placeholder="Chercher une tâche ou un domaine…"
        maxLength={200}
        value={search}
        onChange={(event) => setSearch(event.target.value)}
        onKeyDown={(event) => event.key === 'Enter' && event.preventDefault()} // n'enregistre pas la case
        className="form-field w-full"
      />
      <div className="scrollbar-thin mt-1 max-h-56 overflow-y-auto rounded-lg text-sm ring-1 ring-gray-200">
        <button type="button" onClick={() => onCreate(search.trim())} className="min-h-11 w-full px-3 text-left font-medium text-brand-700 hover:bg-gray-100">
          {search.trim() ? `Créer l'action « ${search.trim()} »` : 'Créer une nouvelle action'}
        </button>
        {NAV_DOMAINS.map((domain) => {
          const items = results.filter((target) => target.domain === domain)
          if (items.length === 0) return null
          return (
            <section key={domain} aria-label={DOMAIN_LABELS[domain]} data-accent={domain}>
              <h4 className="bg-accent/25 px-3 py-1 text-xs font-semibold text-gray-700">
                {DOMAIN_ICONS[domain]} {DOMAIN_LABELS[domain]}
              </h4>
              <ul>
                {items.map((target) => (
                  <li key={`${target.source}|${target.id}`}>
                    <button
                      type="button"
                      onClick={() => {
                        onPick(target)
                        setSearch('')
                      }}
                      className="flex min-h-11 w-full items-center justify-between gap-3 px-3 py-1 text-left text-gray-800 hover:bg-gray-100"
                    >
                      <span className="min-w-0 break-words">{target.nom}</span>
                      {target.mode === 'routine' && <span className="shrink-0 text-xs text-gray-500">Routine ↻</span>}
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          )
        })}
      </div>
    </div>
  )
}
