// frontend/src/components/ui/PageHeader.tsx
import type { ReactNode } from 'react'
import type { Accent } from '@/types'

interface PageHeaderProps {
  title: ReactNode
  accent: Accent // couleur de l'onglet
  subtitle?: string
  actionLabel?: string
  onAction?: () => void
  children?: ReactNode // actions supplémentaires, à gauche du bouton principal
}

export function PageHeader({ title, accent, subtitle, actionLabel, onAction, children }: PageHeaderProps) {
  return (
    <div data-accent={accent} className="flex flex-wrap items-center justify-between gap-3 rounded-xl bg-accent/30 p-4 ring-1 ring-accent/50">
      <div className="min-w-0">
        <h1 className="text-2xl font-bold text-gray-900">{title}</h1>
        {subtitle && <p className="mt-1 text-sm text-gray-600">{subtitle}</p>}
      </div>
      <div className="flex shrink-0 items-center gap-2">
        {children}
        {actionLabel && onAction && (
          <button type="button" onClick={onAction} className="btn-primary inline-flex items-center gap-1.5 px-4 py-2">
            <svg className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" aria-hidden="true">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M12 5v14M5 12h14" />
            </svg>
            {actionLabel}
          </button>
        )}
      </div>
    </div>
  )
}
