// frontend/src/components/ui/CountBadge.tsx
export function CountBadge({ count, label, className = '' }: { count: number; label?: string; className?: string }) {
  if (count === 0) return null
  return (
    <span className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1.5 text-xs font-semibold tabular-nums text-white ${className}`}>
      {count > 99 ? '99+' : count}
      {label && <span className="sr-only"> {label}</span>}
    </span>
  )
}
