// frontend/src/hooks/useAppBadge.ts
//
// Chiffre rouge sur l'icône de l'app installée : tâches ménagères à faire. Le
// service worker le pose à la notification, la page le tient à jour ensuite.
import { useEffect } from 'react'
import { useChores } from './useChores'

export function useAppBadge(): void {
  const { data } = useChores()
  const count = data?.filter(({ aFaire }) => aFaire).length
  useEffect(() => {
    if (count === undefined || !('setAppBadge' in navigator)) return
    // Refusé sans autorisation de notifier : rien à signaler.
    void navigator.setAppBadge(count).catch(() => {})
  }, [count])
}
