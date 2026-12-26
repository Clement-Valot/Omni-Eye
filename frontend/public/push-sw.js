// Notifications push, chargé par le service worker (importScripts, vite.config.ts).
// Safari retire l'autorisation si un message n'affiche rien : toujours notifier.
self.addEventListener('push', (event) => {
  let message = {}
  try {
    message = event.data?.json() ?? {}
  } catch {
    // Message illisible : titre par défaut.
  }
  const shown = self.registration.showNotification(message.title ?? 'Omni Eye', {
    body: message.body,
    tag: message.tag,
    icon: '/pwa-192x192.png',
    data: { url: message.url ?? '/dashboard' },
  })
  // Chiffre sur l'icône, là où il existe ; son échec ne doit pas masquer le message.
  const badged = message.badge === undefined ? undefined : self.navigator.setAppBadge?.(message.badge).catch(() => {})
  event.waitUntil(Promise.all([shown, badged]))
})

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const target = new URL(event.notification.data.url, self.location.origin).href
  event.waitUntil(
    (async () => {
      const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true })
      const open = windows.find((client) => client.url === target)
      if (open) return open.focus()
      return self.clients.openWindow(target)
    })(),
  )
})
