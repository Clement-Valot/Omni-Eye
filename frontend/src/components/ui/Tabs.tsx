// frontend/src/components/ui/Tabs.tsx
//
// Onglets d'une page : une section à la fois. L'onglet ouvert est dans
// l'adresse (?onglet=), donc gardé au rechargement et par le bouton Retour.
import { useRef, type KeyboardEvent, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'

export interface Tab {
  id: string
  label: string
  render: () => ReactNode
}

interface TabsProps {
  label: string // nom du groupe, pour les lecteurs d'écran
  tabs: Tab[]
}

const PARAM = 'onglet'

export function Tabs({ label, tabs }: TabsProps) {
  const [params, setParams] = useSearchParams()
  const list = useRef<HTMLDivElement>(null)
  const active = Math.max(0, tabs.findIndex(({ id }) => id === params.get(PARAM)))

  // Les autres paramètres sont les filtres de l'onglet quitté.
  const open = (index: number): void => setParams(index === 0 ? {} : { [PARAM]: tabs[index].id })

  function handleKeyDown(event: KeyboardEvent): void {
    const target = { ArrowRight: active + 1, ArrowLeft: active - 1, Home: 0, End: tabs.length - 1 }[event.key]
    if (target === undefined) return
    event.preventDefault()
    const index = (target + tabs.length) % tabs.length
    open(index)
    list.current?.querySelectorAll('button')[index].focus()
  }

  return (
    <div className="space-y-4">
      <div
        ref={list}
        role="tablist"
        aria-label={label}
        onKeyDown={handleKeyDown}
        className="grid gap-0.5 rounded-xl bg-surface p-1 sm:gap-1 shadow-sm ring-1 ring-gray-100"
        style={{ gridTemplateColumns: `repeat(${tabs.length}, minmax(0, auto))` }}
      >
        {tabs.map(({ id, label: name }, index) => (
          <button
            key={id}
            type="button"
            role="tab"
            id={`onglet-${id}`}
            aria-selected={index === active}
            aria-controls={`section-${id}`}
            tabIndex={index === active ? 0 : -1}
            onClick={() => open(index)}
            className={`min-h-11 rounded-lg px-0.5 text-sm sm:px-2 font-semibold transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-brand-500 ${
              index === active ? 'bg-accent/40 text-gray-900 ring-1 ring-accent' : 'text-gray-600 hover:bg-gray-100'
            }`}
          >
            {name}
          </button>
        ))}
      </div>
      <div key={tabs[active].id} role="tabpanel" id={`section-${tabs[active].id}`} aria-labelledby={`onglet-${tabs[active].id}`}>
        {tabs[active].render()}
      </div>
    </div>
  )
}
