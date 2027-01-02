// frontend/src/components/domain/harada/ProgressRing.tsx
//
// Anneau de progression, du rouge au vert (dégradé .harada-ring, index.css).
import type { CSSProperties } from 'react'

// null : rien à mesurer.
export function ProgressRing({ value, size }: { value: number | null; size: number }) {
  return (
    <span
      className="harada-ring relative inline-flex shrink-0 items-center justify-center rounded-full bg-surface text-gray-900"
      style={{ width: size, height: size, '--progress': `${(value ?? 0) * 100}%` } as CSSProperties}
    >
      <span className="font-bold tabular-nums leading-none" style={{ fontSize: size * 0.25 }}>
        {value === null ? '–' : `${Math.round(value * 100)}%`}
      </span>
    </span>
  )
}
