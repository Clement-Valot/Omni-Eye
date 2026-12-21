// frontend/src/components/ui/PwaStatus.tsx
import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'

// Vérifie toutes les heures si une nouvelle version est déployée : une PWA
// installée reste ouverte longtemps, sans navigation qui déclencherait la
// vérification du navigateur.
const UPDATE_CHECK_MS = 60 * 60 * 1000

function useOnline(): boolean {
  const [online, setOnline] = useState(() => navigator.onLine)
  useEffect(() => {
    const update = (): void => setOnline(navigator.onLine)
    window.addEventListener('online', update)
    window.addEventListener('offline', update)
    return () => {
      window.removeEventListener('online', update)
      window.removeEventListener('offline', update)
    }
  }, [])
  return online
}

// Bandeaux globaux : hors ligne, et nouvelle version disponible.
export function PwaStatus() {
  const online = useOnline()
  const {
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegisteredSW(_url, registration) {
      if (!registration) return
      setInterval(() => {
        if (navigator.onLine) void registration.update()
      }, UPDATE_CHECK_MS)
    },
  })

  if (online && !needRefresh) return null

  return (
    <div
      role="status"
      className="fixed inset-x-0 bottom-0 z-50 flex justify-center p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pointer-events-none"
    >
      {/* Couleurs fixes (hex) : la palette Tailwind est remappée en sombre,
          un bg-gray-900 y deviendrait clair sous un texte blanc. */}
      <div className="pointer-events-auto flex max-w-md items-center gap-3 rounded-xl bg-[#111827] px-4 py-3 text-sm text-white shadow-lg ring-1 ring-white/10">
        {!online ? (
          <span>Hors ligne : les données s'afficheront au retour du réseau.</span>
        ) : (
          <>
            <span>Une nouvelle version est disponible.</span>
            <button
              type="button"
              onClick={() => void updateServiceWorker(true)}
              className="shrink-0 rounded-lg bg-[#0369a1] px-3 py-1.5 font-semibold text-white hover:bg-[#075985]"
            >
              Recharger
            </button>
            <button
              type="button"
              onClick={() => setNeedRefresh(false)}
              className="shrink-0 text-xs opacity-70 hover:opacity-100"
            >
              Plus tard
            </button>
          </>
        )}
      </div>
    </div>
  )
}
