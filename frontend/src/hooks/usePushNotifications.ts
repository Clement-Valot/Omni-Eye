// frontend/src/hooks/usePushNotifications.ts
//
// Abonnement de cet appareil aux notifications push.
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { notificationsApi } from '@/services/notifications'

const notificationsKey = ['notifications'] as const

export type PushStatus = 'loading' | 'error' | 'unsupported' | 'install' | 'denied' | 'off' | 'on'

const isSupported = (): boolean => 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
// iPhone et iPad : seulement depuis l'app ajoutée à l'écran d'accueil. L'iPad se présente comme un Mac.
const isIos = (): boolean => /iPhone|iPad/.test(navigator.userAgent) || (/Macintosh/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)

const currentSubscription = async (): Promise<PushSubscription | null> =>
  (await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()) ?? null

async function subscribe(publicKey: string): Promise<{ delivered: boolean }> {
  // Demandée d'abord : Safari l'exige dans le geste de l'utilisateur.
  if ((await Notification.requestPermission()) !== 'granted') throw new Error("L'autorisation a été refusée.")
  const registration = await navigator.serviceWorker.getRegistration()
  if (!registration) throw new Error('Recharge la page, puis réessaie.')
  // Un ancien abonnement peut porter une autre clé.
  await (await registration.pushManager.getSubscription())?.unsubscribe()
  const subscription = await registration.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: publicKey })
  const { keys } = subscription.toJSON()
  return notificationsApi.subscribe({ endpoint: subscription.endpoint, p256dh: keys?.p256dh ?? '', auth: keys?.auth ?? '' })
}

async function unsubscribe(): Promise<void> {
  const subscription = await currentSubscription()
  if (!subscription) return
  await notificationsApi.unsubscribe(subscription.endpoint)
  await subscription.unsubscribe()
}

export function usePushNotifications() {
  const client = useQueryClient()
  const supported = isSupported()
  const settings = useQuery({
    queryKey: notificationsKey,
    queryFn: async () => {
      const [{ publicKey, endpoints }, subscription] = await Promise.all([notificationsApi.settings(), currentSubscription()])
      return { publicKey, isOn: subscription !== null && endpoints.includes(subscription.endpoint) }
    },
    enabled: supported,
  })
  const refresh = () => client.invalidateQueries({ queryKey: notificationsKey })
  const enable = useMutation({ mutationFn: subscribe, onSettled: refresh })
  const disable = useMutation({ mutationFn: unsubscribe, onSettled: refresh })

  let status: PushStatus
  if (!supported) status = isIos() ? 'install' : 'unsupported'
  else if (Notification.permission === 'denied') status = 'denied'
  else if (settings.isError) status = 'error'
  else if (!settings.data) status = 'loading'
  else status = settings.data.isOn ? 'on' : 'off'

  return {
    status,
    enable: () => settings.data && enable.mutate(settings.data.publicKey),
    disable: () => disable.mutate(),
    isPending: enable.isPending || disable.isPending,
    error: enable.error ?? disable.error,
    undelivered: enable.data?.delivered === false,
  }
}
