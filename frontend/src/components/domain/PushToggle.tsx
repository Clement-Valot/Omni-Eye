// frontend/src/components/domain/PushToggle.tsx
//
// Rappels sur cet appareil : chaque téléphone ou ordinateur s'abonne lui-même.
import { usePushNotifications, type PushStatus } from '@/hooks/usePushNotifications'

const MESSAGES: Partial<Record<PushStatus, string>> = {
  install: "Pour recevoir les rappels sur cet appareil : dans Safari, « Partager », puis « Sur l'écran d'accueil ». Ouvre ensuite Omni Eye depuis son icône.",
  unsupported: 'Ce navigateur ne reçoit pas de notifications.',
  denied: 'Notifications bloquées : autorise-les pour Omni Eye dans les réglages de cet appareil.',
  error: 'Impossible de lire les réglages de notification.',
  on: 'Rappels activés sur cet appareil, le matin.',
  off: 'Aucun rappel sur cet appareil.',
}

export function PushToggle() {
  const { status, enable, disable, isPending, error, undelivered } = usePushNotifications()
  if (status === 'loading') return null
  return (
    <div className="mt-4 border-t border-gray-100 pt-3 text-xs text-gray-600">
      <p>
        {MESSAGES[status]}{' '}
        {(status === 'on' || status === 'off') && (
          <button
            type="button"
            disabled={isPending}
            onClick={status === 'on' ? disable : enable}
            className="min-h-8 font-medium text-brand-700 underline disabled:opacity-60"
          >
            {status === 'on' ? 'Désactiver' : 'Activer les rappels'}
          </button>
        )}
      </p>
      {error && (
        <p role="alert" className="text-red-600">
          {error.message}
        </p>
      )}
      {undelivered && status === 'on' && (
        <p role="alert" className="text-red-600">
          La notification d'essai n'est pas partie. Désactive puis réactive les rappels.
        </p>
      )}
    </div>
  )
}
