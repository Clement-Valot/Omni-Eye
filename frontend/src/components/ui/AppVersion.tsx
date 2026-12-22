// frontend/src/components/ui/AppVersion.tsx
export function AppVersion({ className = '' }: { className?: string }) {
  return (
    <span className={`text-xs tabular-nums text-gray-500 ${className}`}>
      <span className="sr-only">Version </span>
      {__APP_VERSION__}
    </span>
  )
}
